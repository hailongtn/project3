using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ShowroomCar.Infrastructure.Persistence.Entities;
using BCrypt.Net;
using Microsoft.AspNetCore.Authorization;
using System.Security.Claims;
using Microsoft.AspNetCore.Http;

namespace ShowroomCar.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize(Policy = "RequireAdmin")]
    public class UsersController : ControllerBase
    {
        private readonly ShowroomDbContext _db;
        private readonly IHttpContextAccessor _http;

        public UsersController(ShowroomDbContext db, IHttpContextAccessor http)
        {
            _db = db;
            _http = http;
        }

        // Get current user ID from JWT token
        private long? CurrentUserId()
        {
            var user = _http.HttpContext?.User;
            if (user == null || user.Identity?.IsAuthenticated != true) return null;

            var sub = user.FindFirst(ClaimTypes.NameIdentifier)?.Value 
                     ?? user.FindFirst("sub")?.Value;
            
            return long.TryParse(sub, out var id) ? id : (long?)null;
        }

        // GET: api/users
        [HttpGet]
        public async Task<ActionResult<IEnumerable<object>>> GetAll()
        {
            var users = await _db.Users
                .Include(u => u.Roles)
                .ToListAsync();

            var result = users.Select(u => new
            {
                u.UserId,
                u.Username,
                u.Email,
                u.Active,
                u.CreatedAt,
                u.UpdatedAt,
                Roles = u.Roles.Select(r => new
                {
                    r.RoleId,
                    r.Code,
                    r.Name
                }).ToList()
            }).ToList();

            return Ok(result);
        }

        // GET: api/users/{id}
        [HttpGet("{id:long}")]
        public async Task<ActionResult<object>> GetById(long id)
        {
            var user = await _db.Users
                .Include(u => u.Roles)
                .FirstOrDefaultAsync(u => u.UserId == id);

            if (user == null)
                return NotFound();

            var result = new
            {
                user.UserId,
                user.Username,
                user.Email,
                user.Active,
                user.CreatedAt,
                user.UpdatedAt,
                Roles = user.Roles.Select(r => new
                {
                    r.RoleId,
                    r.Code,
                    r.Name
                }).ToList()
            };

            return Ok(result);
        }

        // POST: api/users
        [HttpPost]
        public async Task<ActionResult<object>> Create([FromBody] CreateUserRequest req)
        {
            // Validate input
            if (string.IsNullOrWhiteSpace(req.Username) || string.IsNullOrWhiteSpace(req.Email) || string.IsNullOrWhiteSpace(req.Password))
            {
                return BadRequest("Username, Email, and Password are required.");
            }

            // Check if username or email already exists
            var existingUser = await _db.Users
                .FirstOrDefaultAsync(u => u.Username == req.Username || u.Email == req.Email);

            if (existingUser != null)
            {
                return BadRequest("Username or Email already exists.");
            }

            // Hash password
            var passwordHash = BCrypt.Net.BCrypt.HashPassword(req.Password);

            // Create user
            var user = new User
            {
                Username = req.Username,
                Email = req.Email,
                PasswordHash = passwordHash,
                Active = req.Active ?? true,
                CreatedAt = DateTime.Now,
                UpdatedAt = null
            };

            _db.Users.Add(user);
            await _db.SaveChangesAsync();

            // Assign roles if provided
            if (req.Roles != null && req.Roles.Any())
            {
                var roles = await _db.Roles
                    .Where(r => req.Roles.Contains(r.Code))
                    .ToListAsync();

                foreach (var role in roles)
                {
                    user.Roles.Add(role);
                }

                await _db.SaveChangesAsync();
            }

            // Reload user with roles
            var createdUser = await _db.Users
                .Include(u => u.Roles)
                .FirstOrDefaultAsync(u => u.UserId == user.UserId);

            var result = new
            {
                createdUser!.UserId,
                createdUser.Username,
                createdUser.Email,
                createdUser.Active,
                createdUser.CreatedAt,
                createdUser.UpdatedAt,
                Roles = createdUser.Roles.Select(r => new
                {
                    r.RoleId,
                    r.Code,
                    r.Name
                }).ToList()
            };

            return CreatedAtAction(nameof(GetById), new { id = user.UserId }, result);
        }

        // PUT: api/users/{id}/roles
        [HttpPut("{id:long}/roles")]
        public async Task<IActionResult> UpdateRoles(long id, [FromBody] UpdateRolesRequest req)
        {
            var user = await _db.Users
                .Include(u => u.Roles)
                .FirstOrDefaultAsync(u => u.UserId == id);

            if (user == null)
                return NotFound();

            var currentUserId = CurrentUserId();
            
            // Check if user is trying to remove ADMIN role from themselves
            if (currentUserId.HasValue && currentUserId.Value == id)
            {
                // Check if user currently has ADMIN role
                var hasAdminRole = user.Roles.Any(r => r.Code == "ADMIN");
                
                // Check if new roles list doesn't include ADMIN
                var newRolesIncludeAdmin = req.Roles != null && req.Roles.Contains("ADMIN");
                
                // Prevent removing ADMIN role from self
                if (hasAdminRole && !newRolesIncludeAdmin)
                {
                    return BadRequest("You cannot remove ADMIN role from yourself.");
                }
            }

            // Get roles by codes
            var roles = await _db.Roles
                .Where(r => req.Roles != null && req.Roles.Contains(r.Code))
                .ToListAsync();

            // Clear existing roles
            user.Roles.Clear();

            // Add new roles
            foreach (var role in roles)
            {
                user.Roles.Add(role);
            }

            user.UpdatedAt = DateTime.Now;
            await _db.SaveChangesAsync();

            return NoContent();
        }

        // PUT: api/users/{id}/active
        [HttpPut("{id:long}/active")]
        public async Task<IActionResult> UpdateActive(long id, [FromBody] UpdateActiveRequest req)
        {
            var user = await _db.Users
                .Include(u => u.Roles)
                .FirstOrDefaultAsync(u => u.UserId == id);
            
            if (user == null)
                return NotFound();

            var currentUserId = CurrentUserId();
            
            // Prevent deactivating yourself
            if (currentUserId.HasValue && currentUserId.Value == id && !req.Active)
            {
                return BadRequest("You cannot deactivate yourself.");
            }

            user.Active = req.Active;
            user.UpdatedAt = DateTime.Now;
            await _db.SaveChangesAsync();

            return NoContent();
        }

        // DELETE: api/users/{id}
        [HttpDelete("{id:long}")]
        public async Task<IActionResult> Delete(long id)
        {
            var user = await _db.Users.FindAsync(id);
            if (user == null)
                return NotFound();

            var currentUserId = CurrentUserId();
            
            // Prevent deleting yourself
            if (currentUserId.HasValue && currentUserId.Value == id)
            {
                return BadRequest("You cannot delete yourself.");
            }

            // Check if user has any related data (optional - you may want to prevent deletion if user has orders, etc.)
            // For now, we'll just delete the user

            _db.Users.Remove(user);
            await _db.SaveChangesAsync();

            return NoContent();
        }
    }

    // Request DTOs
    public class CreateUserRequest
    {
        public string Username { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string Password { get; set; } = string.Empty;
        public bool? Active { get; set; }
        public List<string>? Roles { get; set; }
    }

    public class UpdateRolesRequest
    {
        public List<string> Roles { get; set; } = new();
    }

    public class UpdateActiveRequest
    {
        public bool Active { get; set; }
    }
}

