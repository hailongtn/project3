using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ShowroomCar.Infrastructure.Persistence.Entities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Hosting;

namespace ShowroomCar.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize(Policy = "RequireEmployee")]
    public class VehicleImagesController : ControllerBase
    {
        private readonly ShowroomDbContext _db;
        private readonly IWebHostEnvironment _env;

        public VehicleImagesController(ShowroomDbContext db, IWebHostEnvironment env)
        {
            _db = db;
            _env = env;
        }

        [HttpPost("upload")]
        public async Task<ActionResult<object>> UploadImage([FromForm] IFormFile file, [FromForm] long vehicleId, [FromForm] string? kind = null)
        {
            if (file == null || file.Length == 0)
                return BadRequest("No file uploaded");

            // Validate file type
            var allowedExtensions = new[] { ".jpg", ".jpeg", ".png", ".webp" };
            var extension = Path.GetExtension(file.FileName).ToLowerInvariant();
            if (!allowedExtensions.Contains(extension))
                return BadRequest("Invalid file type. Only JPG, PNG, WebP are allowed");

            // Validate file size (5MB)
            if (file.Length > 5 * 1024 * 1024)
                return BadRequest("File size exceeds 5MB limit");

            // Check vehicle exists
            var vehicle = await _db.Vehicles.FindAsync(vehicleId);
            if (vehicle == null)
                return NotFound("Vehicle not found");

            // Create uploads directory if not exists
            var uploadsDir = Path.Combine(_env.WebRootPath ?? _env.ContentRootPath, "uploads", "vehicles");
            if (!Directory.Exists(uploadsDir))
                Directory.CreateDirectory(uploadsDir);

            // Generate unique filename
            var fileName = $"{vehicleId}_{Guid.NewGuid()}{extension}";
            var filePath = Path.Combine(uploadsDir, fileName);

            // Save file
            using (var stream = new FileStream(filePath, FileMode.Create))
            {
                await file.CopyToAsync(stream);
            }

            // Create relative URL
            var url = $"/uploads/vehicles/{fileName}";

            // Save to database
            var image = new VehicleImage
            {
                VehicleId = vehicleId,
                Url = url,
                Kind = kind ?? "GENERAL",
                SortOrder = 0,
                CreatedAt = DateTime.UtcNow
            };

            _db.VehicleImages.Add(image);
            await _db.SaveChangesAsync();

            return Ok(new { imageId = image.ImageId, url = image.Url });
        }

        [HttpGet("vehicle/{vehicleId:long}")]
        [AllowAnonymous]
        public async Task<ActionResult<IEnumerable<object>>> GetByVehicle(long vehicleId)
        {
            var images = await _db.VehicleImages
                .AsNoTracking()
                .Where(img => img.VehicleId == vehicleId)
                .OrderBy(img => img.SortOrder)
                .ThenBy(img => img.CreatedAt)
                .Select(img => new
                {
                    ImageId = img.ImageId,
                    Url = img.Url,
                    Kind = img.Kind,
                    SortOrder = img.SortOrder
                })
                .ToListAsync();

            return Ok(images);
        }

        [HttpDelete("{id:long}")]
        public async Task<IActionResult> Delete(long id)
        {
            var image = await _db.VehicleImages.FindAsync(id);
            if (image == null)
                return NotFound();

            // Delete file from disk
            try
            {
                var filePath = Path.Combine(_env.WebRootPath ?? _env.ContentRootPath, image.Url.TrimStart('/'));
                if (System.IO.File.Exists(filePath))
                {
                    System.IO.File.Delete(filePath);
                }
            }
            catch
            {
                // Continue even if file deletion fails
            }

            _db.VehicleImages.Remove(image);
            await _db.SaveChangesAsync();

            return NoContent();
        }
    }
}
