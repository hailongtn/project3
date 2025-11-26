using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;
using ShowroomCar.Infrastructure.Persistence.Entities;
using QuestPDFDocument = QuestPDF.Fluent.Document;

namespace ShowroomCar.Api.Services
{
    public static class InvoicePdfGenerator
    {
        public static byte[] Generate(Invoice invoice)
        {
            QuestPDF.Settings.License = LicenseType.Community;
            
            return QuestPDFDocument.Create(container =>
            {
                container.Page(page =>
                {
                    page.Size(PageSizes.A4);
                    page.Margin(2, Unit.Centimetre);
                    
                    page.Header().Element(header => ComposeHeader(header, invoice));
                    page.Content().Element(content => ComposeContent(content, invoice));
                    page.Footer().Element(footer => ComposeFooter(footer, invoice));
                });
            })
            .GeneratePdf();
        }
        
        private static void ComposeHeader(IContainer container, Invoice invoice)
        {
            container.Column(column =>
            {
                column.Item().Row(row =>
                {
                    row.RelativeColumn().Column(col =>
                    {
                        col.Item().Text("HOÁ ĐƠN BÁN HÀNG").FontSize(24).Bold().FontColor(Colors.Blue.Darken3);
                        col.Item().Text($"Số hóa đơn: {invoice.InvoiceNo}").FontSize(12);
                        col.Item().Text($"Ngày xuất: {invoice.InvoiceDate:dd/MM/yyyy}").FontSize(12);
                        if (invoice.SoId.HasValue)
                        {
                            col.Item().Text($"Số đơn hàng: {invoice.So?.SoNo ?? $"SO #{invoice.SoId}"}").FontSize(11).FontColor(Colors.Grey.Medium);
                        }
                    });
                    
                    row.RelativeColumn().AlignRight().Column(col =>
                    {
                        col.Item().Text("SHOWROOM CAR").FontSize(16).Bold();
                        col.Item().Text("Địa chỉ: [Địa chỉ công ty]").FontSize(10);
                        col.Item().Text("Điện thoại: [Số điện thoại]").FontSize(10);
                        col.Item().Text("Email: [Email công ty]").FontSize(10);
                    });
                });
                
                column.Item().PaddingTop(10).LineHorizontal(1).LineColor(Colors.Grey.Medium);
            });
        }
        
        private static void ComposeContent(IContainer container, Invoice invoice)
        {
            container.Column(column =>
            {
                // Customer Information
                column.Item().PaddingTop(10).Column(customerCol =>
                {
                    customerCol.Item().Text("THÔNG TIN KHÁCH HÀNG").FontSize(14).Bold().FontColor(Colors.Blue.Darken2);
                    customerCol.Item().PaddingTop(5).Row(row =>
                    {
                        row.RelativeColumn(2).Text("Tên khách hàng:").FontSize(11);
                        row.RelativeColumn(3).Text(invoice.Customer.FullName ?? "N/A").FontSize(11).Bold();
                    });
                    if (!string.IsNullOrWhiteSpace(invoice.Customer.Phone))
                    {
                        customerCol.Item().Row(row =>
                        {
                            row.RelativeColumn(2).Text("Số điện thoại:").FontSize(11);
                            row.RelativeColumn(3).Text(invoice.Customer.Phone).FontSize(11);
                        });
                    }
                    if (!string.IsNullOrWhiteSpace(invoice.Customer.Email))
                    {
                        customerCol.Item().Row(row =>
                        {
                            row.RelativeColumn(2).Text("Email:").FontSize(11);
                            row.RelativeColumn(3).Text(invoice.Customer.Email).FontSize(11);
                        });
                    }
                    if (!string.IsNullOrWhiteSpace(invoice.Customer.Address))
                    {
                        customerCol.Item().Row(row =>
                        {
                            row.RelativeColumn(2).Text("Địa chỉ:").FontSize(11);
                            row.RelativeColumn(3).Text(invoice.Customer.Address).FontSize(11);
                        });
                    }
                });
                
                column.Item().PaddingTop(15);
                
                // Items Table
                column.Item().Text("CHI TIẾT HÀNG HÓA").FontSize(14).Bold().FontColor(Colors.Blue.Darken2);
                column.Item().PaddingTop(5).Table(table =>
                {
                    table.ColumnsDefinition(columns =>
                    {
                        columns.RelativeColumn(2); // STT
                        columns.RelativeColumn(3); // VIN
                        columns.RelativeColumn(3); // Model/Brand
                        columns.RelativeColumn(2); // Đơn giá
                        columns.RelativeColumn(2); // Giảm giá
                        columns.RelativeColumn(2); // Thuế
                        columns.RelativeColumn(2); // Thành tiền
                    });
                    
                    // Header
                    table.Header(header =>
                    {
                        header.Cell().Element(CellStyle).Text("STT").FontSize(10).Bold();
                        header.Cell().Element(CellStyle).Text("VIN").FontSize(10).Bold();
                        header.Cell().Element(CellStyle).Text("Model/Brand").FontSize(10).Bold();
                        header.Cell().Element(CellStyle).AlignRight().Text("Đơn giá").FontSize(10).Bold();
                        header.Cell().Element(CellStyle).AlignRight().Text("Giảm giá").FontSize(10).Bold();
                        header.Cell().Element(CellStyle).AlignRight().Text("Thuế").FontSize(10).Bold();
                        header.Cell().Element(CellStyle).AlignRight().Text("Thành tiền").FontSize(10).Bold();
                    });
                    
                    // Items
                    int index = 1;
                    foreach (var item in invoice.InvoiceItems)
                    {
                        var vehicle = item.Vehicle;
                        var modelName = vehicle?.Model?.Name ?? "N/A";
                        var brandName = vehicle?.Model?.Brand?.Name ?? "";
                        var vehicleInfo = string.IsNullOrWhiteSpace(brandName) ? modelName : $"{brandName} {modelName}";
                        var vin = vehicle?.Vin ?? "N/A";
                        
                        table.Cell().Element(CellStyle).Text(index.ToString()).FontSize(10);
                        table.Cell().Element(CellStyle).Text(vin).FontSize(10);
                        table.Cell().Element(CellStyle).Text(vehicleInfo).FontSize(10);
                        table.Cell().Element(CellStyle).AlignRight().Text(FormatCurrency(item.UnitPrice)).FontSize(10);
                        table.Cell().Element(CellStyle).AlignRight().Text(FormatCurrency(item.Discount ?? 0)).FontSize(10);
                        table.Cell().Element(CellStyle).AlignRight().Text(FormatCurrency(item.Tax ?? 0)).FontSize(10);
                        table.Cell().Element(CellStyle).AlignRight().Text(FormatCurrency(item.LineTotal ?? (item.UnitPrice - (item.Discount ?? 0) + (item.Tax ?? 0)))).FontSize(10).Bold();
                        index++;
                    }
                });
                
                column.Item().PaddingTop(15);
                
                // Totals
                column.Item().AlignRight().Column(totalsCol =>
                {
                    totalsCol.Item().Row(row =>
                    {
                        row.RelativeColumn(2).Text("Tổng tiền hàng:").FontSize(11);
                        row.RelativeColumn(1).AlignRight().Text(FormatCurrency(invoice.Subtotal)).FontSize(11);
                    });
                    totalsCol.Item().Row(row =>
                    {
                        row.RelativeColumn(2).Text("Giảm giá:").FontSize(11);
                        row.RelativeColumn(1).AlignRight().Text(FormatCurrency(invoice.Discount)).FontSize(11);
                    });
                    totalsCol.Item().Row(row =>
                    {
                        row.RelativeColumn(2).Text("Thuế VAT:").FontSize(11);
                        row.RelativeColumn(1).AlignRight().Text(FormatCurrency(invoice.Tax)).FontSize(11);
                    });
                    totalsCol.Item().PaddingTop(5).LineHorizontal(1).LineColor(Colors.Grey.Medium);
                    totalsCol.Item().PaddingTop(5).Row(row =>
                    {
                        row.RelativeColumn(2).Text("TỔNG CỘNG:").FontSize(14).Bold().FontColor(Colors.Blue.Darken3);
                        row.RelativeColumn(1).AlignRight().Text(FormatCurrency(invoice.GrandTotal)).FontSize(14).Bold().FontColor(Colors.Blue.Darken3);
                    });
                });
                
                column.Item().PaddingTop(20);
                
                // Notes
                column.Item().Column(notesCol =>
                {
                    notesCol.Item().Text("GHI CHÚ:").FontSize(11).Bold();
                    notesCol.Item().PaddingTop(5).Text("• Hóa đơn này được tạo tự động từ hệ thống.").FontSize(10).FontColor(Colors.Grey.Medium);
                    notesCol.Item().Text("• Vui lòng kiểm tra kỹ thông tin trước khi thanh toán.").FontSize(10).FontColor(Colors.Grey.Medium);
                    if (invoice.Status != null)
                    {
                        notesCol.Item().Text($"• Trạng thái: {invoice.Status}").FontSize(10).FontColor(Colors.Grey.Medium);
                    }
                });
            });
        }
        
        private static void ComposeFooter(IContainer container, Invoice invoice)
        {
            container.AlignCenter().Column(column =>
            {
                column.Item().Text($"Invoice #{invoice.InvoiceId}").FontSize(9).FontColor(Colors.Grey.Medium);
                column.Item().Text($"Generated on {DateTime.UtcNow:dd/MM/yyyy HH:mm:ss} UTC").FontSize(8).FontColor(Colors.Grey.Lighten1);
            });
        }
        
        private static IContainer CellStyle(IContainer container)
        {
            return container
                .BorderBottom(0.5f)
                .BorderColor(Colors.Grey.Lighten2)
                .PaddingVertical(5)
                .PaddingHorizontal(5);
        }
        
        private static string FormatCurrency(decimal amount)
        {
            return $"{amount:N0} VND";
        }
    }
}

