"use client";

import { useEffect, useState } from "react";
import { invoicesApi } from "@/lib/api";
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
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
  PaginationEllipsis,
} from "@/components/ui/pagination";
import { Eye, Download, FileText, Search, X } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { useRef } from "react";

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Search state
  const [phoneSearch, setPhoneSearch] = useState("");
  const searchTimeoutRef = useRef(null);
  
  // Pagination state
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [hasPreviousPage, setHasPreviousPage] = useState(false);

  // Reset to page 1 when search changes
  useEffect(() => {
    setPage(1);
  }, [phoneSearch]);

  const fetchInvoices = async () => {
    try {
      setLoading(true);
      const response = await invoicesApi.getAll(page, pageSize, phoneSearch || null);
      
      // Handle both old format (array) and new format (object with data and pagination)
      if (Array.isArray(response)) {
        setInvoices(response);
        setTotalCount(response.length);
        setTotalPages(1);
        setHasNextPage(false);
        setHasPreviousPage(false);
      } else if (response?.data && response?.pagination) {
        setInvoices(response.data);
        setTotalCount(response.pagination.totalCount || 0);
        setTotalPages(response.pagination.totalPages || 0);
        setHasNextPage(response.pagination.hasNextPage || false);
        setHasPreviousPage(response.pagination.hasPreviousPage || false);
      } else {
        setInvoices([]);
        setTotalCount(0);
        setTotalPages(0);
        setHasNextPage(false);
        setHasPreviousPage(false);
      }
    } catch (error) {
      console.error("Failed to fetch invoices:", error);
      toast.error("Error", {
        description: error.message || "Failed to fetch invoices",
      });
      setInvoices([]);
      setTotalCount(0);
      setTotalPages(0);
      setHasNextPage(false);
      setHasPreviousPage(false);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Debounce search: Clear previous timeout
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
    
    // Set new timeout to fetch after user stops typing
    searchTimeoutRef.current = setTimeout(() => {
      fetchInvoices();
    }, phoneSearch ? 500 : 0); // If search is empty, fetch immediately
    
    // Cleanup timeout on unmount
    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [page, pageSize, phoneSearch]);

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

  const getStatusBadge = (status) => {
    const statusMap = {
      ISSUED: { variant: "default", label: "Issued", className: "bg-green-600 text-white" },
      PAID: { variant: "default", label: "Paid", className: "bg-blue-600 text-white" },
      CANCELLED: { variant: "destructive", label: "Cancelled" },
    };
    const config = statusMap[status] || { variant: "outline", label: status };
    return (
      <Badge variant={config.variant} className={config.className}>
        {config.label}
      </Badge>
    );
  };

  const handleDownloadPdf = async (invoiceId, invoiceNo) => {
    try {
      const blobUrl = await invoicesApi.getPdf(invoiceId);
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
          <h1 className="text-3xl font-bold text-gray-900">Invoices</h1>
          <p className="text-gray-600 mt-2">View and manage all invoices</p>
        </div>
        <Link href="/admin/billing/create">
          <Button>
            <FileText className="h-4 w-4 mr-2" />
            Create Invoice
          </Button>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Invoices List</CardTitle>
            <div className="flex items-center gap-4">
              <div className="relative w-64">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                <Input
                  placeholder="Search by customer phone..."
                  value={phoneSearch}
                  onChange={(e) => setPhoneSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      // Clear timeout and fetch immediately on Enter
                      if (searchTimeoutRef.current) {
                        clearTimeout(searchTimeoutRef.current);
                      }
                      fetchInvoices();
                    }
                  }}
                  className="pl-10 pr-10"
                />
                {phoneSearch && (
                  <button
                    onClick={() => setPhoneSearch("")}
                    className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Invoice No</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Invoice Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Grand Total</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoices.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-gray-500">
                      No invoices found
                    </TableCell>
                  </TableRow>
                ) : (
                  invoices.map((invoice) => {
                    const invoiceId = getField(invoice, "InvoiceId", "invoiceId");
                    const invoiceNo = getField(invoice, "InvoiceNo", "invoiceNo") || "N/A";
                    const customerName = getField(invoice, "CustomerName", "customerName") || 
                                       (invoice.Customer?.FullName || invoice.customer?.fullName) || "N/A";
                    const invoiceDate = getField(invoice, "InvoiceDate", "invoiceDate");
                    const status = getField(invoice, "Status", "status") || "N/A";
                    const grandTotal = getField(invoice, "GrandTotal", "grandTotal") || 0;
                    const items = invoice.Items || invoice.items || invoice.InvoiceItems || invoice.invoiceItems || [];

                    return (
                      <TableRow key={invoiceId}>
                        <TableCell className="font-medium">{invoiceNo}</TableCell>
                        <TableCell>
                          <div className="font-medium">{customerName}</div>
                          {customerName === "N/A" && (
                            <div className="text-xs text-gray-500 mt-1">Customer ID: {getField(invoice, "CustomerId", "customerId")}</div>
                          )}
                        </TableCell>
                        <TableCell>{formatDate(invoiceDate)}</TableCell>
                        <TableCell>
                          {getStatusBadge(status)}
                        </TableCell>
                        <TableCell>
                          {typeof grandTotal === "number" && !isNaN(grandTotal)
                            ? new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(grandTotal)
                            : "N/A"}
                        </TableCell>
                        <TableCell>
                          <div className="space-y-1">
                            <div className="font-medium">{Array.isArray(items) ? `${items.length} items` : "0 items"}</div>
                            {Array.isArray(items) && items.length > 0 && (
                              <div className="text-xs text-gray-600 space-y-0.5">
                                {items.slice(0, 3).map((item, idx) => {
                                  const vin = item.VehicleVin || item.vehicleVin || `Vehicle #${item.VehicleId || item.vehicleId}`;
                                  const price = item.UnitPrice || item.unitPrice || 0;
                                  return (
                                    <div key={idx} className="truncate" title={`${vin} - ${new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(price)}`}>
                                      • {vin}
                                    </div>
                                  );
                                })}
                                {items.length > 3 && (
                                  <div className="text-gray-500 italic">
                                    +{items.length - 3} more...
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-2">
                            <Link href={`/admin/billing/invoices/${invoiceId}`}>
                              <Button
                                variant="outline"
                                size="sm"
                                title="View invoice details"
                              >
                                <Eye className="h-4 w-4 mr-1" />
                                View
                              </Button>
                            </Link>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleDownloadPdf(invoiceId, invoiceNo)}
                              title="Download PDF"
                            >
                              <Download className="h-4 w-4" />
                            </Button>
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
              <div className="flex items-center gap-4">
                <div className="text-sm text-gray-600">
                  Hiển thị {(page - 1) * pageSize + 1} - {Math.min(page * pageSize, totalCount)} trong tổng số {totalCount} invoice
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-gray-600">Số lượng mỗi trang:</span>
                  <Select
                    value={pageSize.toString()}
                    onValueChange={(value) => {
                      setPageSize(parseInt(value));
                      setPage(1); // Reset to page 1 when changing page size
                    }}
                  >
                    <SelectTrigger className="w-24">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="10">10</SelectItem>
                      <SelectItem value="20">20</SelectItem>
                      <SelectItem value="50">50</SelectItem>
                      <SelectItem value="100">100</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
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

