"use client";

import { useEffect, useState } from "react";
import { salesOrdersApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Plus, CheckCircle, Trash2 } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

export default function SalesOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [orderToDelete, setOrderToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetchOrders();
  }, []);

  const fetchOrders = async () => {
    try {
      setLoading(true);
      const data = await salesOrdersApi.getAll();
      setOrders(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Failed to fetch sales orders:", error);
      toast.error("Error", {
        description: error.message || "Failed to fetch sales orders",
      });
      setOrders([]);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateValue) => {
    if (!dateValue) return "N/A";
    try {
      if (typeof dateValue === "string") {
        const date = new Date(dateValue);
        if (!isNaN(date.getTime())) {
          return date.toLocaleDateString("vi-VN");
        }
      }
      if (dateValue instanceof Date) {
        return dateValue.toLocaleDateString("vi-VN");
      }
      return "N/A";
    } catch (error) {
      return "N/A";
    }
  };

  const getField = (obj, pascalKey, camelKey) => {
    if (!obj) return null;
    return obj[pascalKey] ?? obj[camelKey] ?? null;
  };

  const getStatusColor = (status) => {
    const colors = {
      WAITING: "bg-yellow-100 text-yellow-800",
      COMPLETED: "bg-green-100 text-green-800",
    };
    return colors[status] || "bg-blue-100 text-blue-800";
  };

  const handleConfirm = async (id) => {
    if (!confirm("Are you sure you want to confirm this sales order? This will create an invoice.")) {
      return;
    }

    try {
      const result = await salesOrdersApi.confirm(id);
      toast.success("Success", {
        description: result.message || "Sales order confirmed and invoice created",
      });
      fetchOrders();
    } catch (error) {
      // Xử lý lỗi 409 Conflict với thông báo rõ ràng hơn
      let errorMessage = error.message || "Failed to confirm sales order";
      
      // Loại bỏ prefix "HTTP 409: Conflict" nếu có
      errorMessage = errorMessage.replace(/^HTTP\s+\d+:\s*Conflict\s*[-:]?\s*/i, '').trim();
      
      if (error.status === 409) {
        // HTTP 409 Conflict - có thể do:
        // 1. Order đã được confirm (status = COMPLETED)
        // 2. Order không ở trạng thái WAITING
        // 3. Invoice đã tồn tại cho Sales Order này
        
        // Kiểm tra và dịch các thông báo lỗi phổ biến
        if (errorMessage.toLowerCase().includes("already confirmed") || 
            errorMessage.includes("COMPLETED")) {
          errorMessage = "⚠️ Sales Order đã được xác nhận rồi. Vui lòng refresh trang để xem trạng thái mới nhất.";
        } else if (errorMessage.includes("WAITING status") || 
                   errorMessage.includes("must be in WAITING")) {
          // Giữ nguyên thông báo từ backend nhưng làm rõ hơn
          errorMessage = `❌ Không thể xác nhận: ${errorMessage}`;
        } else if (errorMessage.includes("Invoice already exists") || 
                   errorMessage.includes("Invoice:")) {
          errorMessage = `⚠️ Invoice đã được tạo cho Sales Order này rồi. ${errorMessage.includes("Invoice:") ? errorMessage.split("Invoice:")[1].trim() : "Vui lòng refresh trang để xem."}`;
        } else if (!errorMessage || errorMessage === "Conflict") {
          errorMessage = "⚠️ Xung đột: Không thể xác nhận Sales Order. Vui lòng kiểm tra trạng thái và thử lại.";
        }
        
        // Refresh lại danh sách để đồng bộ trạng thái
        fetchOrders();
      }
      
      toast.error("Lỗi xác nhận", {
        description: errorMessage,
        duration: 7000,
      });
    }
  };

  const handleDeleteClick = (order) => {
    setOrderToDelete(order);
    setShowDeleteDialog(true);
  };

  const handleDeleteConfirm = async () => {
    if (!orderToDelete) return;

    const soId = orderToDelete.SoId ?? orderToDelete.soId;
    const soNo = (orderToDelete.SoNo ?? orderToDelete.soNo) || "N/A";
    const status = orderToDelete.Status ?? orderToDelete.status;

    try {
      setDeleting(true);
      await salesOrdersApi.delete(soId);
      toast.success("Success", {
        description: `Sales order ${soNo} deleted successfully. Vehicle status has been reset.`,
      });
      setShowDeleteDialog(false);
      setOrderToDelete(null);
      fetchOrders();
    } catch (error) {
      console.error("Error deleting sales order:", error);
      toast.error("Error", {
        description: error.message || "Failed to delete sales order",
        duration: 5000,
      });
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="px-8 pt-8 pb-12">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="px-8 pt-8 pb-12">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Sales Orders</h1>
          <p className="text-gray-600 mt-2">Manage sales orders</p>
        </div>
        <Link href="/admin/sales/orders/create">
          <Button>
            <Plus className="h-4 w-4 mr-2" />
            Create Sales Order
          </Button>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Sales Orders List</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>SO No</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Order Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Grand Total</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-gray-500">
                      No sales orders found
                    </TableCell>
                  </TableRow>
                ) : (
                  orders.map((order) => {
                    const soId = getField(order, "SoId", "soId");
                    const soNo = getField(order, "SoNo", "soNo") || "N/A";
                    const customerName = getField(order, "CustomerName", "customerName") || "N/A";
                    const orderDate = getField(order, "OrderDate", "orderDate");
                    const status = getField(order, "Status", "status") || "N/A";
                    const grandTotal = getField(order, "GrandTotal", "grandTotal") || 0;
                    const items = getField(order, "Items", "items") || [];

                    return (
                      <TableRow key={soId}>
                        <TableCell className="font-medium">{soNo}</TableCell>
                        <TableCell>{customerName}</TableCell>
                        <TableCell>{formatDate(orderDate)}</TableCell>
                        <TableCell>
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(status)}`}>
                            {status}
                          </span>
                        </TableCell>
                        <TableCell>
                          {typeof grandTotal === "number" && !isNaN(grandTotal)
                            ? new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(grandTotal)
                            : "N/A"}
                        </TableCell>
                        <TableCell>{Array.isArray(items) ? `${items.length} items` : "0 items"}</TableCell>
                        <TableCell>
                          <div className="flex gap-2">
                            {/* Hiển thị button Confirm khi status = WAITING để chuyển sang COMPLETED */}
                            {soId && status === "WAITING" && (
                              <>
                                <Button
                                  variant="default"
                                  size="sm"
                                  onClick={() => handleConfirm(soId)}
                                  className="bg-green-600 hover:bg-green-700 text-white"
                                  title="Confirm this sales order to create invoice and mark as completed"
                                >
                                  <CheckCircle className="h-4 w-4 mr-1" />
                                  Confirm
                                </Button>
                                <Button
                                  variant="destructive"
                                  size="sm"
                                  onClick={() => handleDeleteClick(order)}
                                  title="Delete this sales order"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </>
                            )}
                            {/* Cho phép xóa COMPLETED nếu không có invoice (backend sẽ check) */}
                            {soId && status === "COMPLETED" && (
                              <Button
                                variant="destructive"
                                size="sm"
                                onClick={() => handleDeleteClick(order)}
                                title="Delete this sales order (if no invoice exists)"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Sales Order</AlertDialogTitle>
            <AlertDialogDescription>
              {orderToDelete && (
                <>
                  Are you sure you want to delete Sales Order{" "}
                  <strong>
                    {orderToDelete.SoNo ?? orderToDelete.soNo ?? "N/A"}
                  </strong>
                  ?
                  <br />
                  <br />
                  <span className="text-orange-600 font-medium">
                    ⚠️ This action will:
                  </span>
                  <ul className="list-disc list-inside mt-2 space-y-1 text-sm">
                    <li>Delete the sales order and all its items</li>
                    <li>
                      Reset vehicle status to IN_STOCK (or RESERVED if linked
                      to a request)
                    </li>
                    {orderToDelete.Status === "COMPLETED" ||
                    orderToDelete.status === "COMPLETED" ? (
                      <li className="text-red-600 font-medium">
                        Cannot delete if an invoice exists
                      </li>
                    ) : null}
                  </ul>
                  <br />
                  This action cannot be undone.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              disabled={deleting}
              className="bg-red-600 hover:bg-red-700"
            >
              {deleting ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
