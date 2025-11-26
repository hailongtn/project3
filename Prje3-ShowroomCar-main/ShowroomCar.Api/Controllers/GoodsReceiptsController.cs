using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ShowroomCar.Application.Dtos;
using ShowroomCar.Infrastructure.Persistence.Entities;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;

namespace ShowroomCar.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize(Policy = "RequireAdmin")]
    public class GoodsReceiptsController : ControllerBase
    {
        private readonly ShowroomDbContext _db;
        private readonly IHttpContextAccessor _http;
        public GoodsReceiptsController(ShowroomDbContext db, IHttpContextAccessor http)
        {
            _db = db; _http = http;
        }

        private static string NewNo(string pfx) => $"{pfx}-{DateTime.UtcNow:yyyyMMddHHmmssfff}";
        private long? CurrentUserId()
        {
            var u = _http.HttpContext?.User;
            var sub = u?.FindFirst(ClaimTypes.NameIdentifier)?.Value ?? u?.FindFirst("sub")?.Value;
            return long.TryParse(sub, out var id) ? id : (long?)null;
        }

        // GET: api/GoodsReceipts
        [HttpGet]
        public async Task<ActionResult<IEnumerable<GoodsReceiptDto>>> GetAll()
        {
            var data = await _db.GoodsReceipts
                .AsNoTracking()
                .Include(g => g.GoodsReceiptItems)
                .ThenInclude(i => i.Vehicle)
                .ThenInclude(v => v.Model)
                .OrderByDescending(g => g.GrId)
                .ToListAsync();

            var dtos = data.Select(gr => new GoodsReceiptDto
            {
                GrId = gr.GrId,
                GrNo = gr.GrNo,
                PoId = gr.PoId,
                ReceiptDate = gr.ReceiptDate,
                WarehouseId = gr.WarehouseId,
                Items = gr.GoodsReceiptItems.Select(i => new GoodsReceiptItemDto
                {
                    GrItemId = i.GrItemId,
                    GrId = i.GrId,
                    VehicleId = i.VehicleId,
                    Vin = i.Vehicle?.Vin ?? "",
                    EngineNo = i.Vehicle?.EngineNo ?? "",
                    LandedCost = i.LandedCost ?? 0
                }).ToList()
            });

            return Ok(dtos);
        }

        // GET: api/GoodsReceipts/{id}
        [HttpGet("{id:long}")]
        public async Task<ActionResult<GoodsReceiptDto>> Get(long id)
        {
            var gr = await _db.GoodsReceipts
                .AsNoTracking()
                .Include(g => g.GoodsReceiptItems)
                .FirstOrDefaultAsync(g => g.GrId == id);
            if (gr == null) return NotFound();

            var vins = await _db.Vehicles
                .Where(v => gr.GoodsReceiptItems.Select(i => i.VehicleId).Contains(v.VehicleId))
                .Select(v => new { v.VehicleId, v.Vin, v.EngineNo })
                .ToListAsync();

            var dto = new GoodsReceiptDto
            {
                GrId = gr.GrId,
                GrNo = gr.GrNo,
                PoId = gr.PoId,
                ReceiptDate = gr.ReceiptDate,
                WarehouseId = gr.WarehouseId,
                Items = gr.GoodsReceiptItems.Select(i => new GoodsReceiptItemDto
                {
                    GrItemId = i.GrItemId,
                    GrId = i.GrId,
                    VehicleId = i.VehicleId,
                    Vin = vins.FirstOrDefault(x => x.VehicleId == i.VehicleId)?.Vin ?? "",
                    EngineNo = vins.FirstOrDefault(x => x.VehicleId == i.VehicleId)?.EngineNo ?? "",
                    LandedCost = i.LandedCost ?? 0
                }).ToList()
            };
            return Ok(dto);
        }

        [HttpPost]
        public async Task<ActionResult<object>> Create(GoodsReceiptCreateRequest req)
        {
            if (req.Vehicles == null || req.Vehicles.Count == 0)
                return BadRequest("Vehicles is empty.");

            var wh = await _db.Warehouses.FindAsync(req.WarehouseId);
            if (wh == null) return NotFound("Warehouse not found.");

            // ✅ Validate PO and vehicle quantities according to PO items
            PurchaseOrder po = null;
            long? requestId = null;
            long? customerId = null;
            
            if (req.PoId.HasValue)
            {
                po = await _db.PurchaseOrders
                    .AsNoTracking()
                    .Include(p => p.PurchaseOrderItems)
                    .FirstOrDefaultAsync(p => p.PoId == req.PoId.Value);
                    
                if (po == null) 
                    return BadRequest("PO not found.");

                // Chỉ cho phép tạo GR khi PO đã được supplier xác nhận (status = RECEIVING)
                if (po.Status != "RECEIVING")
                {
                    return BadRequest(
                        $"Cannot create Goods Receipt for PO {po.PoNo}. " +
                        $"PO must be confirmed by supplier first (status must be RECEIVING). " +
                        $"Current status: {po.Status}"
                    );
                }

                // Lấy RequestId và CustomerId từ PO nếu có (PO được tạo từ VehicleRequest)
                requestId = po.RequestId;
                customerId = po.CustomerId;

                // Count vehicles by ModelId
                var vehicleCountsByModel = req.Vehicles
                    .GroupBy(v => v.ModelId)
                    .Select(g => new { ModelId = g.Key, Count = g.Count() })
                    .ToList();

                // Validate each ModelId
                foreach (var vehicleCount in vehicleCountsByModel)
                {
                    var poItem = po.PurchaseOrderItems
                        .FirstOrDefault(i => i.ModelId == vehicleCount.ModelId);

                    if (poItem == null)
                    {
                        return BadRequest(
                            $"Model ID {vehicleCount.ModelId} is not in PO {po.PoNo}. " +
                            $"Please check PO items."
                        );
                    }

                    if (vehicleCount.Count > poItem.Qty)
                    {
                        return BadRequest(
                            $"Cannot add {vehicleCount.Count} vehicles for Model ID {vehicleCount.ModelId}. " +
                            $"PO {po.PoNo} only allows {poItem.Qty} vehicles for this model."
                        );
                    }
                }
            }

            // VIN/Engine uniqueness pre-check
            // Normalize VINs and EngineNos (trim and uppercase) for comparison
            var vins = req.Vehicles.Select(v => (v.Vin ?? "").Trim().ToUpper()).Where(v => !string.IsNullOrEmpty(v)).ToList();
            var engs = req.Vehicles.Select(v => (v.EngineNo ?? "").Trim().ToUpper()).Where(v => !string.IsNullOrEmpty(v)).ToList();
            
            // Check for duplicates in the request itself
            if (vins.Count != vins.Distinct().Count() || engs.Count != engs.Distinct().Count())
                return Conflict("Duplicate VIN or Engine No found in the request. Each vehicle must have unique VIN and Engine No.");
            
            // Check against existing vehicles in database
            var existingVins = await _db.Vehicles
                .Where(v => vins.Contains(v.Vin.ToUpper()) || engs.Contains(v.EngineNo.ToUpper()))
                .Select(v => new { v.Vin, v.EngineNo })
                .ToListAsync();
            
            if (existingVins.Any())
            {
                var conflictingVins = existingVins.Where(v => vins.Contains(v.Vin.ToUpper())).Select(v => v.Vin).ToList();
                var conflictingEngs = existingVins.Where(v => engs.Contains(v.EngineNo.ToUpper())).Select(v => v.EngineNo).ToList();
                
                var conflictMessages = new List<string>();
                if (conflictingVins.Any())
                    conflictMessages.Add($"VIN(s) already exist: {string.Join(", ", conflictingVins)}");
                if (conflictingEngs.Any())
                    conflictMessages.Add($"Engine No(s) already exist: {string.Join(", ", conflictingEngs)}");
                
                return Conflict(string.Join(". ", conflictMessages));
            }

            // ✅ Validate ModelId tồn tại trong database và lấy thông tin Model
            var modelIds = req.Vehicles.Select(v => v.ModelId).Distinct().ToList();
            var existingModels = await _db.VehicleModels
                .Where(m => modelIds.Contains(m.ModelId))
                .Select(m => new { m.ModelId, m.BodyType, m.Transmission })
                .ToListAsync();
            
            var missingModels = modelIds.Except(existingModels.Select(m => m.ModelId)).ToList();
            if (missingModels.Any())
                return BadRequest($"Model IDs not found: {string.Join(", ", missingModels)}");

            // Tạo dictionary để lookup bodyType và transmission từ ModelId
            var modelInfoDict = existingModels.ToDictionary(m => m.ModelId);

            await using var tx = await _db.Database.BeginTransactionAsync();
            try
            {
                var now = DateTime.UtcNow;
                var userId = CurrentUserId();

                // 1️⃣ Tạo phiếu nhập
                var gr = new GoodsReceipt
                {
                    GrNo = NewNo("GR"),
                    PoId = req.PoId,
                    ReceiptDate = req.ReceiptDate,
                    WarehouseId = req.WarehouseId,
                    CreatedBy = userId,
                    CreatedAt = now
                };
                await _db.GoodsReceipts.AddAsync(gr);
                await _db.SaveChangesAsync(); // cần GrId

                // 2️⃣ Tạo danh sách xe
                // Nếu PO có RequestId (từ VehicleRequest), xe sẽ được set RESERVED
                // Nếu không, xe sẽ là UNDER_INSPECTION như bình thường
                var vehicleStatus = (requestId.HasValue) ? "RESERVED" : "UNDER_INSPECTION";
                
                var vehicles = new List<Vehicle>();
                foreach (var v in req.Vehicles)
                {
                    // Lấy bodyType và transmission từ Model nếu không được cung cấp
                    var modelInfo = modelInfoDict.GetValueOrDefault(v.ModelId);
                    var bodyType = v.BodyType ?? modelInfo?.BodyType;
                    var transmission = v.Transmission ?? modelInfo?.Transmission;

                    vehicles.Add(new Vehicle
                    {
                        ModelId = v.ModelId,
                        Vin = (v.Vin ?? "").Trim().ToUpper(),  // Normalize VIN
                        EngineNo = (v.EngineNo ?? "").Trim().ToUpper(),  // Normalize EngineNo
                        Color = v.Color?.Trim(),
                        Year = v.Year,
                        Status = vehicleStatus,
                        CurrentWarehouseId = req.WarehouseId,
                        AcquiredAt = now,
                        UpdatedAt = now,
                        // Nếu PO có RequestId, link vehicle với request
                        ReservedRequestId = requestId,
                        ReservedForCustomerId = customerId
                    });
                }
                await _db.Vehicles.AddRangeAsync(vehicles);
                await _db.SaveChangesAsync(); // để có VehicleId

                // 3️⃣ Tạo GR Items và ServiceOrders
                var grItems = new List<GoodsReceiptItem>();
                var svcOrders = new List<ServiceOrder>();
                var baseTime = DateTime.UtcNow;
                var index = 0;

                foreach (var veh in vehicles)
                {
                    grItems.Add(new GoodsReceiptItem
                    {
                        GrId = gr.GrId,
                        VehicleId = veh.VehicleId,
                        LandedCost = 0 // LandedCost removed, set to 0 for backward compatibility
                    });

                    // ✅ Tạo SvcNo unique - rút ngắn để đảm bảo không vượt quá 50 ký tự
                    var uniqueSuffix = Guid.NewGuid().ToString("N").Substring(0, 6).ToUpper();
                    var timestamp = baseTime.ToString("yyyyMMddHHmmss");
                    var svcNo = $"SVC-{timestamp}-{index:D3}-{uniqueSuffix}";
                    
                    // Đảm bảo SvcNo không vượt quá 50 ký tự (giới hạn của database)
                    if (svcNo.Length > 50)
                    {
                        svcNo = svcNo.Substring(0, 50);
                    }
                    
                    svcOrders.Add(new ServiceOrder
                    {
                        SvcNo = svcNo,
                        VehicleId = veh.VehicleId,
                        ModelId = veh.ModelId, // ✅ Thêm ModelId từ Vehicle (đã validate tồn tại)
                        PoId = gr.PoId,        // ✅ Thêm PoId từ GR (nullable)
                        GrId = gr.GrId,        // ✅ Thêm GrId từ GR (nullable nhưng luôn có vì vừa tạo)
                        QuantityExpected = 1,  // ✅ Mỗi ServiceOrder cho 1 xe
                        ScheduledDate = DateOnly.FromDateTime(DateTime.UtcNow),
                        Status = "PLANNED",
                        Notes = "Initial inspection after goods receipt",
                        CreatedBy = userId,
                        CreatedAt = now
                    });
                    
                    index++;
                }

                await _db.GoodsReceiptItems.AddRangeAsync(grItems);
                
                // Log trước khi tạo Service Orders
                Console.WriteLine($"[GR CREATE] Creating {svcOrders.Count} Service Orders for GR {gr.GrNo}");
                foreach (var svc in svcOrders)
                {
                    Console.WriteLine($"[GR CREATE] Service Order: SvcNo={svc.SvcNo}, VehicleId={svc.VehicleId}, ModelId={svc.ModelId}, GrId={svc.GrId}, PoId={svc.PoId}");
                }
                
                await _db.ServiceOrders.AddRangeAsync(svcOrders);
                await _db.SaveChangesAsync();
                
                Console.WriteLine($"[GR CREATE] Successfully created {svcOrders.Count} Service Orders");

                // 4️⃣ Cập nhật trạng thái PO → CLOSED ngay khi tạo GR (bất kể số lượng)
                if (gr.PoId.HasValue)
                {
                    // Reuse the po variable if it was already loaded, otherwise load it
                    if (po == null || po.PoId != gr.PoId.Value)
                    {
                        po = await _db.PurchaseOrders
                        .FirstOrDefaultAsync(p => p.PoId == gr.PoId.Value);
                    }

                    if (po != null)
                    {
                        // ✅ Set CLOSED ngay khi tạo GR thành công (theo yêu cầu nghiệp vụ)
                        po.Status = "CLOSED";
                        _db.PurchaseOrders.Update(po);
                        await _db.SaveChangesAsync();
                    }
                }

                await tx.CommitAsync();

                return CreatedAtAction(nameof(Get), new { id = gr.GrId }, new
                {
                    grId = gr.GrId,
                    grNo = gr.GrNo,
                    Vehicles = vehicles.Select(v => new
                    {
                        VehicleId = v.VehicleId,
                        Vin = v.Vin,
                        EngineNo = v.EngineNo
                    }).ToList(),
                    ServiceOrders = svcOrders.Count
                });
            }
            catch (Exception ex)
            {
                await tx.RollbackAsync();
                // Log chi tiết lỗi để debug
                Console.WriteLine($"[GR CREATE] Transaction failed: {ex.Message}");
                Console.WriteLine($"[GR CREATE] Stack trace: {ex.StackTrace}");
                if (ex.InnerException != null)
                {
                    Console.WriteLine($"[GR CREATE] Inner exception: {ex.InnerException.Message}");
                }
                return StatusCode(500, $"Transaction failed: {ex.Message}. Inner: {ex.InnerException?.Message}");
            }
        }
    }
}