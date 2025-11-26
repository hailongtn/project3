using Mapster;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ShowroomCar.Application.Dtos;
using ShowroomCar.Infrastructure.Persistence.Entities;
using Microsoft.AspNetCore.Authorization;
using ShowroomCar.Api.Services;

namespace ShowroomCar.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize(Policy = "RequireEmployee")]
    public class InvoicesController : ControllerBase
    {
        private readonly ShowroomDbContext _context;
        public InvoicesController(ShowroomDbContext context) => _context = context;

        private static string NewNo(string prefix) => $"{prefix}-{DateTime.UtcNow:yyyyMMddHHmmssfff}";
        private static decimal R2(decimal x) => Math.Round(x, 2, MidpointRounding.AwayFromZero);

        // GET: api/invoices
        [HttpGet]
        public async Task<ActionResult<object>> GetAll([FromQuery] int page = 1, [FromQuery] int pageSize = 10, [FromQuery] string? phone = null)
        {
            var query = _context.Invoices
                .AsNoTracking()
                .Include(i => i.Customer)
                .Include(i => i.InvoiceItems).ThenInclude(it => it.Vehicle)
                    .ThenInclude(v => v.Model)
                        .ThenInclude(m => m.Brand)
                .AsQueryable();

            // Tìm kiếm theo số điện thoại khách hàng nếu có
            if (!string.IsNullOrWhiteSpace(phone))
            {
                query = query.Where(i => i.Customer != null && i.Customer.Phone != null && i.Customer.Phone.Contains(phone));
            }

            // Get total count (before pagination)
            var totalCount = await query.CountAsync();
            var totalPages = (int)Math.Ceiling(totalCount / (double)pageSize);

            // Apply pagination
            var invoices = await query
                .OrderByDescending(i => i.InvoiceId)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            // Map to response with full Vehicle info
            var invoiceDtos = invoices.Select(i => new
            {
                InvoiceId = i.InvoiceId,
                InvoiceNo = i.InvoiceNo,
                CustomerId = i.CustomerId,
                CustomerName = i.Customer?.FullName ?? "",
                Customer = i.Customer != null ? new
                {
                    CustomerId = i.Customer.CustomerId,
                    FullName = i.Customer.FullName,
                    Phone = i.Customer.Phone,
                    Email = i.Customer.Email,
                    Address = i.Customer.Address
                } : null,
                SoId = i.SoId,
                So = i.So != null ? new { SoId = i.So.SoId, SoNo = i.So.SoNo } : null,
                InvoiceDate = i.InvoiceDate,
                Status = i.Status,
                Subtotal = i.Subtotal,
                Discount = i.Discount,
                Tax = i.Tax,
                GrandTotal = i.GrandTotal,
                Items = i.InvoiceItems.Select(it => new
                {
                    InvItemId = it.InvItemId,
                    VehicleId = it.VehicleId,
                    VehicleVin = it.Vehicle?.Vin ?? "",
                    Vehicle = it.Vehicle != null ? new
                    {
                        VehicleId = it.Vehicle.VehicleId,
                        Vin = it.Vehicle.Vin,
                        Model = it.Vehicle.Model != null ? new
                        {
                            ModelId = it.Vehicle.Model.ModelId,
                            Name = it.Vehicle.Model.Name,
                            Brand = it.Vehicle.Model.Brand != null ? new
                            {
                                BrandId = it.Vehicle.Model.Brand.BrandId,
                                Name = it.Vehicle.Model.Brand.Name
                            } : null
                        } : null
                    } : null,
                    UnitPrice = it.UnitPrice,
                    Discount = it.Discount ?? 0m,
                    Tax = it.Tax ?? 0m,
                    LineTotal = it.LineTotal ?? (it.UnitPrice - (it.Discount ?? 0m) + (it.Tax ?? 0m))
                }).ToList()
            }).ToList();

            return Ok(new
            {
                data = invoiceDtos,
                pagination = new
                {
                    page = page,
                    pageSize = pageSize,
                    totalCount = totalCount,
                    totalPages = totalPages,
                    hasNextPage = page < totalPages,
                    hasPreviousPage = page > 1
                }
            });
        }

        // GET: api/invoices/{id}
        [HttpGet("{id:long}")]
        public async Task<ActionResult<InvoiceDto>> GetById(long id)
        {
            var entity = await _context.Invoices
                .AsNoTracking()
                .Include(i => i.Customer)
                .Include(i => i.InvoiceItems).ThenInclude(it => it.Vehicle)
                    .ThenInclude(v => v.Model)
                        .ThenInclude(m => m.Brand)
                .FirstOrDefaultAsync(i => i.InvoiceId == id);

            if (entity == null) return NotFound();
            
            // Map manually to ensure CustomerName and Items are populated with full Vehicle info
            var dto = new InvoiceDto
            {
                InvoiceId = entity.InvoiceId,
                InvoiceNo = entity.InvoiceNo,
                CustomerId = entity.CustomerId,
                CustomerName = entity.Customer?.FullName ?? "",
                SoId = entity.SoId,
                InvoiceDate = entity.InvoiceDate,
                Status = entity.Status,
                Subtotal = entity.Subtotal,
                Discount = entity.Discount,
                Tax = entity.Tax,
                GrandTotal = entity.GrandTotal,
                Items = entity.InvoiceItems.Select(it => new InvoiceItemDto
                {
                    InvItemId = it.InvItemId,
                    VehicleId = it.VehicleId,
                    VehicleVin = it.Vehicle?.Vin ?? "",
                    UnitPrice = it.UnitPrice,
                    Discount = it.Discount ?? 0m,
                    Tax = it.Tax ?? 0m,
                    LineTotal = it.LineTotal ?? (it.UnitPrice - (it.Discount ?? 0m) + (it.Tax ?? 0m))
                }).ToList()
            };
            
            // Return DTO with additional Vehicle info in a wrapper
            return Ok(new
            {
                InvoiceId = dto.InvoiceId,
                InvoiceNo = dto.InvoiceNo,
                CustomerId = dto.CustomerId,
                CustomerName = dto.CustomerName,
                Customer = entity.Customer != null ? new
                {
                    CustomerId = entity.Customer.CustomerId,
                    FullName = entity.Customer.FullName,
                    Phone = entity.Customer.Phone,
                    Email = entity.Customer.Email,
                    Address = entity.Customer.Address
                } : null,
                SoId = dto.SoId,
                So = entity.So != null ? new { SoId = entity.So.SoId, SoNo = entity.So.SoNo } : null,
                InvoiceDate = dto.InvoiceDate,
                Status = dto.Status,
                Subtotal = dto.Subtotal,
                Discount = dto.Discount,
                Tax = dto.Tax,
                GrandTotal = dto.GrandTotal,
                Items = entity.InvoiceItems.Select(it => 
                {
                    // Debug: Log để kiểm tra dữ liệu
                    Console.WriteLine($"[GetById] InvoiceItem {it.InvItemId}: VehicleId={it.VehicleId}, Vehicle={it.Vehicle != null}, Model={it.Vehicle?.Model != null}, Brand={it.Vehicle?.Model?.Brand != null}");
                    
                    return new
                    {
                        InvItemId = it.InvItemId,
                        VehicleId = it.VehicleId,
                        VehicleVin = it.Vehicle?.Vin ?? "",
                        Vehicle = it.Vehicle != null ? new
                        {
                            VehicleId = it.Vehicle.VehicleId,
                            Vin = it.Vehicle.Vin ?? "",
                            Model = it.Vehicle.Model != null ? new
                            {
                                ModelId = it.Vehicle.Model.ModelId,
                                Name = it.Vehicle.Model.Name ?? "",
                                Brand = it.Vehicle.Model.Brand != null ? new
                                {
                                    BrandId = it.Vehicle.Model.Brand.BrandId,
                                    Name = it.Vehicle.Model.Brand.Name ?? ""
                                } : null
                            } : null
                        } : null,
                        UnitPrice = it.UnitPrice,
                        Discount = it.Discount ?? 0m,
                        Tax = it.Tax ?? 0m,
                        LineTotal = it.LineTotal ?? (it.UnitPrice - (it.Discount ?? 0m) + (it.Tax ?? 0m))
                    };
                }).ToList()
            });
        }

        // ---------- DTO tạo hoá đơn (để đảm bảo có VehicleId & số tiền trên dòng) ----------
        public class InvoiceCreateItem
        {
            public long    VehicleId { get; set; }
            public decimal UnitPrice { get; set; }
            public decimal Discount  { get; set; }
            public decimal Tax       { get; set; }
        }
        public class InvoiceCreateRequest
        {
            public long CustomerId { get; set; }
            public long? SoId { get; set; } // Optional: Link với Sales Order nếu có
            public List<InvoiceCreateItem> Items { get; set; } = new();
        }

        // POST: api/invoices  (tạo thủ công, KHÁC với issue-from-so)
        [HttpPost]
        public async Task<ActionResult<InvoiceDto>> Create([FromBody] InvoiceCreateRequest req)
        {
            if (req.Items == null || req.Items.Count == 0)
                return BadRequest("Invoice must have at least one item.");

            var cust = await _context.Customers.AsNoTracking()
                         .FirstOrDefaultAsync(c => c.CustomerId == req.CustomerId);
            if (cust == null) return NotFound($"Customer #{req.CustomerId} not found.");

            // Kiểm tra vehicle tồn tại và load để cập nhật status
            var vehicleIds = req.Items.Select(x => x.VehicleId).ToHashSet();
            var vehicles = await _context.Vehicles
                .Where(v => vehicleIds.Contains(v.VehicleId))
                .ToListAsync();
            if (vehicles.Count != vehicleIds.Count)
            {
                var foundIds = vehicles.Select(v => v.VehicleId).ToHashSet();
                var missingIds = vehicleIds.Except(foundIds).ToList();
                return BadRequest($"Some vehicles do not exist. Missing VehicleIds: {string.Join(", ", missingIds)}");
            }

            // Kiểm tra vehicle status - chỉ cho phép IN_STOCK hoặc ALLOCATED
            var invalidVehicles = vehicles
                .Where(v => v.Status != "IN_STOCK" && v.Status != "ALLOCATED")
                .Select(v => $"VehicleId {v.VehicleId} (Status: {v.Status})")
                .ToList();
            if (invalidVehicles.Any())
            {
                return Conflict($"All vehicles must be IN_STOCK or ALLOCATED. Invalid vehicles: {string.Join(", ", invalidVehicles)}");
            }

            // Kiểm tra Sales Order nếu có SoId
            if (req.SoId.HasValue)
            {
                var salesOrder = await _context.SalesOrders
                    .FirstOrDefaultAsync(so => so.SoId == req.SoId.Value);
                
                if (salesOrder == null)
                    return NotFound($"Sales Order #{req.SoId.Value} not found.");
                
                // Kiểm tra xem Sales Order đã có Invoice chưa
                var existingInvoice = await _context.Invoices
                    .FirstOrDefaultAsync(i => i.SoId == req.SoId.Value);
                
                if (existingInvoice != null)
                    return Conflict($"Invoice already exists for Sales Order #{req.SoId.Value}. Invoice: {existingInvoice.InvoiceNo}");
            }

            var inv = new Invoice
            {
                InvoiceNo   = NewNo("INV"),
                CustomerId  = req.CustomerId,
                SoId        = req.SoId, // Link với Sales Order nếu có
                InvoiceDate = DateOnly.FromDateTime(DateTime.UtcNow),
                Status      = "ISSUED",
                CreatedAt   = DateTime.UtcNow
            };

            // Tạo dòng hàng + tính tổng
            var items = new List<InvoiceItem>();
            decimal subtotal = 0, discount = 0, tax = 0;

            foreach (var x in req.Items)
            {
                var lineTotal = R2(x.UnitPrice - x.Discount + x.Tax);
                items.Add(new InvoiceItem
                {
                    VehicleId = x.VehicleId,
                    UnitPrice = R2(x.UnitPrice),
                    Discount  = R2(x.Discount),
                    Tax       = R2(x.Tax),
                    LineTotal = lineTotal
                });
                subtotal += R2(x.UnitPrice);
                discount += R2(x.Discount);
                tax      += R2(x.Tax);
            }

            inv.Subtotal   = R2(subtotal);
            inv.Discount   = R2(discount);
            inv.Tax        = R2(tax);
            inv.GrandTotal = R2(inv.Subtotal - inv.Discount + inv.Tax);

            // Sử dụng transaction để đảm bảo tính nhất quán
            await using var tx = await _context.Database.BeginTransactionAsync();
            try
            {
                _context.Invoices.Add(inv);
                await _context.SaveChangesAsync();           // cần InvoiceId

                // gắn FK invoice cho từng item rồi lưu
                foreach (var it in items) it.InvoiceId = inv.InvoiceId;
                await _context.InvoiceItems.AddRangeAsync(items);

                // ✅ Cập nhật vehicle status = SOLD khi tạo invoice
                // NHƯNG: Nếu Invoice có SoId (từ Sales Order), KHÔNG chuyển SOLD ở đây
                // Vì sẽ chuyển SOLD khi confirm Sales Order
                if (!req.SoId.HasValue)
                {
                    var now = DateTime.UtcNow;
                    foreach (var vehicle in vehicles)
                    {
                        vehicle.Status = "SOLD";
                        vehicle.UpdatedAt = now;
                    }
                    _context.Vehicles.UpdateRange(vehicles);
                }

                await _context.SaveChangesAsync();
                await tx.CommitAsync();
            }
            catch (Exception ex)
            {
                await tx.RollbackAsync();
                Console.WriteLine($"[Invoice Create] Error: {ex.Message}");
                Console.WriteLine($"[Invoice Create] StackTrace: {ex.StackTrace}");
                if (ex.InnerException != null)
                {
                    Console.WriteLine($"[Invoice Create] InnerException: {ex.InnerException.Message}");
                }
                throw;
            }

            // map trả DTO đầy đủ
            var created = await _context.Invoices
                .Include(i => i.Customer)
                .Include(i => i.InvoiceItems).ThenInclude(it => it.Vehicle)
                .FirstAsync(i => i.InvoiceId == inv.InvoiceId);

            return CreatedAtAction(nameof(GetById), new { id = inv.InvoiceId }, created.Adapt<InvoiceDto>());
        }

        // PUT: api/invoices/{id}  (upsert items + tính lại tổng, chặn khi đã có allocation)
        [HttpPut("{id:long}")]
        public async Task<IActionResult> Update(long id, [FromBody] InvoiceCreateRequest req)
        {
            var inv = await _context.Invoices
                .Include(i => i.InvoiceItems)
                .FirstOrDefaultAsync(i => i.InvoiceId == id);

            if (inv == null) return NotFound();

            // Không cho sửa nếu đã có phân bổ thanh toán
            var hasAlloc = await _context.PaymentAllocations.AnyAsync(a => a.InvoiceId == id);
            if (hasAlloc) return Conflict("Invoice has payment allocations; cannot modify.");

            if (req.Items == null || req.Items.Count == 0)
                return BadRequest("Invoice must have at least one item.");

            inv.CustomerId = req.CustomerId;

            // Xoá items cũ, thêm items mới
            _context.InvoiceItems.RemoveRange(inv.InvoiceItems);
            await _context.SaveChangesAsync();

            decimal subtotal = 0, discount = 0, tax = 0;
            var newItems = new List<InvoiceItem>();

            foreach (var x in req.Items)
            {
                var lineTotal = R2(x.UnitPrice - x.Discount + x.Tax);
                newItems.Add(new InvoiceItem
                {
                    InvoiceId = id,
                    VehicleId = x.VehicleId,
                    UnitPrice = R2(x.UnitPrice),
                    Discount  = R2(x.Discount),
                    Tax       = R2(x.Tax),
                    LineTotal = lineTotal
                });
                subtotal += R2(x.UnitPrice);
                discount += R2(x.Discount);
                tax      += R2(x.Tax);
            }

            await _context.InvoiceItems.AddRangeAsync(newItems);

            inv.Subtotal   = R2(subtotal);
            inv.Discount   = R2(discount);
            inv.Tax        = R2(tax);
            inv.GrandTotal = R2(inv.Subtotal - inv.Discount + inv.Tax);

            await _context.SaveChangesAsync();
            return NoContent();
        }

        // DELETE: api/invoices/{id} (chặn xoá nếu đã phân bổ thanh toán)
        [HttpDelete("{id:long}")]
        public async Task<IActionResult> Delete(long id)
        {
            var hasAlloc = await _context.PaymentAllocations.AnyAsync(a => a.InvoiceId == id);
            if (hasAlloc) return Conflict("Invoice has payment allocations; cannot delete.");

            var entity = await _context.Invoices.FindAsync(id);
            if (entity == null) return NotFound();

            _context.Invoices.Remove(entity);
            await _context.SaveChangesAsync();
            return NoContent();
        }

        // GET: api/invoices/{id}/pdf - Generate PDF invoice
        [HttpGet("{id:long}/pdf")]
        public async Task<IActionResult> GetPdf(long id)
        {
            var invoice = await _context.Invoices
                .AsNoTracking()
                .Include(i => i.Customer)
                .Include(i => i.So) // Include Sales Order if exists
                .Include(i => i.InvoiceItems)
                    .ThenInclude(it => it.Vehicle)
                        .ThenInclude(v => v.Model)
                            .ThenInclude(m => m.Brand)
                .FirstOrDefaultAsync(i => i.InvoiceId == id);

            if (invoice == null) return NotFound($"Invoice with ID {id} not found.");

            try
            {
                var pdfBytes = InvoicePdfGenerator.Generate(invoice);
                var fileName = $"Invoice_{invoice.InvoiceNo}.pdf";
                return File(pdfBytes, "application/pdf", fileName);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[Invoice PDF] Error: {ex.Message}");
                Console.WriteLine($"[Invoice PDF] StackTrace: {ex.StackTrace}");
                if (ex.InnerException != null)
                {
                    Console.WriteLine($"[Invoice PDF] InnerException: {ex.InnerException.Message}");
                }
                return StatusCode(500, new { 
                    message = "Failed to generate PDF invoice",
                    error = ex.Message,
                    innerError = ex.InnerException?.Message
                });
            }
        }
    }
}
