using System;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ShowroomCar.Application.Dtos;
using ShowroomCar.Infrastructure.Persistence.Entities;
using ShowroomCar.Api.Services;
using Microsoft.Extensions.Configuration;
using System.Security.Claims;
using Microsoft.AspNetCore.Http;

namespace ShowroomCar.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class VehicleRequestsController : ControllerBase
    {
        private readonly ShowroomDbContext _db;
        private readonly IHttpContextAccessor _http;

        private const string ROLE_ADMIN = "ADMIN";
        private const string ROLE_EMPLOYEE = "EMPLOYEE";

        public VehicleRequestsController(ShowroomDbContext db, IHttpContextAccessor http)
        {
            _db = db;
            _http = http;
        }

        private long? GetCurrentUserId()
        {
            var u = _http.HttpContext?.User;
            var sub = u?.FindFirst(ClaimTypes.NameIdentifier)?.Value ?? u?.FindFirst("sub")?.Value;
            return long.TryParse(sub, out var id) ? id : (long?)null;
        }

        /// <summary>
        /// CUSTOMER gửi contact đặt xe từ website
        /// </summary>
        [HttpPost]
        [AllowAnonymous]
        public async Task<IActionResult> CreateRequest([FromBody] VehicleRequestCreateDto dto)
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            // Chuẩn hóa CustomerId
            long? customerId = (dto.CustomerId > 0 ? dto.CustomerId : null);

            int modelId;
            long? vehicleId = null;

            // Nếu có VehicleId, lấy ModelId từ Vehicle
            if (dto.VehicleId.HasValue && dto.VehicleId.Value > 0)
            {
            var vehicle = await _db.Vehicles
                    .Include(v => v.Model)
                    .FirstOrDefaultAsync(v => v.VehicleId == dto.VehicleId.Value);

            if (vehicle == null)
                return BadRequest("VehicleId không tồn tại.");

                modelId = vehicle.ModelId;
                vehicleId = vehicle.VehicleId;
                
                // Nếu vehicle được chọn từ car detail, link với request
                vehicle.ReservedRequestId = null; // Sẽ được set sau khi save request
                vehicle.ReservedForCustomerId = customerId;
            }
            // Nếu không có VehicleId, cần ModelId trực tiếp (từ car detail page)
            else
            {
                // Validate ModelId is provided
                if (!dto.ModelId.HasValue || dto.ModelId.Value <= 0)
                    return BadRequest("ModelId is required when VehicleId is not provided.");

                // Kiểm tra ModelId có tồn tại không
                var model = await _db.VehicleModels
                    .FirstOrDefaultAsync(m => m.ModelId == dto.ModelId.Value);

                if (model == null)
                    return BadRequest("ModelId không tồn tại.");

                modelId = dto.ModelId.Value;
            }

            var request = new VehicleRequest
            {
                CustomerId = customerId,
                FullName = dto.FullName,
                Phone = dto.Phone,
                Email = dto.Email,
                Content = dto.Content,

                VehicleId = vehicleId,
                ModelId = modelId,

                PreferredColor = dto.PreferredColor,
                Source = dto.Source ?? "WEB",

                Status = "NEW",
                CreatedAt = DateTime.UtcNow
            };

            _db.VehicleRequests.Add(request);
            await _db.SaveChangesAsync(); // Cần RequestId để link với vehicle

            // ✅ LUỒNG 1: Nếu có VehicleId (xe có sẵn), chỉ link vehicle với request
            // KHÔNG tạo PO và GR ở đây. Chỉ khi confirm thì mới tạo Service Order.
            if (vehicleId.HasValue)
            {
                var vehicle = await _db.Vehicles
                    .Include(v => v.Model)
                    .FirstOrDefaultAsync(v => v.VehicleId == vehicleId.Value);
                
                if (vehicle != null)
                {
                    // Chỉ link vehicle với request, KHÔNG tạo PO và GR
                    vehicle.ReservedRequestId = request.RequestId;
                    vehicle.ReservedForCustomerId = customerId;
                    
                    // Cập nhật request với VehicleId
                    request.VehicleId = vehicle.VehicleId;
                    
                    // Giữ nguyên vehicle status (IN_STOCK) - sẽ chuyển sang RESERVED khi confirm
                    // KHÔNG tạo PO, GR, Service Order ở đây
                    
            await _db.SaveChangesAsync();
                }
            }

            return Ok(new { requestId = request.RequestId });
        }




        /// <summary>
        /// ADMIN / EMPLOYEE xem danh sách request (lọc theo status, có phân trang)
        /// </summary>
        [HttpGet]
        [Authorize(Policy = "RequireEmployee")]
        public async Task<ActionResult> GetRequests(
            [FromQuery] string? status = null,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 10)
        {
            var query = _db.VehicleRequests
                .Include(r => r.Model)
                .Include(r => r.Vehicle) // Include Vehicle để lấy status
                .Include(r => r.PurchaseOrder) // Include PurchaseOrder để lấy PO status
                .AsQueryable();

            if (!string.IsNullOrWhiteSpace(status))
            {
                query = query.Where(r => r.Status == status);
            }

            // Tính tổng số bản ghi
            var totalCount = await query.CountAsync();

            // Phân trang
            var skip = (page - 1) * pageSize;
            var items = await query
                .OrderByDescending(r => r.CreatedAt)
                .Skip(skip)
                .Take(pageSize)
                .Select(r => new VehicleRequestListDto
                {
                    RequestId = r.RequestId,
                    FullName = r.FullName,
                    Phone = r.Phone,
                    Email = r.Email,
                    Status = r.Status,
                    PreferredColor = r.PreferredColor,
                    ModelName = r.Model.Name,
                    CreatedAt = r.CreatedAt,
                    VehicleId = r.VehicleId,
                    VehicleStatus = r.Vehicle != null ? r.Vehicle.Status : null,
                    PoId = r.PoId,
                    PoStatus = r.PurchaseOrder != null ? r.PurchaseOrder.Status : null,
                    PoNo = r.PurchaseOrder != null ? r.PurchaseOrder.PoNo : null
                })
                .ToListAsync();

            var totalPages = (int)Math.Ceiling(totalCount / (double)pageSize);

            return Ok(new
            {
                data = items,
                pagination = new
                {
                    page,
                    pageSize,
                    totalCount,
                    totalPages,
                    hasNextPage = page < totalPages,
                    hasPreviousPage = page > 1
                }
            });
        }

        /// <summary>
        /// ADMIN / EMPLOYEE: Lấy Vehicle Requests có status RESERVED theo CustomerId
        /// Hỗ trợ hiển thị xe đã đặt trước khi tạo Sales Order
        /// </summary>
        [HttpGet("reserved-by-customer")]
        [Authorize(Policy = "RequireEmployee")]
        public async Task<ActionResult> GetReservedByCustomer([FromQuery] long customerId)
        {
            try
            {
                // Load requests với đầy đủ navigation properties
                var requests = await _db.VehicleRequests
                    .AsNoTracking()
                    .Where(r => r.CustomerId == customerId && r.Status == "RESERVED" && r.VehicleId.HasValue)
                    .Include(r => r.Vehicle)
                        .ThenInclude(v => v.Model)
                            .ThenInclude(m => m.Brand)
                    .Include(r => r.Model)
                    .OrderByDescending(r => r.CreatedAt)
                    .ToListAsync();

                // Map sang response sau khi load (để đảm bảo navigation properties được load đầy đủ)
                var results = requests.Select(r => new
                {
                    RequestId = r.RequestId,
                    VehicleId = r.VehicleId,
                    Vehicle = r.Vehicle != null ? new
                    {
                        VehicleId = r.Vehicle.VehicleId,
                        Vin = r.Vehicle.Vin,
                        Status = r.Vehicle.Status,
                        ModelName = r.Vehicle.Model != null ? r.Vehicle.Model.Name : null,
                        BrandName = r.Vehicle.Model != null && r.Vehicle.Model.Brand != null ? r.Vehicle.Model.Brand.Name : null,
                        Color = r.Vehicle.Color,
                        Year = r.Vehicle.Year,
                        BasePrice = r.Vehicle.Model != null ? r.Vehicle.Model.BasePrice : 0m
                    } : null,
                    ModelName = r.Model != null ? r.Model.Name : null,
                    PreferredColor = r.PreferredColor,
                    CreatedAt = r.CreatedAt,
                    BasePrice = r.Model != null ? r.Model.BasePrice : 0m
                }).ToList();

                return Ok(results);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[GetReservedByCustomer] Error: {ex.Message}");
                Console.WriteLine($"[GetReservedByCustomer] StackTrace: {ex.StackTrace}");
                return StatusCode(500, new { 
                    message = "Lỗi khi lấy danh sách xe đã đặt trước",
                    error = ex.Message,
                    innerError = ex.InnerException?.Message
                });
            }
        }

        /// <summary>
        /// ADMIN / EMPLOYEE: Tìm kiếm Vehicle Request theo số điện thoại
        /// Hỗ trợ tìm khách hàng từ Request khi tạo Sales Order
        /// </summary>
        [HttpGet("search-by-phone")]
        [Authorize(Policy = "RequireEmployee")]
        public async Task<ActionResult> SearchByPhone([FromQuery] string phone)
        {
            try
            {
                if (string.IsNullOrWhiteSpace(phone))
                    return BadRequest("Phone number is required.");

                // Load requests với Customer (sử dụng AsNoTracking để tránh tracking issues)
                var requests = await _db.VehicleRequests
                    .AsNoTracking()
                    .Where(r => r.Phone != null && r.Phone.Contains(phone))
                    .Include(r => r.Customer)
                    .OrderByDescending(r => r.CreatedAt)
                    .Take(10) // Giới hạn 10 kết quả
                    .ToListAsync();

                // Map sang anonymous type sau khi load (xử lý null an toàn)
                var results = new List<object>();
                
                foreach (var r in requests)
                {
                    // Xử lý Customer an toàn
                    object? customerInfo = null;
                    if (r.CustomerId.HasValue)
                    {
                        // Kiểm tra Customer đã được load và không null
                        if (r.Customer != null)
                        {
                            try
                            {
                                customerInfo = new
                                {
                                    CustomerId = r.Customer.CustomerId,
                                    FullName = r.Customer.FullName ?? "",
                                    Phone = r.Customer.Phone ?? "",
                                    Email = r.Customer.Email ?? ""
                                };
                            }
                            catch (Exception customerEx)
                            {
                                Console.WriteLine($"[SearchByPhone] Error accessing Customer for Request {r.RequestId}: {customerEx.Message}");
                                customerInfo = null;
                            }
                        }
                        // Nếu Customer null (có thể đã bị xóa), customerInfo sẽ là null
                    }

                    results.Add(new
                    {
                        RequestId = r.RequestId,
                        FullName = r.FullName ?? "",
                        Phone = r.Phone ?? "",
                        Email = r.Email ?? "",
                        CustomerId = r.CustomerId,
                        Status = r.Status ?? "",
                        CreatedAt = r.CreatedAt,
                        Customer = customerInfo
                    });
                }

                return Ok(results);
            }
            catch (Exception ex)
            {
                // Log lỗi để debug
                Console.WriteLine($"[SearchByPhone] Error: {ex.Message}");
                Console.WriteLine($"[SearchByPhone] StackTrace: {ex.StackTrace}");
                if (ex.InnerException != null)
                {
                    Console.WriteLine($"[SearchByPhone] InnerException: {ex.InnerException.Message}");
                }
                return StatusCode(500, new { 
                    message = "Lỗi khi tìm kiếm Vehicle Request theo số điện thoại",
                    error = ex.Message,
                    innerError = ex.InnerException?.Message
                });
            }
        }

        /// <summary>
        /// ADMIN / EMPLOYEE xem chi tiết 1 request
        /// </summary>
        [HttpGet("{id:long}")]
        [Authorize(Policy = "RequireEmployee")]
        public async Task<ActionResult> GetRequest(long id)
        {
            var r = await _db.VehicleRequests
                .Include(x => x.Vehicle)
                .ThenInclude(x => x.Model)
                .FirstOrDefaultAsync(x => x.RequestId == id);

            if (r == null)
                return NotFound();

            var dto = new VehicleRequestDetailDto
            {
                RequestId = r.RequestId,
                CustomerId = r.CustomerId,
                FullName = r.FullName,
                Phone = r.Phone,
                Email = r.Email,
                Content = r.Content,
                ModelId = r.ModelId,
                ModelName = r.Model?.Name,
                PreferredColor = r.PreferredColor,
                VehicleId = r.VehicleId,
                Source = r.Source,
                Status = r.Status,
                PoId = r.PoId,
                SoId = r.SoId,
                CreatedAt = r.CreatedAt,
                ProcessedBy = r.ProcessedBy,
                ProcessedAt = r.ProcessedAt,
                VehicleStatus = r.Vehicle?.Status,
                VehicleVin = r.Vehicle?.Vin,
                VehicleColor = r.Vehicle?.Color,
                VehicleModelName = r.Vehicle?.Model?.Name
            };

            return Ok(dto);
        }

        /// <summary>
        /// ADMIN / EMPLOYEE: gán 1 xe trong kho cho request (khi có xe)
        /// </summary>
        [HttpPut("{id:long}/assign-vehicle")]
        [Authorize(Policy = "RequireEmployee")]
        public async Task<IActionResult> AssignVehicle(long id, [FromQuery] long vehicleId)
        {
            var req = await _db.VehicleRequests
                .FirstOrDefaultAsync(r => r.RequestId == id);

            if (req == null)
                return NotFound("Request không tồn tại.");

            var vehicle = await _db.Vehicles
                .FirstOrDefaultAsync(v => v.VehicleId == vehicleId);

            if (vehicle == null)
                return NotFound("Vehicle không tồn tại.");

            // Có thể kiểm tra status xe: IN_STOCK,...
            if (vehicle.Status != "IN_STOCK")
            {
                return BadRequest("Xe không ở trạng thái IN_STOCK.");
            }

            // Gắn quan hệ nhưng giữ status IN_STOCK (sẽ confirm sau)
            vehicle.ReservedRequestId = req.RequestId;
            vehicle.ReservedForCustomerId = req.CustomerId;
            // Không đổi status ở đây, giữ IN_STOCK để admin confirm sau

            req.VehicleId = vehicle.VehicleId;
            req.Status = "WAITING";

            await _db.SaveChangesAsync();
            return Ok();
        }

        /// <summary>
        /// ADMIN / EMPLOYEE: Confirm vehicle assignment - chuyển status xe sang RESERVED
        /// </summary>
        [HttpPut("{id:long}/confirm-vehicle")]
        [Authorize(Policy = "RequireEmployee")]
        public async Task<IActionResult> ConfirmVehicle(long id)
        {
            try
            {
                var req = await _db.VehicleRequests
                    .Include(r => r.Vehicle)
                    .FirstOrDefaultAsync(r => r.RequestId == id);

                if (req == null)
                {
                    return BadRequest($"Request với ID {id} không tồn tại.");
                }

                if (req.VehicleId == null)
                {
                    return BadRequest($"Request #{id} chưa có vehicle được assign. Vui lòng assign vehicle trước khi confirm.");
                }

                var vehicle = req.Vehicle;
                if (vehicle == null)
                {
                    // Nếu vehicle không được load qua navigation, load trực tiếp
                    vehicle = await _db.Vehicles
                        .FirstOrDefaultAsync(v => v.VehicleId == req.VehicleId.Value);
                    
                    if (vehicle == null)
                    {
                        return BadRequest($"Vehicle với ID {req.VehicleId.Value} không tồn tại.");
                    }
                }

                // Cho phép confirm khi request status = WAITING (đợi khách hàng confirm)
                // Vehicle có thể ở IN_STOCK hoặc các trạng thái khác (đã qua Service Order)
                if (req.Status != "WAITING" && req.Status != "NEW")
                {
                    return BadRequest($"Request phải ở trạng thái WAITING hoặc NEW để confirm. Trạng thái hiện tại: {req.Status ?? "NULL"}");
                }

                // ✅ Tự động tạo Customer nếu chưa có (khi confirm từ WAITING/NEW sang RESERVED)
                long? customerId = req.CustomerId;
                bool customerCreated = false;

                if (!req.CustomerId.HasValue)
                {
                    // Kiểm tra xem đã có Customer với cùng số điện thoại chưa
                    Customer? existingCustomer = null;
                    if (!string.IsNullOrWhiteSpace(req.Phone))
                    {
                        existingCustomer = await _db.Customers
                            .FirstOrDefaultAsync(c => c.Phone == req.Phone);
                    }

                    if (existingCustomer != null)
                    {
                        // Nếu đã có Customer với cùng số điện thoại, sử dụng Customer đó
                        customerId = existingCustomer.CustomerId;
                        req.CustomerId = customerId;
                    }
                    else
                    {
                        // Tạo Customer mới từ thông tin trong VehicleRequest
                        if (string.IsNullOrWhiteSpace(req.FullName))
                        {
                            return BadRequest($"Request #{id} không có FullName để tạo Customer. Vui lòng cập nhật thông tin khách hàng.");
                        }

                        var newCustomer = new Customer
                        {
                            FullName = req.FullName,
                            Phone = req.Phone,
                            Email = req.Email,
                            Address = req.Content, // Sử dụng Content làm Address nếu có
                            CreatedAt = DateTime.UtcNow
                        };

                        _db.Customers.Add(newCustomer);
                        await _db.SaveChangesAsync(); // Cần CustomerId

                        customerId = newCustomer.CustomerId;
                        req.CustomerId = customerId;
                        customerCreated = true;
                    }
                }
                else
                {
                    // Kiểm tra Customer có tồn tại không
                    var existingCustomer = await _db.Customers
                        .FirstOrDefaultAsync(c => c.CustomerId == req.CustomerId.Value);
                    
                    if (existingCustomer == null)
                    {
                        return BadRequest($"Customer với ID {req.CustomerId.Value} không tồn tại.");
                    }
                    
                    customerId = req.CustomerId.Value;
                }

                // ✅ LUỒNG 1: Xe có sẵn - Chỉ tạo Service Order, KHÔNG tạo PO và GR
                // Kiểm tra xem vehicle đã có Service Order chưa (tránh tạo trùng)
                var existingSvcOrder = await _db.ServiceOrders
                    .FirstOrDefaultAsync(svc => svc.VehicleId == vehicle.VehicleId && svc.Status == "PLANNED");

                long? svcOrderId = null;
                string? svcOrderNo = null;
                bool svcOrderCreated = false;

                // Nếu chưa có Service Order, tự động tạo Service Order cho xe đã có sẵn
                if (existingSvcOrder == null)
                {
                    var now = DateTime.UtcNow;
                    var userId = GetCurrentUserId();

                    // Tạo Service Order để kiểm tra xe (không cần PO và GR vì xe đã có sẵn)
                    var svcOrder = new ServiceOrder
                    {
                        SvcNo = $"SVC-{DateTime.UtcNow:yyyyMMddHHmmssfff}",
                        VehicleId = vehicle.VehicleId,
                        ModelId = vehicle.ModelId, // Lấy từ vehicle
                        PoId = null, // Không có PO vì xe đã có sẵn
                        GrId = null, // Không có GR vì xe đã có sẵn
                        QuantityExpected = 1,
                        Status = "PLANNED", // Trạng thái ban đầu
                        CreatedBy = userId,
                        CreatedAt = now
                    };
                    await _db.ServiceOrders.AddAsync(svcOrder);
                    await _db.SaveChangesAsync(); // Cần SvcId
                    svcOrderId = svcOrder.SvcId;
                    svcOrderNo = svcOrder.SvcNo;
                    svcOrderCreated = true;
                }
                else
                {
                    // Nếu đã có Service Order, sử dụng lại
                    svcOrderId = existingSvcOrder.SvcId;
                    svcOrderNo = existingSvcOrder.SvcNo;
                }

                // Chuyển status sang RESERVED
                vehicle.Status = "RESERVED";
                vehicle.UpdatedAt = DateTime.UtcNow;
                vehicle.ReservedRequestId = req.RequestId;
                vehicle.ReservedForCustomerId = customerId; // Sử dụng customerId đã được xử lý
                
                // Đảm bảo vehicle được tracked và update
                _db.Vehicles.Update(vehicle);

                // Cập nhật request status thành RESERVED sau khi confirm
                req.Status = "RESERVED";
                req.ProcessedAt = DateTime.UtcNow;

                await _db.SaveChangesAsync();
                
                // Return updated vehicle status
                var message = "Vehicle confirmed and reserved successfully. Service Order created automatically for inspection.";
                if (customerCreated)
                {
                    message += $" Customer created automatically from request information.";
                }
                if (svcOrderCreated)
                {
                    message += $" Service Order {svcOrderNo} created automatically.";
                }

                return Ok(new { 
                    message = message,
                    vehicleId = vehicle.VehicleId,
                    vehicleStatus = vehicle.Status,
                    requestStatus = req.Status,
                    customerId = customerId,
                    customerCreated = customerCreated,
                    svcOrderId = svcOrderId,
                    svcOrderNo = svcOrderNo,
                    svcOrderCreated = svcOrderCreated
                });
            }
            catch (Exception ex)
            {
                // Log lỗi để debug
                Console.WriteLine($"[ConfirmVehicle] Error: {ex.Message}");
                Console.WriteLine($"[ConfirmVehicle] StackTrace: {ex.StackTrace}");
                if (ex.InnerException != null)
                {
                    Console.WriteLine($"[ConfirmVehicle] InnerException: {ex.InnerException.Message}");
                }
                return BadRequest($"Lỗi khi confirm vehicle: {ex.Message}");
            }
        }

        /// <summary>
        /// ADMIN / EMPLOYEE: tạo PO cho request nếu không có xe trong kho
        /// (Tạo PO tối thiểu + tự sinh 1 PurchaseOrderItem theo Model khách chọn)
        /// </summary>
        [HttpPost("{id:long}/create-po")]
        [Authorize(Roles = ROLE_ADMIN + "," + ROLE_EMPLOYEE)]
        public async Task<IActionResult> CreatePurchaseOrderForRequest(long id)
        {
            var req = await _db.VehicleRequests
                .Include(r => r.Model)
                .FirstOrDefaultAsync(r => r.RequestId == id);

            if (req == null)
                return NotFound("Request không tồn tại.");

            if (req.PoId != null)
                return BadRequest("Request này đã có PO.");

            // => Supplier default: ADMIN sẽ sửa lại sau khi vào màn hình edit PO
            const int UnknownSupplierId = 2;

            var po = new PurchaseOrder
            {
                PoNo = $"PO-{DateTime.UtcNow:yyyyMMddHHmmss}",
                SupplierId = UnknownSupplierId,
                Status = "PENDING", // Set PENDING để có thể gửi email cho supplier xác nhận
                OrderDate = DateOnly.FromDateTime(DateTime.UtcNow),
                TotalAmount = 0,
                CreatedAt = DateTime.UtcNow,

                // Gắn request vào PO
                CustomerId = req.CustomerId,
                RequestId = req.RequestId
            };

            _db.PurchaseOrders.Add(po);
            await _db.SaveChangesAsync();

            // ============================
            // Tự động tạo 1 PO Item theo model khách chọn
            // ============================
            var item = new PurchaseOrderItem
            {
                PoId = po.PoId,
                ModelId = req.ModelId,
                Qty = 1,
                UnitPrice = 0, // admin chỉnh lại sau
                LineTotal = 0
            };

            _db.PurchaseOrderItems.Add(item);
            await _db.SaveChangesAsync();

            // Cập nhật lại request
            req.PoId = po.PoId;
            req.Status = "ON_ORDER";
            await _db.SaveChangesAsync();

            return Ok(new { poId = po.PoId, poNo = po.PoNo });
        }

        /// <summary>
        /// ADMIN / EMPLOYEE: Gửi email cho supplier để xác nhận PO được tạo từ VehicleRequest
        /// </summary>
        [HttpPost("{id:long}/send-po-to-supplier")]
        [Authorize(Roles = ROLE_ADMIN + "," + ROLE_EMPLOYEE)]
        public async Task<IActionResult> SendPOToSupplier(
            long id,
            [FromServices] MailService mailer,
            [FromServices] PoTokenService tokenService,
            [FromServices] IConfiguration config,
            [FromServices] IHttpContextAccessor httpContextAccessor)
        {
            var req = await _db.VehicleRequests
                .Include(r => r.PurchaseOrder)
                    .ThenInclude(po => po.Supplier)
                .Include(r => r.PurchaseOrder)
                    .ThenInclude(po => po.PurchaseOrderItems)
                .FirstOrDefaultAsync(r => r.RequestId == id);

            if (req == null)
                return NotFound("Request không tồn tại.");

            if (req.PoId == null)
                return BadRequest("Request này chưa có PO. Vui lòng tạo PO trước.");

            var po = req.PurchaseOrder;
            if (po == null)
            {
                po = await _db.PurchaseOrders
                    .Include(p => p.Supplier)
                    .Include(p => p.PurchaseOrderItems)
                    .FirstOrDefaultAsync(p => p.PoId == req.PoId);
            }

            if (po == null)
                return NotFound("PO không tồn tại.");

            if (po.Status == "RECEIVING" || po.Status == "CLOSED")
                return Conflict($"PO {po.PoNo} đã được xác nhận hoặc đã đóng.");

            if (po.Status != "PENDING")
                return Conflict($"PO {po.PoNo} chỉ có thể gửi khi status là PENDING. Trạng thái hiện tại: {po.Status}");

            // Gửi email cho nhà cung cấp
            var supplier = po.Supplier;
            if (string.IsNullOrEmpty(supplier?.Email))
                return BadRequest($"Supplier {supplier?.Name ?? "N/A"} không có email.");

            // Tạo token cho link xác nhận
            var token = tokenService.Generate(po.PoId);

            // Lấy base URL từ config hoặc từ request
            var baseUrl = config["App:BaseUrl"];
            if (string.IsNullOrEmpty(baseUrl) && httpContextAccessor.HttpContext != null)
            {
                var request = httpContextAccessor.HttpContext.Request;
                baseUrl = $"{request.Scheme}://{request.Host}";
            }
            if (string.IsNullOrEmpty(baseUrl))
            {
                baseUrl = "http://localhost:5015"; // Fallback
            }

            var confirmUrl = $"{baseUrl}/api/purchaseorders/confirm?token={Uri.EscapeDataString(token)}";

            var body = $@"
            <div style=""font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;"">
                <h2 style=""color: #2563eb;"">Đơn đặt hàng từ ShowroomCar</h2>
                <p>Kính gửi <b>{supplier.Name}</b>,</p>
                <p>Đơn đặt hàng <b style=""color: #059669; font-size: 18px;"">{po.PoNo}</b> đã được gửi từ hệ thống ShowroomCar.</p>
                
                <div style=""background-color: #f3f4f6; padding: 15px; border-radius: 8px; margin: 20px 0;"">
                    <h3 style=""margin-top: 0;"">Chi tiết đơn hàng:</h3>
                    <ul style=""list-style-type: none; padding-left: 0;"">
                        {string.Join("", po.PurchaseOrderItems.Select(i => $@"
                        <li style=""padding: 8px 0; border-bottom: 1px solid #e5e7eb;"">
                            <strong>Model #{i.ModelId}</strong> - 
                            Số lượng: <strong>{i.Qty}</strong> - 
                            Đơn giá: <strong style=""color: #059669;"">{i.UnitPrice:C}</strong>
                        </li>"))}
                    </ul>
                    <p style=""margin-top: 15px; font-size: 18px; font-weight: bold;"">
                        Tổng tiền: <span style=""color: #dc2626;"">{po.TotalAmount:C}</span>
                    </p>
                </div>

                <div style=""text-align: center; margin: 30px 0;"">
                    <a href=""{confirmUrl}"" 
                       style=""display: inline-block; 
                              background-color: #2563eb; 
                              color: white; 
                              padding: 15px 30px; 
                              text-decoration: none; 
                              border-radius: 6px; 
                              font-weight: bold;
                              font-size: 16px;"">
                        ✅ Xác nhận đơn hàng
                    </a>
                </div>

                <p style=""color: #6b7280; font-size: 14px;"">
                    Hoặc copy link sau vào trình duyệt:<br/>
                    <a href=""{confirmUrl}"" style=""color: #2563eb; word-break: break-all;"">{confirmUrl}</a>
                </p>

                <p>Vui lòng xác nhận và tiến hành giao hàng theo lịch đã thỏa thuận.</p>
                
                <hr style=""border: none; border-top: 1px solid #e5e7eb; margin: 30px 0;""/>
                <p style=""color: #9ca3af; font-size: 12px; font-style: italic;"">
                    Đây là email tự động từ hệ thống ShowroomCar.<br/>
                    Link xác nhận có hiệu lực trong 24 giờ.
                </p>
            </div>";

            await mailer.SendPurchaseOrderAsync(
                supplier.Email,
                $"[ShowroomCar] Đơn đặt hàng {po.PoNo} - Vui lòng xác nhận",
                body
            );

            // Giữ nguyên status PENDING sau khi gửi email (sẽ chuyển sang RECEIVING khi supplier xác nhận)

            return Ok(new { message = "Email đã được gửi thành công cho supplier", poNo = po.PoNo, supplierEmail = supplier.Email });
        }

        /// <summary>
        /// ADMIN / EMPLOYEE: hủy request
        /// </summary>
        [HttpPut("{id:long}/cancel")]
        [Authorize(Policy = "RequireEmployee")]
        public async Task<IActionResult> Cancel(long id)
        {
            var req = await _db.VehicleRequests
                .Include(r => r.Vehicle)
                .Include(r => r.PurchaseOrder)
                    .ThenInclude(po => po.PurchaseOrderItems)
                .Include(r => r.PurchaseOrder)
                    .ThenInclude(po => po.GoodsReceipts)
                .FirstOrDefaultAsync(r => r.RequestId == id);
            
            if (req == null)
                return NotFound("Request không tồn tại.");

            // Nếu request có vehicle được assign, trả lại trạng thái xe về IN_STOCK
            if (req.VehicleId.HasValue)
            {
                var vehicle = req.Vehicle;
                
                // Nếu vehicle không được load qua navigation, load trực tiếp
                if (vehicle == null)
                {
                    vehicle = await _db.Vehicles
                        .FirstOrDefaultAsync(v => v.VehicleId == req.VehicleId.Value);
                }

                if (vehicle != null)
                {
                    // Chỉ trả lại IN_STOCK nếu vehicle đang ở trạng thái RESERVED hoặc có link với request này
                    if (vehicle.Status == "RESERVED" || 
                        vehicle.ReservedRequestId == req.RequestId)
                    {
                        vehicle.Status = "IN_STOCK";
                        vehicle.ReservedRequestId = null;
                        vehicle.ReservedForCustomerId = null;
                        vehicle.UpdatedAt = DateTime.UtcNow;
                        _db.Vehicles.Update(vehicle);
                    }
                }
            }

            // Nếu request có PO, xóa PO và các items liên quan (chỉ khi chưa có GR)
            bool poDeleted = false;
            if (req.PoId.HasValue)
            {
                // Load PO nếu chưa được load qua navigation
                var po = req.PurchaseOrder;
                if (po == null)
                {
                    po = await _db.PurchaseOrders
                        .Include(p => p.PurchaseOrderItems)
                        .Include(p => p.GoodsReceipts)
                        .FirstOrDefaultAsync(p => p.PoId == req.PoId.Value);
                }
                
                if (po != null)
                {
                    // Kiểm tra xem PO đã có GoodsReceipt chưa
                    var hasGoodsReceipt = po.GoodsReceipts != null && po.GoodsReceipts.Any();
                    
                    if (hasGoodsReceipt)
                    {
                        // Nếu đã có GR, chỉ set PoId về null, không xóa PO
                        req.PoId = null;
                    }
                    else
                    {
                        // Nếu chưa có GR, xóa PO và các items
                        // Xóa PurchaseOrderItems trước (do foreign key constraint)
                        if (po.PurchaseOrderItems != null && po.PurchaseOrderItems.Any())
                        {
                            _db.PurchaseOrderItems.RemoveRange(po.PurchaseOrderItems);
                        }
                        
                        // Xóa PO
                        _db.PurchaseOrders.Remove(po);
                        
                        // Set PoId về null trong request
                        req.PoId = null;
                        poDeleted = true;
                    }
                }
            }

            req.Status = "CANCELED";
            await _db.SaveChangesAsync();

            var message = "Request cancelled successfully. Vehicle status has been reset to IN_STOCK if applicable.";
            if (poDeleted)
            {
                message += " Purchase Order has been deleted.";
            }

            return Ok(new { message });
        }
    }
}