using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ShowroomCar.Infrastructure.Persistence.Entities;
using Microsoft.AspNetCore.Authorization;

namespace ShowroomCar.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize(Policy = "RequireAdmin")]
    public class SuppliersController : ControllerBase
    {
        private readonly ShowroomDbContext _db;
        public SuppliersController(ShowroomDbContext db) => _db = db;

        [HttpGet]
        public async Task<ActionResult<IEnumerable<object>>> GetAll()
        {
            var suppliers = await _db.Suppliers
                .AsNoTracking()
                .OrderBy(s => s.Name)
                .Select(s => new
                {
                    SupplierId = s.SupplierId,
                    Name = s.Name,
                    Code = s.Code,
                    Phone = s.Phone,
                    Email = s.Email
                })
                .ToListAsync();

            return Ok(suppliers);
        }

        [HttpGet("{id:int}")]
        public async Task<ActionResult<object>> GetById(int id)
        {
            var supplier = await _db.Suppliers
                .AsNoTracking()
                .Where(s => s.SupplierId == id)
                .Select(s => new
                {
                    SupplierId = s.SupplierId,
                    Name = s.Name,
                    Code = s.Code,
                    Phone = s.Phone,
                    Email = s.Email,
                    Address = s.Address
                })
                .FirstOrDefaultAsync();

            if (supplier == null)
                return NotFound();

            return Ok(supplier);
        }

        // GET: api/suppliers/{id}/models
        [HttpGet("{id:int}/models")]
        public async Task<ActionResult<IEnumerable<object>>> GetModels(int id)
        {
            // Kiểm tra supplier có tồn tại không
            var supplierExists = await _db.Suppliers
                .AnyAsync(s => s.SupplierId == id);
            
            if (!supplierExists)
                return NotFound("Supplier not found");

            // Lấy models từ bảng supplier_models
            var models = await _db.SupplierModels
                .AsNoTracking()
                .Where(sm => sm.SupplierId == id)
                .Include(sm => sm.Model)
                    .ThenInclude(m => m.Brand)
                .Select(sm => new
                {
                    ModelId = sm.Model.ModelId,
                    ModelNo = sm.Model.ModelNo,
                    Name = sm.Model.Name,
                    BrandName = sm.Model.Brand.Name,
                    BasePrice = sm.Model.BasePrice,
                    FuelType = sm.Model.FuelType,
                    Transmission = sm.Model.Transmission,
                    Active = sm.Model.Active
                })
                .Where(m => m.Active == true) // Chỉ lấy models đang active
                .OrderBy(m => m.Name)
                .ToListAsync();

            return Ok(models);
        }
    }
}

