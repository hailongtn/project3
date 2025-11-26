"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { purchaseOrdersApi } from "@/lib/api";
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
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
  PaginationEllipsis,
} from "@/components/ui/pagination";
import { Plus, Send } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

export default function PurchaseOrdersPage() {
  const pathname = usePathname();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  useEffect(() => {
    fetchOrders();
  }, [pathname, page, pageSize]); // Refetch when route, page, or pageSize changes

  const fetchOrders = async () => {
    try {
      setLoading(true);
      const response = await purchaseOrdersApi.getAll(null, page, pageSize);
      console.log("[PO LIST] Received data:", response);
      
      // Handle both old format (array) and new format (object with data and pagination)
      if (Array.isArray(response)) {
        setOrders(response);
        setTotalPages(1);
        setTotalCount(response.length);
      } else if (response && response.data && response.pagination) {
        setOrders(response.data);
        setTotalPages(response.pagination.totalPages || 1);
        setTotalCount(response.pagination.totalCount || 0);
      } else {
        console.warn("[PO LIST] Data format not recognized:", response);
        setOrders([]);
        setTotalPages(1);
        setTotalCount(0);
      }
    } catch (error) {
      console.error("[PO LIST] Failed to fetch purchase orders:", error);
      toast.error("Error", {
        description: error.message || "Failed to fetch purchase orders",
      });
      setOrders([]);
      setTotalPages(1);
      setTotalCount(0);
    } finally {
      setLoading(false);
    }
  };

  const handleSend = async (id) => {
    try {
      const result = await purchaseOrdersApi.send(id);
      toast.success("Success", {
        description: result.message || "Purchase order sent successfully",
      });
      fetchOrders();
    } catch (error) {
      toast.error("Error", {
        description: error.message || "Failed to send purchase order",
      });
    }
  };

  const formatDate = (dateValue) => {
    if (!dateValue) return "N/A";
    
    try {
      // Handle DateOnly string format (YYYY-MM-DD)
      if (typeof dateValue === "string") {
        const date = new Date(dateValue);
        if (!isNaN(date.getTime())) {
          return date.toLocaleDateString("vi-VN");
        }
      }
      
      // Handle Date object
      if (dateValue instanceof Date) {
        return dateValue.toLocaleDateString("vi-VN");
      }
      
      return "N/A";
    } catch (error) {
      console.error("[PO LIST] Error formatting date:", error, dateValue);
      return "N/A";
    }
  };

  const getField = (obj, pascalKey, camelKey) => {
    if (!obj) return null;
    return obj[pascalKey] ?? obj[camelKey] ?? null;
  };

  const getStatusColor = (status) => {
    const colors = {
      PENDING: "bg-yellow-100 text-yellow-800",
      SENT: "bg-orange-100 text-orange-800",
      RECEIVING: "bg-blue-100 text-blue-800",
      CLOSED: "bg-green-100 text-green-800",
      APPROVED: "bg-purple-100 text-purple-800",
      COMPLETED: "bg-emerald-100 text-emerald-800",
    };
    return colors[status] || "bg-gray-100 text-gray-800";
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
          <h1 className="text-3xl font-bold text-gray-900">Purchase Orders</h1>
          <p className="text-gray-600 mt-2">Manage purchase orders and suppliers</p>
        </div>
        <Link href="/admin/purchase/orders/create">
          <Button>
            <Plus className="h-4 w-4 mr-2" />
            Create Purchase Order
          </Button>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Purchase Orders</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>PO No</TableHead>
                  <TableHead>Supplier</TableHead>
                  <TableHead>Order Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Total Amount</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-gray-500">
                      No purchase orders found
                    </TableCell>
                  </TableRow>
                ) : (
                  orders.map((po) => {
                    const poId = getField(po, "PoId", "poId");
                    const poNo = getField(po, "PoNo", "poNo") || "N/A";
                    const supplierName = getField(po, "SupplierName", "supplierName") || "N/A";
                    const orderDate = getField(po, "OrderDate", "orderDate");
                    const status = getField(po, "Status", "status") || "N/A";
                    const totalAmount = getField(po, "TotalAmount", "totalAmount") || 0;
                    const items = getField(po, "Items", "items") || [];

                    return (
                      <TableRow key={poId || Math.random()}>
                        <TableCell className="font-medium">{poNo}</TableCell>
                        <TableCell>{supplierName}</TableCell>
                        <TableCell>{formatDate(orderDate)}</TableCell>
                        <TableCell>
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(status)}`}>
                            {status}
                          </span>
                        </TableCell>
                        <TableCell>
                          {typeof totalAmount === "number" && !isNaN(totalAmount)
                            ? new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(totalAmount)
                            : "N/A"}
                        </TableCell>
                        <TableCell>
                          {Array.isArray(items) ? `${items.length} items` : "0 items"}
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-2">
                            {poId && (
                              <Link href={`/admin/purchase/orders/${poId}`}>
                                <Button variant="outline" size="sm">View</Button>
                              </Link>
                            )}
                            {status === "PENDING" && poId && (
                              <Button variant="outline" size="sm" onClick={() => handleSend(poId)}>
                                <Send className="h-4 w-4 mr-1" /> Send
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

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="mt-6 flex items-center justify-between">
              <div className="text-sm text-gray-600">
                Hiển thị {(page - 1) * pageSize + 1} - {Math.min(page * pageSize, totalCount)} trong tổng số {totalCount} đơn hàng
              </div>
              <Pagination>
                <PaginationContent>
                  <PaginationItem>
                    <PaginationPrevious
                      href="#"
                      onClick={(e) => {
                        e.preventDefault();
                        if (page > 1) setPage(page - 1);
                      }}
                      className={page <= 1 ? "pointer-events-none opacity-50" : "cursor-pointer"}
                    />
                  </PaginationItem>

                  {/* First page */}
                  {page > 2 && (
                    <>
                      <PaginationItem>
                        <PaginationLink
                          href="#"
                          onClick={(e) => {
                            e.preventDefault();
                            setPage(1);
                          }}
                          className="cursor-pointer"
                        >
                          1
                        </PaginationLink>
                      </PaginationItem>
                      {page > 3 && (
                        <PaginationItem>
                          <PaginationEllipsis />
                        </PaginationItem>
                      )}
                    </>
                  )}

                  {/* Previous page */}
                  {page > 1 && (
                    <PaginationItem>
                      <PaginationLink
                        href="#"
                        onClick={(e) => {
                          e.preventDefault();
                          setPage(page - 1);
                        }}
                        className="cursor-pointer"
                      >
                        {page - 1}
                      </PaginationLink>
                    </PaginationItem>
                  )}

                  {/* Current page */}
                  <PaginationItem>
                    <PaginationLink
                      href="#"
                      isActive
                      className="cursor-pointer"
                    >
                      {page}
                    </PaginationLink>
                  </PaginationItem>

                  {/* Next page */}
                  {page < totalPages && (
                    <PaginationItem>
                      <PaginationLink
                        href="#"
                        onClick={(e) => {
                          e.preventDefault();
                          setPage(page + 1);
                        }}
                        className="cursor-pointer"
                      >
                        {page + 1}
                      </PaginationLink>
                    </PaginationItem>
                  )}

                  {/* Last page */}
                  {page < totalPages - 1 && (
                    <>
                      {page < totalPages - 2 && (
                        <PaginationItem>
                          <PaginationEllipsis />
                        </PaginationItem>
                      )}
                      <PaginationItem>
                        <PaginationLink
                          href="#"
                          onClick={(e) => {
                            e.preventDefault();
                            setPage(totalPages);
                          }}
                          className="cursor-pointer"
                        >
                          {totalPages}
                        </PaginationLink>
                      </PaginationItem>
                    </>
                  )}

                  <PaginationItem>
                    <PaginationNext
                      href="#"
                      onClick={(e) => {
                        e.preventDefault();
                        if (page < totalPages) setPage(page + 1);
                      }}
                      className={page >= totalPages ? "pointer-events-none opacity-50" : "cursor-pointer"}
                    />
                  </PaginationItem>
                </PaginationContent>
              </Pagination>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
