using System;
using System.Collections.Generic;
using System.Linq;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ShowroomCar.Application.Dtos;
using ShowroomCar.Infrastructure.Persistence.Entities;

namespace ShowroomCar.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize(Policy = "RequireEmployee")]
    public class SalesOrdersController : ControllerBase
    {
        private readonly ShowroomDbContext _db;
        public SalesOrdersController(ShowroomDbContext db) => _db = db;

        private static string NewNo(string pfx) => $"{pfx}-{DateTime.UtcNow:yyyyMMddHHmmssfff}";

        // GET: api/salesorders
        [HttpGet]
        public async Task<ActionResult<IEnumerable<SalesOrderDto>>> List([FromQuery] long? customerId = null)
        {
            var query = _db.SalesOrders
                .AsNoTracking()
                .Include(o => o.Customer)
                .Include(o => o.SalesOrderItems).ThenInclude(i => i.Vehicle)
                .AsQueryable();
            
            // Filter by customerId if provided
            if (customerId.HasValue)
            {
                query = query.Where(o => o.CustomerId == customerId.Value);
            }
            
            var data = await query
                .OrderByDescending(o => o.SoId)
                .ToListAsync();

            var dto = data.Select(o => new SalesOrderDto
            {
                SoId = o.SoId,
                SoNo = o.SoNo,
                CustomerId = o.CustomerId,
                CustomerName = o.Customer?.FullName ?? "",
                OrderDate = o.OrderDate,
                Status = o.Status,
                Subtotal = o.Subtotal,
                Discount = o.Discount,
                Tax = o.Tax,
                GrandTotal = o.GrandTotal,
                Items = o.SalesOrderItems.Select(i => new SalesOrderItemDto
                {
                    SoItemId = i.SoItemId,
                    VehicleId = i.VehicleId,
                    VehicleVin = i.Vehicle?.Vin ?? "",
                    SellPrice = i.SellPrice,
                    Discount = i.Discount ?? 0m,
                    Tax = i.Tax ?? 0m
                }).ToList()
            });

            return Ok(dto);
        }

        // GET: api/salesorders/{id}
        [HttpGet("{id:long}")]
        public async Task<ActionResult<SalesOrderDto>> Get(long id)
        {
            var o = await _db.SalesOrders
                .AsNoTracking()
                .Include(x => x.Customer)
                .Include(x => x.SalesOrderItems).ThenInclude(i => i.Vehicle)
                .FirstOrDefaultAsync(x => x.SoId == id);

            if (o == null) return NotFound();

            var dto = new SalesOrderDto
            {
                SoId = o.SoId,
                SoNo = o.SoNo,
                CustomerId = o.CustomerId,
                CustomerName = o.Customer?.FullName ?? "",
                OrderDate = o.OrderDate,
                Status = o.Status,
                Subtotal = o.Subtotal,
                Discount = o.Discount,
                Tax = o.Tax,
                GrandTotal = o.GrandTotal,
                Items = o.SalesOrderItems.Select(i => new SalesOrderItemDto
                {
                    SoItemId = i.SoItemId,
                    VehicleId = i.VehicleId,
                    VehicleVin = i.Vehicle?.Vin ?? "",
                    SellPrice = i.SellPrice,
                    Discount = i.Discount ?? 0m,
                    Tax = i.Tax ?? 0m
                }).ToList()
            };

            return Ok(dto);
        }

        // POST: api/salesorders
        [HttpPost]
        public async Task<ActionResult<object>> Create([FromBody] SalesOrderCreateRequest req)
        {
            try
            {
                if (req == null)
                    return BadRequest("Request body is required.");

                if (req.Items == null || req.Items.Count == 0)
                    return BadRequest("Sales order must have at least one item.");

                if (req.CustomerId <= 0)
                    return BadRequest($"Valid CustomerId is required. Received: {req.CustomerId}");

                var cust = await _db.Customers.FindAsync(req.CustomerId);
                if (cust == null) 
                    return NotFound($"Customer with ID {req.CustomerId} not found.");

                var vehIds = req.Items.Select(x => x.VehicleId).Distinct().ToList();
                
                // Kiểm tra duplicate VehicleId trong cùng một request
                var duplicateVehIds = req.Items
                    .GroupBy(x => x.VehicleId)
                    .Where(g => g.Count() > 1)
                    .Select(g => g.Key)
                    .ToList();
                if (duplicateVehIds.Any())
                {
                    return BadRequest($"Duplicate VehicleId in items. Duplicate IDs: {string.Join(", ", duplicateVehIds)}");
                }
                
                if (vehIds.Any(id => id <= 0))
                {
                    var invalidIds = vehIds.Where(id => id <= 0).ToList();
                    return BadRequest($"Invalid VehicleId in items. Invalid IDs: {string.Join(", ", invalidIds)}");
                }

                // Validate SellPrice
                if (req.Items.Any(x => x.SellPrice <= 0))
                {
                    var invalidItems = req.Items
                        .Where(x => x.SellPrice <= 0)
                        .Select(x => $"VehicleId {x.VehicleId} (SellPrice: {x.SellPrice})")
                        .ToList();
                    return BadRequest($"All items must have SellPrice > 0. Invalid items: {string.Join(", ", invalidItems)}");
                }

                // Kiểm tra xem vehicle đã có trong Sales Order khác chưa (vehicle_id là UNIQUE trong sales_order_items)
                // Kiểm tra tất cả Sales Orders (trừ COMPLETED vì đã bán xong)
                var existingSoItems = await _db.SalesOrderItems
                    .Where(soi => vehIds.Contains(soi.VehicleId))
                    .Include(soi => soi.So)
                    .Where(soi => soi.So.Status != "COMPLETED") // Chỉ kiểm tra Sales Order chưa hoàn thành
                    .ToListAsync();
                
                // ✅ Tự động xóa Sales Order WAITING cũ nếu vehicle đã có trong đó
                var waitingSoItems = existingSoItems
                    .Where(soi => soi.So.Status == "WAITING")
                    .GroupBy(soi => soi.SoId)
                    .Select(g => g.Key)
                    .ToList();
                
                if (waitingSoItems.Any())
                {
                    var waitingSalesOrders = await _db.SalesOrders
                        .Include(so => so.SalesOrderItems)
                        .Where(so => waitingSoItems.Contains(so.SoId))
                        .ToListAsync();
                    
                    foreach (var oldSo in waitingSalesOrders)
                    {
                        // Reset vehicle status về trạng thái trước đó (RESERVED hoặc IN_STOCK)
                        foreach (var oldItem in oldSo.SalesOrderItems)
                        {
                            var oldVehicle = await _db.Vehicles
                                .FirstOrDefaultAsync(v => v.VehicleId == oldItem.VehicleId);
                            
                            if (oldVehicle != null)
                            {
                                // Nếu vehicle có ReservedRequestId, giữ status RESERVED
                                // Nếu không, chuyển về IN_STOCK
                                if (oldVehicle.ReservedRequestId.HasValue)
                                {
                                    oldVehicle.Status = "RESERVED";
                                }
                                else
                                {
                                    oldVehicle.Status = "IN_STOCK";
                                }
                                oldVehicle.UpdatedAt = DateTime.UtcNow;
                            }
                        }
                        
                        // Xóa Sales Order Items và Sales Order
                        _db.SalesOrderItems.RemoveRange(oldSo.SalesOrderItems);
                        _db.SalesOrders.Remove(oldSo);
                    }
                    
                    await _db.SaveChangesAsync();
                }
                
                // Kiểm tra lại sau khi xóa Sales Order WAITING
                var remainingSoItems = await _db.SalesOrderItems
                    .AsNoTracking()
                    .Where(soi => vehIds.Contains(soi.VehicleId))
                    .Include(soi => soi.So)
                    .Where(soi => soi.So.Status != "COMPLETED" && soi.So.Status != "WAITING")
                    .ToListAsync();
                
                if (remainingSoItems.Any())
                {
                    var conflictVehicles = remainingSoItems
                        .Select(x => $"VehicleId {x.VehicleId} (already in SO #{x.SoId} - {x.So.SoNo}, Status: {x.So.Status})")
                        .ToList();
                    return Conflict($"Some vehicles are already in active Sales Orders (not WAITING). Please delete or complete the existing Sales Orders first. Conflicts: {string.Join(", ", conflictVehicles)}");
                }

                var vehicles = await _db.Vehicles
                    .Where(v => vehIds.Contains(v.VehicleId))
                    .ToListAsync();

                if (vehicles.Count != vehIds.Count)
                {
                    var foundIds = vehicles.Select(v => v.VehicleId).ToList();
                    var missingIds = vehIds.Except(foundIds).ToList();
                    return BadRequest($"Some vehicles not found. Missing VehicleIds: {string.Join(", ", missingIds)}");
                }

                // Cho phép IN_STOCK, RESERVED, hoặc ALLOCATED (xe từ reserved vehicles có thể là RESERVED)
                var allowedStatuses = new[] { "IN_STOCK", "RESERVED", "ALLOCATED" };
                if (vehicles.Any(v => !allowedStatuses.Contains(v.Status, StringComparer.OrdinalIgnoreCase)))
                {
                    var invalidVehicles = vehicles
                        .Where(v => !allowedStatuses.Contains(v.Status, StringComparer.OrdinalIgnoreCase))
                        .Select(v => $"VehicleId {v.VehicleId} (Status: {v.Status})")
                        .ToList();
                    return Conflict($"All vehicles must be IN_STOCK, RESERVED, or ALLOCATED. Invalid vehicles: {string.Join(", ", invalidVehicles)}");
                }

                // ✅ Load VehicleRequests trước khi vào transaction để tránh deadlock
                var reservedRequestIds = vehicles
                    .Where(v => v.ReservedRequestId.HasValue)
                    .Select(v => v.ReservedRequestId!.Value)
                    .Distinct()
                    .ToList();
                
                var vehicleRequestsToUpdate = new List<VehicleRequest>();
                if (reservedRequestIds.Any())
                {
                    vehicleRequestsToUpdate = await _db.VehicleRequests
                        .AsNoTracking()
                        .Where(r => reservedRequestIds.Contains(r.RequestId) && r.Status != "CANCELED")
                        .ToListAsync();
                }

                await using var tx = await _db.Database.BeginTransactionAsync();

                try
                {
                    // Tính toán
                    var subtotal = req.Items.Sum(x => x.SellPrice);
                    var discount = req.Items.Sum(x => x.Discount);
                    var tax = req.Items.Sum(x => x.Tax);
                    var grandTotal = subtotal - discount + tax;

                    var so = new SalesOrder
                    {
                        SoNo = NewNo("SO"),
                        CustomerId = req.CustomerId,
                        OrderDate = DateOnly.FromDateTime(DateTime.UtcNow),
                        Status = "WAITING",
                        Subtotal = subtotal,
                        Discount = discount,
                        Tax = tax,
                        GrandTotal = grandTotal
                    };
                    await _db.SalesOrders.AddAsync(so);
                    await _db.SaveChangesAsync();

                    var items = req.Items.Select(x => new SalesOrderItem
                    {
                        SoId = so.SoId,
                        VehicleId = x.VehicleId,
                        SellPrice = x.SellPrice,
                        Discount = x.Discount,
                        Tax = x.Tax
                    }).ToList();

                    await _db.SalesOrderItems.AddRangeAsync(items);

                    // Giữ xe
                    foreach (var v in vehicles)
                    {
                        v.Status = "ALLOCATED";
                        v.UpdatedAt = DateTime.UtcNow;
                    }
                    
                    // ✅ Cập nhật VehicleRequest status = "ALLOCATED" nếu vehicle có ReservedRequestId
                    if (vehicleRequestsToUpdate.Any())
                    {
                        // Load lại VehicleRequests trong transaction để có thể update
                        var requestIds = vehicleRequestsToUpdate.Select(vr => vr.RequestId).ToList();
                        var vehicleRequests = await _db.VehicleRequests
                            .Where(r => requestIds.Contains(r.RequestId))
                            .ToListAsync();
                        
                        foreach (var vr in vehicleRequests)
                        {
                            vr.Status = "ALLOCATED";
                        }
                    }

                    await _db.SaveChangesAsync();
                    await tx.CommitAsync();

                    return CreatedAtAction(nameof(Get), new { id = so.SoId }, new { soId = so.SoId, soNo = so.SoNo });
                }
                catch (Exception ex)
                {
                    await tx.RollbackAsync();
                    // Log lỗi chi tiết
                    Console.WriteLine($"[SalesOrder Create] Error: {ex.Message}");
                    Console.WriteLine($"[SalesOrder Create] StackTrace: {ex.StackTrace}");
                    if (ex.InnerException != null)
                    {
                        Console.WriteLine($"[SalesOrder Create] InnerException: {ex.InnerException.Message}");
                    }
                    return StatusCode(500, new { 
                        message = "Failed to create sales order",
                        error = ex.Message,
                        innerError = ex.InnerException?.Message
                    });
                }
            }
            catch (Exception ex)
            {
                // Log lỗi validation hoặc lỗi khác
                Console.WriteLine($"[SalesOrder Create] Validation Error: {ex.Message}");
                Console.WriteLine($"[SalesOrder Create] StackTrace: {ex.StackTrace}");
                return StatusCode(500, new { 
                    message = "Failed to create sales order",
                    error = ex.Message,
                    innerError = ex.InnerException?.Message
                });
            }
        }

        // ✅ POST: api/salesorders/{id}/confirm
        [HttpPost("{id:long}/confirm")]
        public async Task<ActionResult<object>> Confirm(long id)
        {
            var so = await _db.SalesOrders
                .Include(s => s.SalesOrderItems)
                .ThenInclude(i => i.Vehicle)
                .Include(s => s.Invoices)
                .FirstOrDefaultAsync(s => s.SoId == id);

            if (so == null) return NotFound();
            if (so.Status == "COMPLETED")
                return Conflict("Order already confirmed.");

            // Chỉ cho phép confirm khi status là "WAITING"
            if (so.Status != "WAITING")
                return Conflict($"Sales Order must be in WAITING status to confirm. Current status: {so.Status}");

            // Kiểm tra xem Invoice đã được tạo cho Sales Order này chưa
            var existingInvoice = await _db.Invoices
                .FirstOrDefaultAsync(i => i.SoId == so.SoId);
            
            if (existingInvoice != null)
                return Conflict($"Invoice already exists for this Sales Order. Invoice: {existingInvoice.InvoiceNo}");

            await using var tx = await _db.Database.BeginTransactionAsync();
            try
            {
                var now = DateTime.UtcNow;

                // ✅ BƯỚC 1: Cập nhật Vehicle status = "SOLD" và VehicleRequest status = "SOLD"
                var vehicleIds = so.SalesOrderItems.Select(i => i.VehicleId).ToList();
                var updatedVehicleRequestIds = new HashSet<long>();
                
                foreach (var item in so.SalesOrderItems)
                {
                    if (item.Vehicle == null)
                        return BadRequest($"Vehicle not found for Sales Order Item {item.SoItemId}");

                    // Cập nhật Vehicle status = "SOLD"
                    item.Vehicle.Status = "SOLD";
                    item.Vehicle.UpdatedAt = now;
                    
                    // ✅ Cập nhật VehicleRequest status = "SOLD" nếu vehicle có ReservedRequestId
                    if (item.Vehicle.ReservedRequestId.HasValue)
                    {
                        var requestId = item.Vehicle.ReservedRequestId.Value;
                        if (!updatedVehicleRequestIds.Contains(requestId))
                        {
                            var vehicleRequest = await _db.VehicleRequests
                                .FirstOrDefaultAsync(r => r.RequestId == requestId);
                            
                            if (vehicleRequest != null && vehicleRequest.Status != "CANCELED")
                            {
                                vehicleRequest.Status = "SOLD";
                                vehicleRequest.ProcessedAt = now;
                                vehicleRequest.SoId = so.SoId; // Link với Sales Order
                                _db.VehicleRequests.Update(vehicleRequest);
                                updatedVehicleRequestIds.Add(requestId);
                            }
                        }
                    }
                }
                
                // ✅ Cập nhật tất cả VehicleRequest khác có VehicleId trùng với vehicles trong SO
                // (Trường hợp VehicleRequest được link qua VehicleId nhưng không có ReservedRequestId)
                var vehicleRequestsByVehicleId = await _db.VehicleRequests
                    .Where(r => r.VehicleId.HasValue &&
                                vehicleIds.Contains(r.VehicleId.Value) && 
                                !updatedVehicleRequestIds.Contains(r.RequestId) &&
                                r.Status != "CANCELED" &&
                                r.Status != "SOLD")
                    .ToListAsync();
                
                foreach (var vr in vehicleRequestsByVehicleId)
                {
                    vr.Status = "SOLD";
                    vr.ProcessedAt = now;
                    if (vr.SoId == null)
                    {
                        vr.SoId = so.SoId; // Link với Sales Order nếu chưa có
                    }
                    _db.VehicleRequests.Update(vr);
                    updatedVehicleRequestIds.Add(vr.RequestId);
                }

                // ✅ BƯỚC 2: Tự động tạo Invoice khi confirm Sales Order
                var inv = new Invoice
                {
                    InvoiceNo = NewNo("INV"),
                    CustomerId = so.CustomerId,
                    SoId = so.SoId,
                    InvoiceDate = DateOnly.FromDateTime(now),
                    Status = "ISSUED",
                    Subtotal = so.Subtotal,
                    Discount = so.Discount,
                    Tax = so.Tax,
                    GrandTotal = so.GrandTotal,
                    CreatedAt = now
                };
                await _db.Invoices.AddAsync(inv);
                await _db.SaveChangesAsync(); // Cần InvoiceId để tạo InvoiceItems

                // Tạo InvoiceItems với LineTotal được tính toán
                foreach (var item in so.SalesOrderItems)
                {
                    var lineTotal = item.SellPrice - (item.Discount ?? 0m) + (item.Tax ?? 0m);
                    await _db.InvoiceItems.AddAsync(new InvoiceItem
                    {
                        InvoiceId = inv.InvoiceId,
                        VehicleId = item.VehicleId,
                        UnitPrice = item.SellPrice,
                        Discount = item.Discount ?? 0m,
                        Tax = item.Tax ?? 0m,
                        LineTotal = Math.Round(lineTotal, 2, MidpointRounding.AwayFromZero)
                    });
                }

                // ✅ BƯỚC 3: Cập nhật Sales Order status = "COMPLETED"
                so.Status = "COMPLETED";
                await _db.SaveChangesAsync();

                // ✅ Cập nhật PO Status = APPROVED khi SO được confirm
                // Tạm thời comment để làm sạch code
                /*
                // Tìm tất cả PO liên quan thông qua Vehicle → GoodsReceiptItem → GoodsReceipt → PO
                var vehicleIds = so.SalesOrderItems.Select(i => i.VehicleId).ToList();
                
                Console.WriteLine($"[SO Confirm] SO #{so.SoId}: Found {vehicleIds.Count} vehicles");
                
                if (vehicleIds.Any())
                {
                    // Lấy tất cả GoodsReceiptItems của các Vehicle trong SO
                    var grItems = await _db.GoodsReceiptItems
                        .AsNoTracking()
                        .Include(gri => gri.Gr)
                        .Where(gri => vehicleIds.Contains(gri.VehicleId) && 
                                     gri.Gr != null && 
                                     gri.Gr.PoId.HasValue)
                        .ToListAsync();

                    Console.WriteLine($"[SO Confirm] Found {grItems.Count} GoodsReceiptItems with PO");

                    // Lấy danh sách PO IDs duy nhất
                    var poIds = grItems
                        .Select(gri => gri.Gr.PoId.Value)
                        .Distinct()
                        .ToList();

                    Console.WriteLine($"[SO Confirm] Found {poIds.Count} unique PO IDs: {string.Join(", ", poIds)}");

                    // Cập nhật tất cả PO liên quan thành APPROVED
                    if (poIds.Any())
                    {
                        // Detach PO nếu đã được track để tránh conflict
                        foreach (var poId in poIds)
                        {
                            var existingPo = _db.ChangeTracker.Entries<PurchaseOrder>()
                                .FirstOrDefault(e => e.Entity.PoId == poId);
                            if (existingPo != null)
                            {
                                existingPo.State = EntityState.Detached;
                            }
                        }

                        var posToUpdate = await _db.PurchaseOrders
                            .Where(po => poIds.Contains(po.PoId))
                            .ToListAsync();

                        Console.WriteLine($"[SO Confirm] Updating {posToUpdate.Count} Purchase Orders to APPROVED");

                        foreach (var po in posToUpdate)
                        {
                            Console.WriteLine($"[SO Confirm] Updating PO #{po.PoId} ({po.PoNo}) from {po.Status} to APPROVED");
                            po.Status = "APPROVED";
                        }

                        _db.PurchaseOrders.UpdateRange(posToUpdate);
                        await _db.SaveChangesAsync();
                        Console.WriteLine($"[SO Confirm] ✅ Successfully updated {posToUpdate.Count} PO(s) to APPROVED");
                    }
                    else
                    {
                        Console.WriteLine($"[SO Confirm] ⚠️ No PO IDs found for vehicles in SO #{so.SoId}");
                    }
                }
                else
                {
                    Console.WriteLine($"[SO Confirm] ⚠️ No vehicles found in SO #{so.SoId}");
                }
                */

                await tx.CommitAsync();

                // Đếm số lượng vehicles và vehicle requests đã được cập nhật
                var vehiclesUpdated = so.SalesOrderItems.Count;
                var vehicleRequestsUpdated = updatedVehicleRequestIds.Count;

                return Ok(new
                {
                    message = $"Sales order confirmed. Status changed to COMPLETED. {vehiclesUpdated} vehicle(s) marked as SOLD. {vehicleRequestsUpdated} vehicle request(s) updated to SOLD.",
                    soId = so.SoId,
                    soNo = so.SoNo,
                    soStatus = so.Status,
                    invoiceId = inv.InvoiceId,
                    invoiceNo = inv.InvoiceNo,
                    vehiclesUpdated = vehiclesUpdated,
                    vehicleRequestsUpdated = vehicleRequestsUpdated
                });
            }
            catch (Exception ex)
            {
                await tx.RollbackAsync();
                return BadRequest(ex.Message);
            }
        }

        // DELETE: api/salesorders/{id}
        [HttpDelete("{id:long}")]
        public async Task<IActionResult> Delete(long id)
        {
            var o = await _db.SalesOrders
                .Include(x => x.SalesOrderItems)
                .Include(x => x.Invoices) // Check if has invoice
                .FirstOrDefaultAsync(x => x.SoId == id);

            if (o == null) return NotFound();

            // Không cho phép xóa nếu đã có Invoice
            if (o.Invoices != null && o.Invoices.Any())
            {
                return Conflict("Cannot delete sales order that has an associated invoice. Please delete the invoice first.");
            }

            // Không cho phép xóa nếu status = COMPLETED và đã có Invoice (double check)
            if (o.Status == "COMPLETED")
            {
                var hasInvoice = await _db.Invoices.AnyAsync(i => i.SoId == o.SoId);
                if (hasInvoice)
                {
                    return Conflict("Cannot delete completed sales order that has an associated invoice.");
                }
            }

            await using var tx = await _db.Database.BeginTransactionAsync();
            try
            {
                // Reset vehicle status trước khi xóa items
                var vehicleIds = o.SalesOrderItems.Select(i => i.VehicleId).ToList();
                var vehicles = await _db.Vehicles
                    .Where(v => vehicleIds.Contains(v.VehicleId))
                    .ToListAsync();

                foreach (var vehicle in vehicles)
                {
                    // Nếu vehicle được reserved bởi request, giữ status RESERVED
                    // Nếu không, reset về IN_STOCK
                    if (!vehicle.ReservedRequestId.HasValue)
                    {
                        vehicle.Status = "IN_STOCK";
                        vehicle.UpdatedAt = DateTime.UtcNow;
                    }
                    else
                    {
                        // Nếu có ReservedRequestId, giữ status RESERVED
                        vehicle.Status = "RESERVED";
                        vehicle.UpdatedAt = DateTime.UtcNow;
                    }
                }

                // Xóa items trước
                _db.SalesOrderItems.RemoveRange(o.SalesOrderItems);
                
                // Xóa sales order
                _db.SalesOrders.Remove(o);
                
                await _db.SaveChangesAsync();
                await tx.CommitAsync();
                
                return NoContent();
            }
            catch (Exception ex)
            {
                await tx.RollbackAsync();
                Console.WriteLine($"[SalesOrder Delete] Error: {ex.Message}");
                Console.WriteLine($"[SalesOrder Delete] StackTrace: {ex.StackTrace}");
                if (ex.InnerException != null)
                {
                    Console.WriteLine($"[SalesOrder Delete] InnerException: {ex.InnerException.Message}");
                }
                return StatusCode(500, new { 
                    message = "Failed to delete sales order",
                    error = ex.Message,
                    innerError = ex.InnerException?.Message
                });
            }
        }
    }
}
