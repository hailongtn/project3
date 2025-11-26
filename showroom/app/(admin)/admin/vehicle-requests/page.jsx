"use client";

import { useState, useEffect } from "react";
import { vehicleRequestsApi, vehiclesApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { toast } from "sonner";
import { 
  Search, 
  Eye, 
  Car, 
  ShoppingCart, 
  X, 
  AlertTriangle,
  Calendar,
  CheckCircle,
  Mail,
  Phone,
  User
} from "lucide-react";
import Breadcrumb from "@/components/breadcrumb";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
  PaginationEllipsis,
} from "@/components/ui/pagination";

export default function VehicleRequestsPage() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [showDetailDialog, setShowDetailDialog] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [showAssignDialog, setShowAssignDialog] = useState(false);
  const [showCreatePODialog, setShowCreatePODialog] = useState(false);
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [showSendPODialog, setShowSendPODialog] = useState(false);
  const [availableVehicles, setAvailableVehicles] = useState([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState("");
  const [loadingVehicles, setLoadingVehicles] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  
  // Pagination state
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [hasPreviousPage, setHasPreviousPage] = useState(false);

  useEffect(() => {
    fetchRequests();
  }, [statusFilter, page, pageSize]);

  // Reset to page 1 when status filter changes
  useEffect(() => {
    setPage(1);
  }, [statusFilter]);

  const fetchRequests = async () => {
    try {
      setLoading(true);
      const response = await vehicleRequestsApi.getAll(statusFilter || null, page, pageSize);
      
      // Handle both old format (array) and new format (object with data and pagination)
      if (Array.isArray(response)) {
        setRequests(response);
        setTotalCount(response.length);
        setTotalPages(1);
        setHasNextPage(false);
        setHasPreviousPage(false);
      } else if (response?.data && response?.pagination) {
        setRequests(response.data);
        setTotalCount(response.pagination.totalCount || 0);
        setTotalPages(response.pagination.totalPages || 0);
        setHasNextPage(response.pagination.hasNextPage || false);
        setHasPreviousPage(response.pagination.hasPreviousPage || false);
      } else {
        setRequests([]);
        setTotalCount(0);
        setTotalPages(0);
        setHasNextPage(false);
        setHasPreviousPage(false);
      }
    } catch (error) {
      console.error("Failed to fetch requests:", error);
      toast.error("Error", {
        description: error.message || "Failed to fetch vehicle requests",
      });
      setRequests([]);
      setTotalCount(0);
      setTotalPages(0);
      setHasNextPage(false);
      setHasPreviousPage(false);
    } finally {
      setLoading(false);
    }
  };

  const getField = (obj, pascalKey, camelKey) => {
    if (!obj) return null;
    return obj[pascalKey] ?? obj[camelKey] ?? null;
  };

  const handleViewDetail = async (request) => {
    try {
      const detail = await vehicleRequestsApi.getById(
        request.RequestId || request.requestId
      );
      setSelectedRequest(detail);
      setShowDetailDialog(true);
    } catch (error) {
      toast.error("Error", {
        description: error.message || "Failed to fetch request details",
      });
    }
  };

  const handleConfirmVehicle = async (request) => {
    // Fetch latest request status from detail
    try {
      const detail = await vehicleRequestsApi.getById(
        request.RequestId || request.requestId
      );
      const requestStatus = getField(detail, "Status", "status");
      
      // Chỉ cho phép confirm khi request status = WAITING (đợi khách hàng confirm)
      if (requestStatus !== "WAITING" && requestStatus !== "NEW") {
        toast.error("Error", {
          description: `Request status is ${requestStatus}. Can only confirm when status is WAITING or NEW.`,
        });
        return;
      }
      
      setSelectedRequest(detail);
      setShowConfirmDialog(true);
    } catch (error) {
      toast.error("Error", {
        description: error.message || "Failed to fetch request details",
      });
    }
  };

  const handleConfirmVehicleConfirm = async () => {
    if (!selectedRequest) return;

    try {
      setProcessing(true);
      const requestId = selectedRequest.RequestId || selectedRequest.requestId;
      const result = await vehicleRequestsApi.confirmVehicle(requestId);
      toast.success("Success", {
        description: result?.message || "Vehicle confirmed and reserved successfully",
      });
      setShowConfirmDialog(false);
      // Refresh list để cập nhật vehicleStatus
      await fetchRequests();
      // Refresh detail dialog if open
      if (showDetailDialog) {
        const detail = await vehicleRequestsApi.getById(requestId);
        setSelectedRequest(detail);
      }
    } catch (error) {
      let errorMessage = error.message || "Failed to confirm vehicle";
      
      // Xử lý các lỗi phổ biến với thông báo rõ ràng hơn
      if (error.status === 400 || error.status === 409) {
        if (errorMessage.includes("trạng thái") || errorMessage.includes("status")) {
          errorMessage = `Không thể xác nhận: ${errorMessage}. Vui lòng refresh trang để xem trạng thái mới nhất.`;
          // Refresh lại danh sách để đồng bộ trạng thái
          await fetchRequests();
        } else if (errorMessage.includes("chưa có vehicle")) {
          errorMessage = "Vui lòng assign vehicle trước khi confirm.";
        } else {
          errorMessage = `Lỗi: ${errorMessage}`;
        }
      }
      
      toast.error("Error", {
        description: errorMessage,
        duration: 6000,
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleAssignVehicle = async (request) => {
    setSelectedRequest(request);
    setShowAssignDialog(true);
    await fetchAvailableVehicles(request);
  };

  const fetchAvailableVehicles = async (request) => {
    try {
      setLoadingVehicles(true);
      const allVehicles = await vehiclesApi.getAll();
      const available = allVehicles.filter(
        (v) => v.Status === "IN_STOCK" && v.ModelId === (request.ModelId || request.modelId)
      );
      setAvailableVehicles(available);
      if (available.length === 0) {
        toast.info("No available vehicles", {
          description: "No IN_STOCK vehicles found for this model",
        });
      }
    } catch (error) {
      console.error("Failed to fetch vehicles:", error);
      toast.error("Error", {
        description: error.message || "Failed to fetch available vehicles",
      });
    } finally {
      setLoadingVehicles(false);
    }
  };

  const handleAssignConfirm = async () => {
    if (!selectedRequest || !selectedVehicleId) {
      toast.error("Error", {
        description: "Please select a vehicle",
      });
      return;
    }

    try {
      setProcessing(true);
      const requestId = selectedRequest.RequestId || selectedRequest.requestId;
      await vehicleRequestsApi.assignVehicle(requestId, parseInt(selectedVehicleId));
      toast.success("Success", {
        description: "Vehicle assigned successfully. You can now confirm the reservation.",
      });
      setShowAssignDialog(false);
      setSelectedVehicleId("");
      // Refresh list để hiện button Confirm
      await fetchRequests();
    } catch (error) {
      toast.error("Error", {
        description: error.message || "Failed to assign vehicle",
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleCreatePO = async (request) => {
    setSelectedRequest(request);
    setShowCreatePODialog(true);
  };

  const handleCreatePOConfirm = async () => {
    if (!selectedRequest) return;

    try {
      setProcessing(true);
      const requestId = selectedRequest.RequestId || selectedRequest.requestId;
      const result = await vehicleRequestsApi.createPurchaseOrder(requestId);
      toast.success("Success", {
        description: `Purchase Order created: ${result.poNo || result.PoNo}. Please send to supplier for confirmation.`,
      });
      setShowCreatePODialog(false);
      fetchRequests();
    } catch (error) {
      toast.error("Error", {
        description: error.message || "Failed to create Purchase Order",
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleSendPOToSupplier = async (request) => {
    setSelectedRequest(request);
    setShowSendPODialog(true);
  };

  const handleSendPOToSupplierConfirm = async () => {
    if (!selectedRequest) return;

    try {
      setProcessing(true);
      const requestId = selectedRequest.RequestId || selectedRequest.requestId;
      const result = await vehicleRequestsApi.sendPOToSupplier(requestId);
      toast.success("Success", {
        description: result.message || "Email sent to supplier successfully",
      });
      setShowSendPODialog(false);
      fetchRequests();
    } catch (error) {
      toast.error("Error", {
        description: error.message || "Failed to send email to supplier",
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleCancel = async (request) => {
    setSelectedRequest(request);
    setShowCancelDialog(true);
  };

  const handleCancelConfirm = async () => {
    if (!selectedRequest) return;

    try {
      setProcessing(true);
      const requestId = selectedRequest.RequestId || selectedRequest.requestId;
      await vehicleRequestsApi.cancel(requestId);
      toast.success("Success", {
        description: "Request cancelled successfully",
      });
      setShowCancelDialog(false);
      fetchRequests();
    } catch (error) {
      toast.error("Error", {
        description: error.message || "Failed to cancel request",
      });
    } finally {
      setProcessing(false);
    }
  };

  const getStatusBadge = (status) => {
    const statusMap = {
      NEW: { variant: "default", label: "New" },
      WAITING: { variant: "secondary", label: "Waiting" },
      RESERVED: { variant: "default", label: "Reserved", className: "bg-green-600 text-white" },
      ALLOCATED: { variant: "outline", label: "Allocated", className: "bg-blue-100 text-blue-800" },
      ON_ORDER: { variant: "outline", label: "On Order" },
      SOLD: { variant: "default", label: "Sold", className: "bg-purple-600 text-white" },
      CANCELED: { variant: "destructive", label: "Canceled" },
    };
    const config = statusMap[status] || { variant: "default", label: status };
    return (
      <Badge variant={config.variant} className={config.className}>
        {config.label}
      </Badge>
    );
  };

  const filteredRequests = requests.filter((req) => {
    const name = getField(req, "FullName", "fullName") || "";
    const email = getField(req, "Email", "email") || "";
    const phone = getField(req, "Phone", "phone") || "";
    const modelName = getField(req, "ModelName", "modelName") || "";
    const query = searchQuery.toLowerCase();
    return (
      name.toLowerCase().includes(query) ||
      email.toLowerCase().includes(query) ||
      phone.toLowerCase().includes(query) ||
      modelName.toLowerCase().includes(query)
    );
  });

  return (
    <div className="px-8 pt-8 pb-12">
      <Breadcrumb />
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Vehicle Requests</h1>
        <p className="text-gray-600 mt-2">
          Manage customer vehicle reservation requests
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Request List</CardTitle>
            <div className="flex gap-4">
              <div className="relative w-64">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                <Input
                  placeholder="Search by name, email, phone, model..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
              <Select value={statusFilter || "ALL"} onValueChange={(value) => setStatusFilter(value === "ALL" ? "" : value)}>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="Filter by status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Status</SelectItem>
                  <SelectItem value="NEW">New</SelectItem>
                  <SelectItem value="WAITING">Waiting</SelectItem>
                  <SelectItem value="RESERVED">Reserved</SelectItem>
                  <SelectItem value="ALLOCATED">Allocated</SelectItem>
                  <SelectItem value="ON_ORDER">On Order</SelectItem>
                  <SelectItem value="SOLD">Sold</SelectItem>
                  <SelectItem value="CANCELED">Canceled</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-8">Loading...</div>
          ) : filteredRequests.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              No requests found
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Model</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRequests.map((req) => {
                  const requestId = getField(req, "RequestId", "requestId");
                  const fullName = getField(req, "FullName", "fullName");
                  const email = getField(req, "Email", "email");
                  const phone = getField(req, "Phone", "phone");
                  const modelName = getField(req, "ModelName", "modelName");
                  const status = getField(req, "Status", "status");
                  const createdAt = getField(req, "CreatedAt", "createdAt");
                  const vehicleId = getField(req, "VehicleId", "vehicleId");
                  const vehicleStatus = getField(req, "VehicleStatus", "vehicleStatus");
                  const poId = getField(req, "PoId", "poId");
                  const poStatus = getField(req, "PoStatus", "poStatus");
                  const poNo = getField(req, "PoNo", "poNo");

                  return (
                    <TableRow key={requestId}>
                      <TableCell className="font-medium">#{requestId}</TableCell>
                      <TableCell>{fullName}</TableCell>
                      <TableCell>
                        <div className="text-sm">
                          <div className="flex items-center gap-1">
                            <Mail className="h-3 w-3" />
                            {email}
                          </div>
                          <div className="flex items-center gap-1 mt-1">
                            <Phone className="h-3 w-3" />
                            {phone}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>{modelName}</TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          {getStatusBadge(status)}
                          {/* Ẩn PO khi status = "WAITING" vì lúc này đã có xe sẵn, không cần PO nữa */}
                          {poStatus && status !== "WAITING" && (
                            <Badge variant="outline" className="text-xs">
                              PO: {poNo || `#${poId}`} - {poStatus === "PENDING" ? "Waiting Supplier" : poStatus === "RECEIVING" ? "Confirmed" : poStatus}
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {createdAt
                          ? format(new Date(createdAt), "MMM dd, yyyy")
                          : "-"}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleViewDetail(req)}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          {/* Hiển thị Assign và Create PO khi: status === "NEW" và (không có vehicleId hoặc vehicleStatus === "SOLD") */}
                          {status === "NEW" && (!vehicleId || vehicleStatus === "SOLD") && (
                            <>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleAssignVehicle(req)}
                                disabled={vehicleStatus === "SOLD"}
                                title={vehicleStatus === "SOLD" ? "Cannot assign SOLD vehicle. Create PO instead." : "Assign Vehicle"}
                              >
                                <Car className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleCreatePO(req)}
                                title={vehicleStatus === "SOLD" ? "Create PO for SOLD vehicle" : "Create Purchase Order"}
                              >
                                <ShoppingCart className="h-4 w-4 mr-2" />
                                Create PO
                              </Button>
                            </>
                          )}
                          {/* Hiện button Confirm khi status = WAITING (đợi khách hàng confirm) để chuyển sang RESERVED */}
                          {/* Button này hiển thị trong cột Actions, sau button View và các button Assign/Create PO */}
                          {/* Hiển thị khi: có vehicleId VÀ status === "WAITING" (bất kể vehicleStatus) */}
                          {vehicleId && status === "WAITING" && (
                            <Button
                              variant="default"
                              size="sm"
                              onClick={() => handleConfirmVehicle(req)}
                              className="bg-green-600 hover:bg-green-700 text-white"
                              title="Confirm vehicle reservation - Change status from WAITING to RESERVED (Customer has confirmed)"
                            >
                              <CheckCircle className="h-4 w-4 mr-1" />
                              Confirm
                            </Button>
                          )}
                          {/* Hiện button Confirm khi status = NEW và vehicleStatus = IN_STOCK (trường hợp assign trực tiếp) */}
                          {vehicleId && status === "NEW" && vehicleStatus === "IN_STOCK" && (
                            <Button
                              variant="default"
                              size="sm"
                              onClick={() => handleConfirmVehicle(req)}
                              className="bg-green-600 hover:bg-green-700 text-white"
                              title="Confirm vehicle reservation"
                            >
                              <CheckCircle className="h-4 w-4 mr-1" />
                              Confirm
                            </Button>
                          )}
                          {/* Hiện button Create PO khi: không có vehicleId HOẶC vehicleStatus === "SOLD" (cho các status khác ngoài NEW) */}
                          {status !== "NEW" && status !== "ON_ORDER" && status !== "CANCELED" && (!vehicleId || vehicleStatus === "SOLD") && !poId && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleCreatePO(req)}
                              title={vehicleStatus === "SOLD" ? "Create PO for SOLD vehicle" : "Create Purchase Order"}
                            >
                              <ShoppingCart className="h-4 w-4 mr-2" />
                              Create PO
                            </Button>
                          )}
                          {/* Hiển thị nút Send to Supplier khi PO status = PENDING và status = ON_ORDER (luồng 2: xe chưa có) */}
                          {/* Ẩn khi status = "WAITING" hoặc "RESERVED" vì đây là luồng 1: xe có sẵn, không cần gửi PO */}
                          {poId && poStatus === "PENDING" && status === "ON_ORDER" && (
                            <Button
                              variant="default"
                              size="sm"
                              onClick={() => handleSendPOToSupplier(req)}
                              className="bg-blue-600 hover:bg-blue-700 text-white"
                              title="Send PO to supplier for confirmation"
                            >
                              <Mail className="h-4 w-4 mr-2" />
                              Send to Supplier
                            </Button>
                          )}
                          {status !== "CANCELED" && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleCancel(req)}
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
          
          {/* Pagination */}
          {totalPages > 1 && (
            <div className="mt-6 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="text-sm text-gray-600">
                  Hiển thị {(page - 1) * pageSize + 1} - {Math.min(page * pageSize, totalCount)} trong tổng số {totalCount} request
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

      {/* Detail Dialog */}
      <Dialog open={showDetailDialog} onOpenChange={setShowDetailDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Request Details</DialogTitle>
            <DialogDescription>
              View detailed information about this vehicle request
            </DialogDescription>
          </DialogHeader>
          {selectedRequest && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium">Request ID</label>
                  <p className="text-sm text-gray-600">
                    #{getField(selectedRequest, "RequestId", "requestId")}
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium">Status</label>
                  <div className="mt-1">
                    {getStatusBadge(
                      getField(selectedRequest, "Status", "status")
                    )}
                  </div>
                </div>
                <div>
                  <label className="text-sm font-medium">Full Name</label>
                  <p className="text-sm text-gray-600">
                    {getField(selectedRequest, "FullName", "fullName")}
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium">Email</label>
                  <p className="text-sm text-gray-600">
                    {getField(selectedRequest, "Email", "email")}
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium">Phone</label>
                  <p className="text-sm text-gray-600">
                    {getField(selectedRequest, "Phone", "phone")}
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium">Model</label>
                  <p className="text-sm text-gray-600">
                    {getField(selectedRequest, "ModelName", "modelName")}
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium">Preferred Color</label>
                  <p className="text-sm text-gray-600">
                    {getField(selectedRequest, "PreferredColor", "preferredColor") || "N/A"}
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium">Source</label>
                  <p className="text-sm text-gray-600">
                    {getField(selectedRequest, "Source", "source")}
                  </p>
                </div>
                {getField(selectedRequest, "Content", "content") && (
                  <div className="col-span-2">
                    <label className="text-sm font-medium">Content</label>
                    <p className="text-sm text-gray-600">
                      {getField(selectedRequest, "Content", "content")}
                    </p>
                  </div>
                )}
                {getField(selectedRequest, "VehicleId", "vehicleId") && (
                  <div>
                    <label className="text-sm font-medium">Assigned Vehicle</label>
                    <p className="text-sm text-gray-600">
                      Vehicle ID: {getField(selectedRequest, "VehicleId", "vehicleId")}
                    </p>
                    {getField(selectedRequest, "VehicleVin", "vehicleVin") && (
                      <p className="text-sm text-gray-500">
                        VIN: {getField(selectedRequest, "VehicleVin", "vehicleVin")}
                      </p>
                    )}
                  </div>
                )}
                {/* Ẩn PO khi status = "WAITING" vì lúc này đã có xe sẵn, không cần hiển thị PO nữa */}
                {getField(selectedRequest, "PoId", "poId") && getField(selectedRequest, "Status", "status") !== "WAITING" && (
                  <div>
                    <label className="text-sm font-medium">Purchase Order</label>
                    <p className="text-sm text-gray-600">
                      PO ID: {getField(selectedRequest, "PoId", "poId")}
                    </p>
                  </div>
                )}
                <div>
                  <label className="text-sm font-medium">Created At</label>
                  <p className="text-sm text-gray-600">
                    {getField(selectedRequest, "CreatedAt", "createdAt")
                      ? format(
                          new Date(
                            getField(selectedRequest, "CreatedAt", "createdAt")
                          ),
                          "MMM dd, yyyy HH:mm"
                        )
                      : "-"}
                  </p>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Assign Vehicle Dialog */}
      <Dialog open={showAssignDialog} onOpenChange={setShowAssignDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign Vehicle</DialogTitle>
            <DialogDescription>
              Select an available vehicle to assign to this request
            </DialogDescription>
          </DialogHeader>
          {loadingVehicles ? (
            <div className="text-center py-4">Loading vehicles...</div>
          ) : availableVehicles.length === 0 ? (
            <div className="text-center py-4 text-gray-500">
              No available vehicles found for this model
            </div>
          ) : (
            <div className="space-y-4">
              <Select
                value={selectedVehicleId}
                onValueChange={setSelectedVehicleId}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select a vehicle" />
                </SelectTrigger>
                <SelectContent>
                  {availableVehicles.map((vehicle) => (
                    <SelectItem
                      key={vehicle.VehicleId || vehicle.vehicleId}
                      value={String(vehicle.VehicleId || vehicle.vehicleId)}
                    >
                      {vehicle.Vin || vehicle.vin} - {vehicle.Color || vehicle.color || "N/A"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="flex justify-end gap-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowAssignDialog(false);
                    setSelectedVehicleId("");
                  }}
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleAssignConfirm}
                  disabled={!selectedVehicleId || processing}
                >
                  {processing ? "Assigning..." : "Assign"}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Create PO Dialog */}
      <AlertDialog open={showCreatePODialog} onOpenChange={setShowCreatePODialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Create Purchase Order</AlertDialogTitle>
            <AlertDialogDescription>
              This will create a Purchase Order for this vehicle request. The
              request status will be updated to "ON_ORDER".
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleCreatePOConfirm}
              disabled={processing}
            >
              {processing ? "Creating..." : "Create PO"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Send PO to Supplier Dialog */}
      <AlertDialog open={showSendPODialog} onOpenChange={setShowSendPODialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Send PO to Supplier</AlertDialogTitle>
            <AlertDialogDescription>
              This will send an email to the supplier with a confirmation link. 
              The supplier needs to confirm the PO before you can create a Goods Receipt.
              <br /><br />
              PO: <strong>{selectedRequest?.PoNo || `#${selectedRequest?.PoId || selectedRequest?.poId || "N/A"}`}</strong>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleSendPOToSupplierConfirm}
              disabled={processing}
            >
              {processing ? "Sending..." : "Send Email"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Cancel Dialog */}
      <AlertDialog open={showCancelDialog} onOpenChange={setShowCancelDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-red-500" />
              Cancel Request
            </AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to cancel this request? This action cannot
              be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>No, Keep It</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleCancelConfirm}
              disabled={processing}
              className="bg-red-500 hover:bg-red-600"
            >
              {processing ? "Cancelling..." : "Yes, Cancel"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Confirm Vehicle Dialog */}
      <AlertDialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm Vehicle Reservation</AlertDialogTitle>
            <AlertDialogDescription>
              This will change the vehicle status from IN_STOCK to RESERVED. The
              vehicle will be reserved for this customer request. You can proceed
              to create a Sales Order after confirmation.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmVehicleConfirm}
              disabled={processing}
              className="bg-green-600 hover:bg-green-700"
            >
              {processing ? "Confirming..." : "Confirm"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

