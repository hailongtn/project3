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
    [Authorize(Policy = "RequireAdmin")]
    public class PurchaseOrdersController : ControllerBase
    {
        private readonly ShowroomDbContext _db;
        public PurchaseOrdersController(ShowroomDbContext db) => _db = db;

        private static string NewNo(string pfx) => $"{pfx}-{DateTime.UtcNow:yyyyMMddHHmmssfff}";

        [HttpGet]
        public async Task<ActionResult<object>> List(
            [FromQuery] string? status = null,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 10)
        {
            var query = _db.PurchaseOrders
                .AsNoTracking()
                .Include(p => p.Supplier)
                .Include(p => p.PurchaseOrderItems)
                    .ThenInclude(i => i.Model)
                        .ThenInclude(m => m.Brand)
                .AsQueryable();

            // Filter theo status nếu có
            if (!string.IsNullOrEmpty(status))
            {
                query = query.Where(p => p.Status == status);
            }

            // Tính tổng số bản ghi
            var totalCount = await query.CountAsync();

            // Phân trang
            var skip = (page - 1) * pageSize;
            var data = await query
                .OrderByDescending(p => p.PoId)
                .Skip(skip)
                .Take(pageSize)
                .ToListAsync();

            var dtos = data.Select(p => new PurchaseOrderDto
            {
                PoId = p.PoId,
                PoNo = p.PoNo,
                SupplierId = p.SupplierId,
                SupplierName = p.Supplier.Name,
                OrderDate = p.OrderDate,
                Status = p.Status,
                TotalAmount = p.TotalAmount,
                Items = p.PurchaseOrderItems.Select(i => new PurchaseOrderItemDto
                {
                    PoItemId = i.PoItemId,
                    PoId = p.PoId,
                    ModelId = i.ModelId,
                    Qty = i.Qty,
                    UnitPrice = i.UnitPrice,
                    LineTotal = i.LineTotal,
                    ModelName = i.Model?.Name,
                    ModelNo = i.Model?.ModelNo,
                    BrandName = i.Model?.Brand?.Name,
                    BodyType = i.Model?.BodyType,
                    Transmission = i.Model?.Transmission
                }).ToList()
            }).ToList();

            var totalPages = (int)Math.Ceiling(totalCount / (double)pageSize);

            return Ok(new
            {
                data = dtos,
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

        [HttpPost]
        public async Task<ActionResult<PurchaseOrderDto>> Create(PurchaseOrderCreateRequest req)
        {
            if (req.Items == null || req.Items.Count == 0)
                return BadRequest("PO must have at least one item.");

            var sup = await _db.Suppliers.FindAsync(req.SupplierId);
            if (sup == null) return NotFound("Supplier not found.");

            var modelIds = req.Items.Select(x => x.ModelId).Distinct().ToList();
            var existing = await _db.VehicleModels
                .Where(m => modelIds.Contains(m.ModelId))
                .Select(m => m.ModelId)
                .ToListAsync();

            if (existing.Count != modelIds.Count)
                return BadRequest("Some model IDs do not exist.");

            var po = new PurchaseOrder
            {
                PoNo = NewNo("PO"),
                SupplierId = req.SupplierId,
                Status = "PENDING",
                OrderDate = req.OrderDate,
                TotalAmount = 0,
                CreatedBy = null,
                CreatedAt = DateTime.UtcNow
            };
            await _db.PurchaseOrders.AddAsync(po);
            await _db.SaveChangesAsync();

            decimal total = 0;
            var items = new List<PurchaseOrderItem>();
            foreach (var x in req.Items)
            {
                var lt = x.UnitPrice * x.Qty;
                items.Add(new PurchaseOrderItem
                {
                    PoId = po.PoId,
                    ModelId = x.ModelId,
                    Qty = x.Qty,
                    UnitPrice = x.UnitPrice,
                    LineTotal = lt
                });
                total += lt;
            }

            await _db.PurchaseOrderItems.AddRangeAsync(items);
            po.TotalAmount = total;
            _db.PurchaseOrders.Update(po);
            await _db.SaveChangesAsync();

            return CreatedAtAction(nameof(Get), new { id = po.PoId }, new { poId = po.PoId, po.PoNo });
        }

        [HttpGet("{id:long}")]
        public async Task<ActionResult<PurchaseOrderDto>> Get(long id)
        {
            var p = await _db.PurchaseOrders
                .AsNoTracking()
                .Include(x => x.Supplier)
                .Include(x => x.PurchaseOrderItems)
                    .ThenInclude(i => i.Model)
                        .ThenInclude(m => m.Brand)
                .FirstOrDefaultAsync(x => x.PoId == id);

            if (p == null) return NotFound();

            return Ok(new PurchaseOrderDto
            {
                PoId = p.PoId,
                PoNo = p.PoNo,
                SupplierId = p.SupplierId,
                SupplierName = p.Supplier.Name,
                OrderDate = p.OrderDate,
                Status = p.Status,
                TotalAmount = p.TotalAmount,
                Items = p.PurchaseOrderItems.Select(i => new PurchaseOrderItemDto
                {
                    PoItemId = i.PoItemId,
                    PoId = i.PoId,
                    ModelId = i.ModelId,
                    Qty = i.Qty,
                    UnitPrice = i.UnitPrice,
                    LineTotal = i.LineTotal,
                    ModelName = i.Model.Name,
                    ModelNo = i.Model.ModelNo,
                    BrandName = i.Model.Brand.Name,
                    BodyType = i.Model.BodyType,
                    Transmission = i.Model.Transmission
                }).ToList()
            });
        }

        // ✅ NEW: Approve PO → auto create GR + ServiceOrders
        // [HttpPost("{id:long}/approve")]
        // public async Task<IActionResult> Approve(long id)
        // {
        //     var po = await _db.PurchaseOrders
        //         .Include(p => p.PurchaseOrderItems)
        //         .FirstOrDefaultAsync(p => p.PoId == id);

        //     if (po == null) return NotFound();
        //     if (po.Status == "APPROVED") return Conflict("Already approved.");

        //     await using var tx = await _db.Database.BeginTransactionAsync();
        //     try
        //     {
        //         po.Status = "APPROVED";
        //         _db.PurchaseOrders.Update(po);

        //         // 1️⃣ Tạo phiếu nhập (GR)
        //         var gr = new GoodsReceipt
        //         {
        //             GrNo = $"GR-{DateTime.UtcNow:yyyyMMddHHmmssfff}",
        //             PoId = po.PoId,
        //             WarehouseId = 1, // TODO: replace with config
        //             ReceiptDate = DateOnly.FromDateTime(DateTime.UtcNow),
        //             CreatedAt = DateTime.UtcNow
        //         };
        //         _db.GoodsReceipts.Add(gr);
        //         await _db.SaveChangesAsync();

        //         var createdVehicles = new List<Vehicle>();
        //         var now = DateTime.UtcNow;

        //         // 2️⃣ Sinh xe
        //         foreach (var item in po.PurchaseOrderItems)
        //         {
        //             for (int i = 0; i < item.Qty; i++)
        //             {
        //                 var suffix = Guid.NewGuid().ToString("N").Substring(0, 6).ToUpper();
        //                 var vin = $"VIN-{item.ModelId:D2}-{DateTime.UtcNow:HHmmss}-{suffix}";
        //                 var eng = $"ENG-{item.ModelId:D2}-{DateTime.UtcNow:HHmmss}-{suffix}";

        //                 var veh = new Vehicle
        //                 {
        //                     ModelId = item.ModelId,
        //                     Vin = vin,
        //                     EngineNo = eng,
        //                     Color = "White",
        //                     Year = DateTime.UtcNow.Year,
        //                     Status = "INSPECTION_PENDING",
        //                     AcquiredAt = now,
        //                     UpdatedAt = now
        //                 };
        //                 _db.Vehicles.Add(veh);
        //                 createdVehicles.Add(veh);
        //             }
        //         }

        //         await _db.SaveChangesAsync();

        //         // 3️⃣ Ghi chi tiết phiếu nhập (GR Items)
        //         var grItems = createdVehicles.Select(v => new GoodsReceiptItem
        //         {
        //             GrId = gr.GrId,
        //             VehicleId = v.VehicleId,
        //             LandedCost = po.PurchaseOrderItems
        //                 .FirstOrDefault(x => x.ModelId == v.ModelId)?.UnitPrice ?? 0
        //         });
        //         await _db.GoodsReceiptItems.AddRangeAsync(grItems);

        //         // 4️⃣ Tạo ServiceOrder theo model_id
        //         var modelGroups = createdVehicles.GroupBy(v => v.ModelId);
        //         foreach (var grp in modelGroups)
        //         {
        //             var svc = new ServiceOrder
        //             {
        //                 SvcNo = $"SVC-{DateTime.UtcNow:yyyyMMddHHmmssfff}-{grp.Key}",
        //                 PoId = po.PoId,
        //                 GrId = gr.GrId,
        //                 ModelId = grp.Key,
        //                 QuantityExpected = grp.Count(),
        //                 ScheduledDate = DateOnly.FromDateTime(DateTime.UtcNow),
        //                 Status = "PLANNED",
        //                 Notes = $"Kiểm định lô xe model_id={grp.Key} ({grp.Count()} xe)",
        //                 CreatedAt = now
        //             };
        //             _db.ServiceOrders.Add(svc);
        //         }

        //         await _db.SaveChangesAsync();
        //         await tx.CommitAsync();

        //         return Ok(new { message = "PO approved, GR + Service Orders created", gr.GrId });
        //     }
        //     catch (Exception ex)
        //     {
        //         await tx.RollbackAsync();
        //         return StatusCode(500, $"Transaction failed: {ex.Message}");
        //     }
        // }

        // ✅ Gửi PO cho nhà cung cấp (chỉ gửi email, không đổi trạng thái)
        [HttpPost("{id:long}/send")]
        public async Task<IActionResult> Send(long id, [FromServices] MailService mailer, [FromServices] PoTokenService tokenService, [FromServices] IConfiguration config, [FromServices] IHttpContextAccessor httpContextAccessor)
        {
            var po = await _db.PurchaseOrders
                .Include(p => p.Supplier)
                .Include(p => p.PurchaseOrderItems)
                .FirstOrDefaultAsync(p => p.PoId == id);

            if (po == null) return NotFound();
            if (po.Status == "RECEIVING" || po.Status == "CLOSED")
                return Conflict($"PO #{id} already sent or closed.");
            if (po.Status != "PENDING")
                return Conflict($"PO #{id} can only be sent when status is PENDING. Current status: {po.Status}");

            // Gửi email cho nhà cung cấp
            var supplier = po.Supplier;
            if (!string.IsNullOrEmpty(supplier.Email))
            {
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

                // Giữ nguyên status PENDING sau khi gửi email
            }

            return Ok(new { message = "PO sent successfully", po.PoNo, po.Status });
        }

        // ✅ GET: Hiển thị trang xác nhận (khi click link từ email)
        [HttpGet("confirm")]
        [AllowAnonymous]
        public async Task<IActionResult> ConfirmPage([FromQuery] string token, [FromServices] PoTokenService tokenService)
        {
            if (string.IsNullOrEmpty(token))
                return Content("<html><body style=\"font-family: Arial, sans-serif; text-align: center; padding: 50px;\"><h1 style=\"color: #dc2626;\">❌ Token is required.</h1></body></html>", "text/html");

            if (!tokenService.Validate(token, out long poId))
                return Content(@"
                    <html>
                    <body style=""font-family: Arial, sans-serif; text-align: center; padding: 50px;"">
                        <h1 style=""color: #dc2626;"">❌ Link không hợp lệ hoặc đã hết hạn</h1>
                        <p>Link xác nhận này không hợp lệ hoặc đã hết hạn (24 giờ).</p>
                        <p>Vui lòng liên hệ với ShowroomCar để được hỗ trợ.</p>
                    </body>
                    </html>", "text/html");

            var po = await _db.PurchaseOrders
                .Include(p => p.Supplier)
                .Include(p => p.PurchaseOrderItems)
                    .ThenInclude(i => i.Model)
                .FirstOrDefaultAsync(p => p.PoId == poId);

            if (po == null)
                return Content("<html><body style=\"font-family: Arial, sans-serif; text-align: center; padding: 50px;\"><h1>Purchase order not found.</h1></body></html>", "text/html");

            // Kiểm tra status - chỉ cho phép xác nhận nếu status là PENDING
            if (po.Status != "PENDING")
            {
                var statusText = po.Status == "RECEIVING" ? "đã được xác nhận" : 
                                po.Status == "CLOSED" ? "đã đóng" : "không thể xác nhận";
                return Content($@"
                    <html>
                    <body style=""font-family: Arial, sans-serif; text-align: center; padding: 50px;"">
                        <h1 style=""color: #f59e0b;"">⚠️ Đơn hàng {statusText}</h1>
                        <p>Đơn đặt hàng <strong>{po.PoNo}</strong> {statusText}.</p>
                        <p>Trạng thái hiện tại: <strong>{po.Status}</strong></p>
                    </body>
                    </html>", "text/html");
            }

            // Hiển thị trang xác nhận
            var html = $@"
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset=""utf-8"">
                    <meta name=""viewport"" content=""width=device-width, initial-scale=1"">
                    <title>Xác nhận đơn hàng - {po.PoNo}</title>
                    <style>
                        body {{ font-family: Arial, sans-serif; max-width: 600px; margin: 50px auto; padding: 20px; background-color: #f9fafb; }}
                        .container {{ background: white; padding: 30px; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }}
                        h1 {{ color: #2563eb; margin-top: 0; }}
                        .order-info {{ background-color: #f3f4f6; padding: 20px; border-radius: 8px; margin: 20px 0; }}
                        .btn-confirm {{ background-color: #2563eb; color: white; padding: 15px 30px; border: none; border-radius: 6px; font-size: 16px; font-weight: bold; cursor: pointer; }}
                        .btn-confirm:hover {{ background-color: #1d4ed8; }}
                        .btn-confirm:disabled {{ background-color: #9ca3af; cursor: not-allowed; }}
                        .success {{ color: #059669; font-size: 18px; font-weight: bold; }}
                        .error {{ color: #dc2626; }}
                    </style>
                </head>
                <body>
                    <div class=""container"">
                        <h1>✅ Xác nhận đơn hàng</h1>
                        <p>Kính gửi <strong>{po.Supplier.Name}</strong>,</p>
                        <p>Đơn đặt hàng <strong style=""color: #059669; font-size: 18px;"">{po.PoNo}</strong></p>
                        
                        <div class=""order-info"">
                            <h3>Chi tiết đơn hàng:</h3>
                            <ul style=""list-style-type: none; padding-left: 0;"">
                                {string.Join("", po.PurchaseOrderItems.Select(i => $@"
                                <li style=""padding: 8px 0; border-bottom: 1px solid #e5e7eb;"">
                                    <strong>{i.Model?.Name ?? $"Model #{i.ModelId}"}</strong> - 
                                    Số lượng: <strong>{i.Qty}</strong> - 
                                    Đơn giá: <strong style=""color: #059669;"">{i.UnitPrice:C}</strong>
                                </li>"))}
                            </ul>
                            <p style=""margin-top: 15px; font-size: 18px; font-weight: bold;"">
                                Tổng tiền: <span style=""color: #dc2626;"">{po.TotalAmount:C}</span>
                            </p>
                        </div>

                        <div style=""text-align: center; margin: 30px 0;"">
                            <button class=""btn-confirm"" onclick=""confirmOrder()"">
                                ✅ Xác nhận đơn hàng
                            </button>
                        </div>

                        <div id=""message""></div>
                    </div>

                    <script>
                        async function confirmOrder() {{
                            const btn = document.querySelector('.btn-confirm');
                            const msgDiv = document.getElementById('message');
                            const container = document.querySelector('.container');
                            
                            // Disable button và hiển thị loading
                            btn.disabled = true;
                            btn.textContent = '⏳ Đang xử lý...';
                            btn.style.opacity = '0.7';

                            try {{
                                const response = await fetch('/api/purchaseorders/confirm', {{
                                    method: 'POST',
                                    headers: {{ 'Content-Type': 'application/json' }},
                                    body: JSON.stringify({{ token: '{token}' }})
                                }});

                                const data = await response.json();

                                if (response.ok) {{
                                    // Cập nhật UI ngay lập tức - không cần reload
                                    btn.style.display = 'none';
                                    
                                    // Cập nhật header
                                    const h1 = document.querySelector('h1');
                                    h1.innerHTML = '✅ Đã xác nhận thành công';
                                    h1.style.color = '#059669';
                                    
                                    // Thêm badge status mới
                                    const poNoElement = document.querySelector('p strong[style*=""color: #059669""]');
                                    if (poNoElement) {{
                                        const poNo = '{po.PoNo}';
                                        poNoElement.parentElement.innerHTML = 
                                            'Đơn đặt hàng <strong style=""color: #059669; font-size: 18px;"">' + poNo + '</strong> ' +
                                            '<span style=""background-color: #059669; color: white; padding: 4px 12px; border-radius: 4px; font-size: 14px; margin-left: 10px;"">RECEIVING</span>';
                                    }}
                                    
                                    // Hiển thị thông báo thành công
                                    msgDiv.innerHTML = '<div style=""background-color: #d1fae5; border: 2px solid #059669; border-radius: 8px; padding: 20px; margin-top: 20px;"">' +
                                        '<p class=""success"" style=""margin: 0;"">✅ ' + data.message + '</p>' +
                                        '<p style=""margin: 10px 0 0 0; color: #047857; font-size: 14px;"">Trạng thái đã được cập nhật: <strong>RECEIVING</strong></p>' +
                                        '<p style=""margin: 10px 0 0 0; color: #6b7280; font-size: 13px;"">Bạn có thể đóng trang này. Đơn hàng đã sẵn sàng để tạo Goods Receipt.</p>' +
                                        '</div>';
                                    
                                    // Thêm animation
                                    container.style.transition = 'all 0.3s ease';
                                    container.style.border = '2px solid #059669';
                                }} else {{
                                    msgDiv.innerHTML = '<div style=""background-color: #fee2e2; border: 2px solid #dc2626; border-radius: 8px; padding: 15px; margin-top: 20px;"">' +
                                        '<p class=""error"" style=""margin: 0;"">❌ ' + (data.message || 'Có lỗi xảy ra') + '</p>' +
                                        '</div>';
                                    btn.disabled = false;
                                    btn.textContent = '✅ Xác nhận đơn hàng';
                                    btn.style.opacity = '1';
                                }}
                            }} catch (error) {{
                                msgDiv.innerHTML = '<div style=""background-color: #fee2e2; border: 2px solid #dc2626; border-radius: 8px; padding: 15px; margin-top: 20px;"">' +
                                    '<p class=""error"" style=""margin: 0;"">❌ Lỗi kết nối. Vui lòng thử lại.</p>' +
                                    '</div>';
                                btn.disabled = false;
                                btn.textContent = '✅ Xác nhận đơn hàng';
                                btn.style.opacity = '1';
                            }}
                        }}
                    </script>
                </body>
                </html>";

            return Content(html, "text/html");
        }

        // ✅ POST: Xác nhận PO (được gọi từ JavaScript)
        [HttpPost("confirm")]
        [AllowAnonymous]
        public async Task<IActionResult> ConfirmByToken([FromBody] ConfirmTokenRequest req, [FromServices] PoTokenService tokenService)
        {
            if (string.IsNullOrEmpty(req.Token))
                return BadRequest(new { message = "Token is required." });

            if (!tokenService.Validate(req.Token, out long poId))
                return BadRequest(new { message = "Invalid or expired token." });

            var po = await _db.PurchaseOrders
                .Include(p => p.Supplier)
                .Include(p => p.PurchaseOrderItems)
                    .ThenInclude(i => i.Model)
                .Include(p => p.VehicleRequest)
                .FirstOrDefaultAsync(p => p.PoId == poId);

            if (po == null) 
                return NotFound(new { message = "Purchase order not found." });

            // Chỉ cho phép xác nhận nếu status là PENDING
            if (po.Status != "PENDING")
                return Conflict(new { message = $"PO {po.PoNo} cannot be confirmed. Current status: {po.Status}" });

            await using var tx = await _db.Database.BeginTransactionAsync();
            try
            {
                // Cập nhật status thành RECEIVING (sau khi supplier xác nhận)
                po.Status = "RECEIVING";
                _db.PurchaseOrders.Update(po);
                await _db.SaveChangesAsync();

                // Nếu PO có RequestId (từ VehicleRequest), tự động tạo GR
                if (po.RequestId.HasValue && po.PurchaseOrderItems != null && po.PurchaseOrderItems.Any())
                {
                    var vehicleRequest = po.VehicleRequest;
                    if (vehicleRequest != null)
                    {
                        // Lấy warehouse đầu tiên (hoặc có thể lấy từ config)
                        var warehouse = await _db.Warehouses
                            .OrderBy(w => w.WarehouseId)
                            .FirstOrDefaultAsync();
                        
                        if (warehouse == null)
                        {
                            await tx.RollbackAsync();
                            return BadRequest(new { message = "No warehouse found. Please create a warehouse first." });
                        }

                        var now = DateTime.UtcNow;
                        
                        // Tạo Goods Receipt
                        var gr = new GoodsReceipt
                        {
                            GrNo = $"GR-{DateTime.UtcNow:yyyyMMddHHmmssfff}",
                            PoId = po.PoId,
                            ReceiptDate = DateOnly.FromDateTime(now),
                            WarehouseId = warehouse.WarehouseId,
                            CreatedAt = now
                        };
                        await _db.GoodsReceipts.AddAsync(gr);
                        await _db.SaveChangesAsync(); // Cần GrId

                        // Tạo vehicles và GR items từ PO items
                        var vehicles = new List<Vehicle>();
                        var grItems = new List<GoodsReceiptItem>();
                        var svcOrders = new List<ServiceOrder>();
                        var baseTime = DateTime.UtcNow;
                        var index = 0;

                        foreach (var poItem in po.PurchaseOrderItems)
                        {
                            for (int i = 0; i < poItem.Qty; i++)
                            {
                                // Generate temporary VIN và EngineNo (có thể cập nhật sau)
                                var tempSuffix = Guid.NewGuid().ToString("N").Substring(0, 8).ToUpper();
                                var tempVin = $"TEMP-{poItem.ModelId}-{DateTime.UtcNow:yyyyMMdd}-{tempSuffix}";
                                var tempEngineNo = $"ENG-{poItem.ModelId}-{DateTime.UtcNow:yyyyMMdd}-{tempSuffix}";

                                // Lấy color từ VehicleRequest nếu có
                                var vehicleColor = vehicleRequest.PreferredColor;

                                var vehicle = new Vehicle
                                {
                                    ModelId = poItem.ModelId,
                                    Vin = tempVin,
                                    EngineNo = tempEngineNo,
                                    Color = vehicleColor,
                                    Year = DateTime.UtcNow.Year, // Có thể lấy từ model hoặc request
                                    Status = "RESERVED", // Vì có RequestId
                                    CurrentWarehouseId = warehouse.WarehouseId,
                                    AcquiredAt = now,
                                    UpdatedAt = now,
                                    ReservedRequestId = po.RequestId,
                                    ReservedForCustomerId = po.CustomerId
                                };
                                vehicles.Add(vehicle);
                            }
                        }

                        await _db.Vehicles.AddRangeAsync(vehicles);
                        await _db.SaveChangesAsync(); // Cần VehicleId

                        // Tạo GR Items và Service Orders
                        foreach (var veh in vehicles)
                        {
                            grItems.Add(new GoodsReceiptItem
                            {
                                GrId = gr.GrId,
                                VehicleId = veh.VehicleId,
                                LandedCost = 0
                            });

                            // Tạo Service Order
                            var uniqueSuffix = Guid.NewGuid().ToString("N").Substring(0, 6).ToUpper();
                            var timestamp = baseTime.ToString("yyyyMMddHHmmss");
                            var svcNo = $"SVC-{timestamp}-{index:D3}-{uniqueSuffix}";
                            
                            if (svcNo.Length > 50)
                            {
                                svcNo = svcNo.Substring(0, 50);
                            }

                            svcOrders.Add(new ServiceOrder
                            {
                                SvcNo = svcNo,
                                VehicleId = veh.VehicleId,
                                ModelId = veh.ModelId,
                                PoId = gr.PoId,
                                GrId = gr.GrId,
                                QuantityExpected = 1,
                                ScheduledDate = DateOnly.FromDateTime(DateTime.UtcNow),
                                Status = "PLANNED",
                                Notes = "Auto-created after PO confirmation",
                                CreatedAt = now
                            });
                            
                            index++;
                        }

                        await _db.GoodsReceiptItems.AddRangeAsync(grItems);
                        await _db.ServiceOrders.AddRangeAsync(svcOrders);
                        await _db.SaveChangesAsync();

                        // Cập nhật PO status thành CLOSED sau khi tạo GR
                        po.Status = "CLOSED";
                        _db.PurchaseOrders.Update(po);
                        await _db.SaveChangesAsync();

                        await tx.CommitAsync();

                        return Ok(new
                        {
                            message = "Purchase order confirmed successfully. Goods Receipt has been auto-created.",
                            poNo = po.PoNo,
                            supplierName = po.Supplier.Name,
                            status = po.Status,
                            grNo = gr.GrNo,
                            vehiclesCreated = vehicles.Count
                        });
                    }
                }

                await tx.CommitAsync();

                return Ok(new
                {
                    message = "Purchase order confirmed successfully. Status changed to RECEIVING.",
                    poNo = po.PoNo,
                    supplierName = po.Supplier.Name,
                    status = po.Status
                });
            }
            catch (Exception ex)
            {
                await tx.RollbackAsync();
                return StatusCode(500, new { message = $"Error confirming PO: {ex.Message}" });
            }
        }

        // DTO cho request
        public class ConfirmTokenRequest
        {
            public string Token { get; set; } = string.Empty;
        }



    }
}