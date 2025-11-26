"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { invoicesApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Download, Printer, ArrowLeft, FileText } from "lucide-react";
import Link from "next/link";

export default function InvoiceViewPage() {
  const params = useParams();
  const router = useRouter();
  const invoiceId = params?.id;
  const [invoice, setInvoice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  useEffect(() => {
    if (invoiceId) {
      fetchInvoice();
    }
  }, [invoiceId]);

  const fetchInvoice = async () => {
    try {
      setLoading(true);
      const data = await invoicesApi.getById(invoiceId);
      console.log("[Invoice View] Fetched invoice data:", data);
      console.log("[Invoice View] Items:", data?.Items || data?.items || data?.InvoiceItems || data?.invoiceItems);
      setInvoice(data);
    } catch (error) {
      console.error("Failed to fetch invoice:", error);
      toast.error("Error", {
        description: error.message || "Failed to load invoice",
      });
      router.push("/admin/billing/invoices");
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!invoiceId) return;
    
    try {
      setDownloadingPdf(true);
      const blobUrl = await invoicesApi.getPdf(invoiceId);
      
      const invoiceNo = invoice?.InvoiceNo || invoice?.invoiceNo || "Invoice";
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = `Invoice_${invoiceNo}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      setTimeout(() => {
        window.URL.revokeObjectURL(blobUrl);
      }, 100);
      
      toast.success("Success", {
        description: "PDF downloaded successfully",
      });
    } catch (error) {
      console.error("Error downloading PDF:", error);
      toast.error("Error", {
        description: error.message || "Failed to download PDF",
      });
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  if (loading) {
    return (
      <div className="px-8 pt-8 pb-12">
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Loading invoice...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!invoice) {
    return (
      <div className="px-8 pt-8 pb-12">
        <div className="text-center">
          <p className="text-gray-600">Invoice not found</p>
          <Link href="/admin/billing/invoices">
            <Button variant="outline" className="mt-4">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Invoices
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const invoiceNo = invoice.InvoiceNo || invoice.invoiceNo || "N/A";
  const invoiceDate = invoice.InvoiceDate || invoice.invoiceDate;
  const customer = invoice.Customer || invoice.customer || {};
  const items = invoice.Items || invoice.items || invoice.InvoiceItems || invoice.invoiceItems || [];
  const subtotal = invoice.Subtotal || invoice.subtotal || 0;
  const discount = invoice.Discount || invoice.discount || 0;
  const tax = invoice.Tax || invoice.tax || 0;
  const grandTotal = invoice.GrandTotal || invoice.grandTotal || 0;
  const status = invoice.Status || invoice.status || "N/A";
  const soNo = invoice.So?.SoNo || invoice.so?.soNo;

  return (
    <div className="px-8 pt-8 pb-12">
      {/* Header Actions */}
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/admin/billing/invoices">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Hóa Đơn Điện Tử</h1>
            <p className="text-gray-600 mt-1">Invoice #{invoiceNo}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={handleDownloadPdf}
            disabled={downloadingPdf}
          >
            <Download className="h-4 w-4 mr-2" />
            {downloadingPdf ? "Downloading..." : "Download PDF"}
          </Button>
          <Button variant="outline" onClick={handlePrint}>
            <Printer className="h-4 w-4 mr-2" />
            Print
          </Button>
        </div>
      </div>

      {/* Invoice Content - Print Friendly */}
      <div id="invoice-content" className="max-w-4xl mx-auto">
        <Card className="print:shadow-none print:border-none">
          <CardHeader className="print:pb-4">
            <div className="flex justify-between items-start">
              <div>
                <CardTitle className="text-2xl font-bold text-blue-700 mb-2">
                  HOÁ ĐƠN BÁN HÀNG
                </CardTitle>
                <div className="space-y-1 text-sm">
                  <p>
                    <span className="font-medium">Số hóa đơn:</span> {invoiceNo}
                  </p>
                  <p>
                    <span className="font-medium">Ngày xuất:</span>{" "}
                    {invoiceDate
                      ? new Date(invoiceDate).toLocaleDateString("vi-VN", {
                          year: "numeric",
                          month: "2-digit",
                          day: "2-digit",
                        })
                      : "N/A"}
                  </p>
                  {soNo && (
                    <p>
                      <span className="font-medium">Số đơn hàng:</span> {soNo}
                    </p>
                  )}
                </div>
              </div>
              <div className="text-right">
                <div className="text-lg font-bold mb-2">SHOWROOM CAR</div>
                <div className="text-sm text-gray-600 space-y-1">
                  <p>Địa chỉ: [Địa chỉ công ty]</p>
                  <p>Điện thoại: [Số điện thoại]</p>
                  <p>Email: [Email công ty]</p>
                </div>
              </div>
            </div>
            <div className="mt-4 pt-4 border-t">
              <Badge
                variant={
                  status === "ISSUED"
                    ? "default"
                    : status === "PAID"
                    ? "default"
                    : "outline"
                }
                className={
                  status === "ISSUED"
                    ? "bg-green-600 text-white"
                    : status === "PAID"
                    ? "bg-blue-600 text-white"
                    : ""
                }
              >
                {status}
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="space-y-6">
            {/* Customer Information */}
            <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
              <h3 className="text-lg font-semibold text-blue-900 mb-3">
                THÔNG TIN KHÁCH HÀNG
              </h3>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <span className="font-medium">Tên khách hàng:</span>{" "}
                  <span className="font-semibold">
                    {customer.FullName || customer.fullName || "N/A"}
                  </span>
                </div>
                {customer.Phone || customer.phone ? (
                  <div>
                    <span className="font-medium">Số điện thoại:</span>{" "}
                    {customer.Phone || customer.phone}
                  </div>
                ) : null}
                {customer.Email || customer.email ? (
                  <div>
                    <span className="font-medium">Email:</span>{" "}
                    {customer.Email || customer.email}
                  </div>
                ) : null}
                {customer.Address || customer.address ? (
                  <div className="col-span-2">
                    <span className="font-medium">Địa chỉ:</span>{" "}
                    {customer.Address || customer.address}
                  </div>
                ) : null}
              </div>
            </div>

            {/* Items Table */}
            <div>
              <h3 className="text-lg font-semibold text-blue-900 mb-3">
                CHI TIẾT HÀNG HÓA
              </h3>
              <div className="border rounded-lg overflow-hidden">
                <table className="w-full">
                  <thead className="bg-gray-100">
                    <tr>
                      <th className="px-4 py-3 text-left text-sm font-semibold border-b">
                        STT
                      </th>
                      <th className="px-4 py-3 text-left text-sm font-semibold border-b">
                        VIN
                      </th>
                      <th className="px-4 py-3 text-left text-sm font-semibold border-b">
                        Model/Brand
                      </th>
                      <th className="px-4 py-3 text-right text-sm font-semibold border-b">
                        Đơn giá
                      </th>
                      <th className="px-4 py-3 text-right text-sm font-semibold border-b">
                        Giảm giá
                      </th>
                      <th className="px-4 py-3 text-right text-sm font-semibold border-b">
                        Thuế
                      </th>
                      <th className="px-4 py-3 text-right text-sm font-semibold border-b">
                        Thành tiền
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                          No items found
                        </td>
                      </tr>
                    ) : (
                      items.map((item, index) => {
                        // Debug log để kiểm tra dữ liệu
                        console.log(`[Invoice Item ${index}]`, item);
                        console.log(`[Invoice Item ${index}] Vehicle:`, item.Vehicle || item.vehicle);
                        
                        // Lấy VIN từ VehicleVin (từ DTO) hoặc từ Vehicle object (nếu có)
                        const vin = item.VehicleVin || item.vehicleVin || 
                                   (item.Vehicle?.Vin || item.vehicle?.vin) || 
                                   `Vehicle #${item.VehicleId || item.vehicleId || "N/A"}`;
                        
                        // Lấy Model/Brand từ Vehicle object nếu có
                        const vehicle = item.Vehicle || item.vehicle || null;
                        
                        // Debug: Log toàn bộ structure
                        if (index === 0) {
                          console.log("[Invoice View] First item full structure:", JSON.stringify(item, null, 2));
                          console.log("[Invoice View] Vehicle object:", vehicle);
                        }
                        
                        // Lấy Model và Brand từ Vehicle
                        const model = vehicle?.Model || vehicle?.model || null;
                        const brand = model?.Brand || model?.brand || null;
                        const modelName = (model?.Name || model?.name || "").trim();
                        const brandName = (brand?.Name || brand?.name || "").trim();
                        
                        console.log(`[Invoice Item ${index}] Vehicle:`, vehicle ? "exists" : "null");
                        console.log(`[Invoice Item ${index}] Model:`, model);
                        console.log(`[Invoice Item ${index}] Brand:`, brand);
                        console.log(`[Invoice Item ${index}] ModelName: "${modelName}", BrandName: "${brandName}"`);
                        
                        // Format: Brand Model (ví dụ: BMW i7)
                        let vehicleInfo = "N/A";
                        if (brandName && modelName) {
                          vehicleInfo = `${brandName} ${modelName}`;
                        } else if (modelName) {
                          vehicleInfo = modelName;
                        } else if (brandName) {
                          vehicleInfo = brandName;
                        } else if (vin && vin !== "N/A" && !vin.startsWith("Vehicle #")) {
                          vehicleInfo = vin; // Fallback to VIN if no model/brand
                        }
                        
                        console.log(`[Invoice Item ${index}] Final vehicleInfo: "${vehicleInfo}"`);
                        
                        const unitPrice = item.UnitPrice || item.unitPrice || 0;
                        const itemDiscount = item.Discount || item.discount || 0;
                        const itemTax = item.Tax || item.tax || 0;
                        const lineTotal =
                          item.LineTotal ||
                          item.lineTotal ||
                          unitPrice - itemDiscount + itemTax;

                      return (
                        <tr
                          key={item.InvItemId || item.invItemId || index}
                          className="border-b hover:bg-gray-50"
                        >
                          <td className="px-4 py-3 text-sm">{index + 1}</td>
                          <td className="px-4 py-3 text-sm font-mono">
                            {vin}
                          </td>
                          <td className="px-4 py-3 text-sm">{vehicleInfo}</td>
                          <td className="px-4 py-3 text-sm text-right">
                            {new Intl.NumberFormat("vi-VN", {
                              style: "currency",
                              currency: "VND",
                            }).format(unitPrice)}
                          </td>
                          <td className="px-4 py-3 text-sm text-right">
                            {new Intl.NumberFormat("vi-VN", {
                              style: "currency",
                              currency: "VND",
                            }).format(itemDiscount)}
                          </td>
                          <td className="px-4 py-3 text-sm text-right">
                            {new Intl.NumberFormat("vi-VN", {
                              style: "currency",
                              currency: "VND",
                            }).format(itemTax)}
                          </td>
                          <td className="px-4 py-3 text-sm text-right font-semibold">
                            {new Intl.NumberFormat("vi-VN", {
                              style: "currency",
                              currency: "VND",
                            }).format(lineTotal)}
                          </td>
                        </tr>
                      );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Totals */}
            <div className="flex justify-end">
              <div className="w-full max-w-md space-y-2">
                <div className="flex justify-between text-sm">
                  <span>Tổng tiền hàng:</span>
                  <span>
                    {new Intl.NumberFormat("vi-VN", {
                      style: "currency",
                      currency: "VND",
                    }).format(subtotal)}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span>Giảm giá:</span>
                  <span>
                    {new Intl.NumberFormat("vi-VN", {
                      style: "currency",
                      currency: "VND",
                    }).format(discount)}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span>Thuế VAT:</span>
                  <span>
                    {new Intl.NumberFormat("vi-VN", {
                      style: "currency",
                      currency: "VND",
                    }).format(tax)}
                  </span>
                </div>
                <div className="pt-2 border-t-2 border-gray-300">
                  <div className="flex justify-between text-lg font-bold text-blue-700">
                    <span>TỔNG CỘNG:</span>
                    <span>
                      {new Intl.NumberFormat("vi-VN", {
                        style: "currency",
                        currency: "VND",
                      }).format(grandTotal)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Notes */}
            <div className="mt-6 p-4 bg-gray-50 rounded-lg border border-gray-200">
              <h4 className="font-semibold mb-2">GHI CHÚ:</h4>
              <ul className="text-sm text-gray-600 space-y-1">
                <li>• Hóa đơn này được tạo tự động từ hệ thống.</li>
                <li>• Vui lòng kiểm tra kỹ thông tin trước khi thanh toán.</li>
                <li>• Trạng thái: {status}</li>
              </ul>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Print Styles */}
      <style jsx global>{`
        @media print {
          body {
            background: white;
          }
          .no-print {
            display: none !important;
          }
          #invoice-content {
            max-width: 100%;
            margin: 0;
            padding: 0;
          }
          .print\\:shadow-none {
            box-shadow: none !important;
          }
          .print\\:border-none {
            border: none !important;
          }
        }
      `}</style>
    </div>
  );
}

