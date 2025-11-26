using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ShowroomCar.Infrastructure.Persistence.Entities;
using ShowroomCar.Application.Dtos;
using Microsoft.AspNetCore.Authorization;
using Mapster;
using ShowroomCar.Infrastructure.Persistence;
using System.Text.Json;

namespace ShowroomCar.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize(Policy = "RequireEmployee")]
    public class VehiclesController : ControllerBase
    {
        private readonly ShowroomDbContext _context;

        public VehiclesController(ShowroomDbContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<ActionResult<IEnumerable<VehicleDto>>> GetAll()
        {
            var vehicles = await _context.Vehicles
                .Include(v => v.Model)
                .Include(v => v.VehicleImages)
                .ToListAsync();

            var result = vehicles.Select(v => new VehicleDto
            {
                VehicleId = v.VehicleId,
                ModelId = v.ModelId,
                Vin = v.Vin,
                EngineNo = v.EngineNo,
                Color = v.Color ?? "",
                Year = v.Year ?? 0,
                Mileage = v.Model?.Mileage,
                Status = v.Status,
                ModelName = v.Model?.Name,
                IsFeatured = v.IsFeatured,
                BodyType = v.Model?.BodyType,
                Transmission = v.Model?.Transmission,
                VehicleImages = v.VehicleImages.Select(img => new VehicleImageDto
                {
                    ImageId = img.ImageId,
                    Url = img.Url,
                    Kind = img.Kind,
                    SortOrder = img.SortOrder
                }).ToList()
            }).ToList();

            return Ok(result);
        }

        [HttpGet("{id:long}")]
        public async Task<ActionResult<VehicleDto>> GetById(long id)
        {
            var vehicle = await _context.Vehicles
                .Include(v => v.Model)
                .ThenInclude(m => m.Brand)
                .Include(v => v.VehicleImages)
                .FirstOrDefaultAsync(v => v.VehicleId == id);

            if (vehicle == null)
                return NotFound();

            var result = new VehicleDto
            {
                VehicleId = vehicle.VehicleId,
                ModelId = vehicle.ModelId,
                Vin = vehicle.Vin,
                EngineNo = vehicle.EngineNo,
                Color = vehicle.Color ?? "",
                Year = vehicle.Year ?? 0,
                Mileage = vehicle.Model?.Mileage,
                Status = vehicle.Status,
                ModelName = vehicle.Model?.Name,
                IsFeatured = vehicle.IsFeatured,
                BrandName = vehicle.Model?.Brand?.Name,
                BodyType = vehicle.Model?.BodyType,
                FuelType = vehicle.Model?.FuelType,
                Transmission = vehicle.Model?.Transmission,
                BasePrice = vehicle.Model?.BasePrice,
                Description = vehicle.Model?.Description,
                VehicleImages = vehicle.VehicleImages.Select(img => new VehicleImageDto
                {
                    ImageId = img.ImageId,
                    Url = img.Url,
                    Kind = img.Kind,
                    SortOrder = img.SortOrder
                }).ToList()
            };

            return Ok(result);
        }

        [HttpPost]
        public async Task<ActionResult> Create(VehicleDto dto)
        {
            var entity = dto.Adapt<Infrastructure.Persistence.Entities.Vehicle>();  // Map DTO → entity
            _context.Vehicles.Add(entity);
            await _context.SaveChangesAsync();
            return CreatedAtAction(nameof(GetById), new { id = entity.VehicleId }, entity.Adapt<VehicleDto>());
        }

        // ✅ Toggle Featured Status
        [HttpPut("{id:long}/featured")]
        [Authorize(Policy = "RequireAdmin")]
        public async Task<IActionResult> ToggleFeatured(long id, [FromBody] ToggleFeaturedRequest req)
        {
            var vehicle = await _context.Vehicles.FindAsync(id);
            if (vehicle == null) return NotFound();

            // Kiểm tra giới hạn 3 xe featured
            if (req.IsFeatured)
            {
                var currentFeaturedCount = await _context.Vehicles
                    .Where(v => v.IsFeatured && v.VehicleId != id)
                    .CountAsync();
                
                if (currentFeaturedCount >= 3)
                {
                    return BadRequest("Maximum 3 vehicles can be featured. Please unfeature another vehicle first.");
                }
            }

            vehicle.IsFeatured = req.IsFeatured;
            await _context.SaveChangesAsync();

            return Ok(new { VehicleId = vehicle.VehicleId, IsFeatured = vehicle.IsFeatured });
        }

        // ✅ Get Featured Vehicles (Public endpoint for landing page)
        [HttpGet("featured")]
        [AllowAnonymous]
        public async Task<ActionResult<IEnumerable<VehicleDto>>> GetFeatured()
        {
            var vehicles = await _context.Vehicles
                .Where(v => v.IsFeatured && 
                           v.Status != null && 
                           v.Status != "ALLOCATED" && 
                           v.Status != "UNDER_INSPECTION" && 
                           v.Status != "RETURNED" &&
                           (v.Status == "IN_STOCK" || v.Status == "RESERVED" || v.Status == "SOLD")) // Show IN_STOCK, RESERVED, and SOLD in featured cars if IsFeatured = true
                .Include(v => v.Model)
                .ThenInclude(m => m.Brand)
                .Include(v => v.VehicleImages)
                .OrderByDescending(v => v.VehicleId)
                .Take(3)
                .ToListAsync();

            var result = vehicles.Select(v => new VehicleDto
            {
                VehicleId = v.VehicleId,
                ModelId = v.ModelId,
                Vin = v.Vin,
                EngineNo = v.EngineNo,
                Color = v.Color ?? "",
                Year = v.Year ?? 0,
                Mileage = v.Model?.Mileage,
                Status = v.Status,
                ModelName = v.Model?.Name,
                IsFeatured = v.IsFeatured,
                BrandName = v.Model?.Brand?.Name,
                BodyType = v.Model?.BodyType,
                FuelType = v.Model?.FuelType,
                Transmission = v.Model?.Transmission,
                BasePrice = v.Model?.BasePrice,
                Description = v.Model?.Description,
                VehicleImages = v.VehicleImages.Select(img => new VehicleImageDto
                {
                    ImageId = img.ImageId,
                    Url = img.Url,
                    Kind = img.Kind,
                    SortOrder = img.SortOrder
                }).ToList()
            }).ToList();

            return Ok(result);
        }

        // ✅ Public endpoint for car listing with filtering, sorting, and pagination
        [HttpGet("public")]
        [AllowAnonymous]
        public async Task<ActionResult<object>> GetPublic(
            [FromQuery] string? search = null,
            [FromQuery] string? make = null,
            [FromQuery] string? bodyType = null,
            [FromQuery] string? fuelType = null,
            [FromQuery] string? transmission = null,
            [FromQuery] decimal? minPrice = null,
            [FromQuery] decimal? maxPrice = null,
            [FromQuery] string? sortBy = "newest",
            [FromQuery] int page = 1,
            [FromQuery] int limit = 6)
        {
            var query = _context.Vehicles
                .Where(v => v.Status != null && 
                           v.Status != "ALLOCATED" && 
                           v.Status != "UNDER_INSPECTION" && 
                           v.Status != "RETURNED" &&
                           (v.Status == "IN_STOCK" || v.Status == "RESERVED" || v.Status == "SOLD")) // Show IN_STOCK, RESERVED, and SOLD vehicles, exclude ALLOCATED, UNDER_INSPECTION, RETURNED
                .Include(v => v.Model)
                .ThenInclude(m => m.Brand)
                .Include(v => v.VehicleImages)
                .AsQueryable();

            // Search filter (VIN, EngineNo, ModelName)
            if (!string.IsNullOrEmpty(search))
            {
                var searchLower = search.ToLower();
                query = query.Where(v =>
                    v.Vin.ToLower().Contains(searchLower) ||
                    v.EngineNo.ToLower().Contains(searchLower) ||
                    (v.Model != null && v.Model.Name.ToLower().Contains(searchLower)));
            }

            // Make filter (Brand name)
            if (!string.IsNullOrEmpty(make))
            {
                query = query.Where(v => v.Model != null && v.Model.Brand != null && v.Model.Brand.Name == make);
            }

            // BodyType filter
            if (!string.IsNullOrEmpty(bodyType))
            {
                query = query.Where(v => v.Model != null && v.Model.BodyType == bodyType);
            }

            // FuelType filter
            if (!string.IsNullOrEmpty(fuelType))
            {
                query = query.Where(v => v.Model != null && v.Model.FuelType == fuelType);
            }

            // Transmission filter
            if (!string.IsNullOrEmpty(transmission))
            {
                query = query.Where(v => v.Model != null && v.Model.Transmission == transmission);
            }

            // Price range filter
            if (minPrice.HasValue)
            {
                query = query.Where(v => v.Model != null && v.Model.BasePrice >= minPrice.Value);
            }
            if (maxPrice.HasValue)
            {
                query = query.Where(v => v.Model != null && v.Model.BasePrice <= maxPrice.Value);
            }

            // Sorting
            switch (sortBy?.ToLower())
            {
                case "priceasc":
                    query = query.OrderBy(v => v.Model != null ? v.Model.BasePrice : 0);
                    break;
                case "pricedesc":
                    query = query.OrderByDescending(v => v.Model != null ? v.Model.BasePrice : 0);
                    break;
                case "newest":
                default:
                    query = query.OrderByDescending(v => v.VehicleId);
                    break;
            }

            // Get total count before pagination
            var totalCount = await query.CountAsync();
            var totalPages = (int)Math.Ceiling(totalCount / (double)limit);

            // Apply pagination
            var vehicles = await query
                .Skip((page - 1) * limit)
                .Take(limit)
                .ToListAsync();

            // Map to DTO
            var data = vehicles.Select(v => new VehicleDto
            {
                VehicleId = v.VehicleId,
                ModelId = v.ModelId,
                Vin = v.Vin,
                EngineNo = v.EngineNo,
                Color = v.Color ?? "",
                Year = v.Year ?? 0,
                Mileage = v.Model?.Mileage,
                Status = v.Status,
                ModelName = v.Model?.Name,
                IsFeatured = v.IsFeatured,
                BrandName = v.Model?.Brand?.Name,
                BodyType = v.Model?.BodyType,
                FuelType = v.Model?.FuelType,
                Transmission = v.Model?.Transmission,
                BasePrice = v.Model?.BasePrice,
                Description = v.Model?.Description,
                VehicleImages = v.VehicleImages
                    .OrderBy(img => img.SortOrder)
                    .ThenBy(img => img.CreatedAt)
                    .Select(img => new VehicleImageDto
                    {
                        ImageId = img.ImageId,
                        Url = img.Url,
                        Kind = img.Kind,
                        SortOrder = img.SortOrder
                    }).ToList()
            }).ToList();

            return Ok(new
            {
                success = true,
                data = data,
                pagination = new
                {
                    page,
                    limit,
                    total = totalCount,
                    pages = totalPages,
                    hasNextPage = page < totalPages,
                    hasPreviousPage = page > 1
                }
            });
        }

        // ✅ Get filter options for public car listing
        [HttpGet("public/filters")]
        [AllowAnonymous]
        public async Task<ActionResult<object>> GetPublicFilters()
        {
            var vehicles = await _context.Vehicles
                .Where(v => v.Status != null && 
                           v.Status != "ALLOCATED" && 
                           v.Status != "UNDER_INSPECTION" && 
                           v.Status != "RETURNED" &&
                           (v.Status == "IN_STOCK" || v.Status == "RESERVED" || v.Status == "SOLD")) // Show IN_STOCK, RESERVED, and SOLD vehicles for filters, exclude ALLOCATED, UNDER_INSPECTION, RETURNED
                .Include(v => v.Model)
                .ThenInclude(m => m.Brand)
                .AsQueryable()
                .ToListAsync();

            // Get unique makes (brands)
            var makes = vehicles
                .Where(v => v.Model?.Brand != null)
                .Select(v => v.Model.Brand.Name)
                .Distinct()
                .OrderBy(m => m)
                .ToList();

            // Get unique body types
            var bodyTypes = vehicles
                .Where(v => !string.IsNullOrEmpty(v.Model?.BodyType))
                .Select(v => v.Model.BodyType)
                .Distinct()
                .OrderBy(b => b)
                .ToList();

            // Get unique fuel types
            var fuelTypes = vehicles
                .Where(v => !string.IsNullOrEmpty(v.Model?.FuelType))
                .Select(v => v.Model.FuelType)
                .Distinct()
                .OrderBy(f => f)
                .ToList();

            // Get unique transmissions
            var transmissions = vehicles
                .Where(v => !string.IsNullOrEmpty(v.Model?.Transmission))
                .Select(v => v.Model.Transmission)
                .Distinct()
                .OrderBy(t => t)
                .ToList();

            // Get price range
            var prices = vehicles
                .Where(v => v.Model != null)
                .Select(v => v.Model.BasePrice)
                .ToList();

            var minPrice = prices.Any() ? (decimal)prices.Min() : 0;
            var maxPrice = prices.Any() ? (decimal)prices.Max() : 100000;

            return Ok(new
            {
                makes = makes,
                bodyTypes = bodyTypes,
                fuelTypes = fuelTypes,
                transmissions = transmissions,
                priceRange = new
                {
                    min = minPrice,
                    max = maxPrice
                }
            });
        }

        // ✅ Get single vehicle by ID (Public endpoint)
        [HttpGet("public/{id:long}")]
        [AllowAnonymous]
        public async Task<ActionResult<VehicleDto>> GetPublicById(long id)
        {
            var vehicle = await _context.Vehicles
                .Where(v => v.VehicleId == id && 
                           v.Status != null && 
                           v.Status != "ALLOCATED" && 
                           v.Status != "UNDER_INSPECTION" && 
                           v.Status != "RETURNED" &&
                           (v.Status == "IN_STOCK" || v.Status == "RESERVED" || v.Status == "SOLD")) // Show IN_STOCK, RESERVED, and SOLD vehicles, exclude ALLOCATED, UNDER_INSPECTION, RETURNED, ALLOCATED, RETURNED
                .Include(v => v.Model)
                .ThenInclude(m => m.Brand)
                .Include(v => v.VehicleImages)
                .FirstOrDefaultAsync();

            if (vehicle == null)
                return NotFound();

            var result = new VehicleDto
            {
                VehicleId = vehicle.VehicleId,
                ModelId = vehicle.ModelId,
                Vin = vehicle.Vin,
                EngineNo = vehicle.EngineNo,
                Color = vehicle.Color ?? "",
                Year = vehicle.Year ?? 0,
                Mileage = vehicle.Model?.Mileage,
                Status = vehicle.Status,
                ModelName = vehicle.Model?.Name,
                IsFeatured = vehicle.IsFeatured,
                BrandName = vehicle.Model?.Brand?.Name,
                BodyType = vehicle.Model?.BodyType,
                FuelType = vehicle.Model?.FuelType,
                Transmission = vehicle.Model?.Transmission,
                BasePrice = vehicle.Model?.BasePrice,
                Description = vehicle.Model?.Description,
                VehicleImages = vehicle.VehicleImages
                    .OrderBy(img => img.SortOrder)
                    .ThenBy(img => img.CreatedAt)
                    .Select(img => new VehicleImageDto
                    {
                        ImageId = img.ImageId,
                        Url = img.Url,
                        Kind = img.Kind,
                        SortOrder = img.SortOrder
                    }).ToList()
            };

            return Ok(result);
        }
    }

    public class ToggleFeaturedRequest
    {
        public bool IsFeatured { get; set; }
    }
}
