"use client";

import { useEffect, useState } from "react";
import { serviceOrdersApi } from "@/lib/api";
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
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Plus, Play, CheckCircle, XCircle } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

export default function ServiceOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState(new Set()); // For all selectable orders (PLANNED and IN_PROGRESS)
  const [starting, setStarting] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [showCompleteDialog, setShowCompleteDialog] = useState(false);
  const [vehicleResults, setVehicleResults] = useState({}); // { vehicleId: 'passed' | 'failed' }

  useEffect(() => {
    fetchOrders();
  }, []);

  const fetchOrders = async () => {
    try {
      setLoading(true);
      const data = await serviceOrdersApi.getAll();
      setOrders(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Failed to fetch service orders:", error);
      toast.error("Error", {
        description: error.message || "Failed to fetch service orders",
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
      PLANNED: "bg-gray-100 text-gray-800",
      IN_PROGRESS: "bg-blue-100 text-blue-800",
      DONE: "bg-green-100 text-green-800",
      CANCELLED: "bg-red-100 text-red-800",
    };
    return colors[status] || "bg-gray-100 text-gray-800";
  };

  const handleStart = async (id) => {
    try {
      await serviceOrdersApi.start(id);
      toast.success("Success", {
        description: "Service order started",
      });
      fetchOrders();
    } catch (error) {
      toast.error("Error", {
        description: error.message || "Failed to start service order",
      });
    }
  };

  const handleSelectAll = (checked) => {
    if (checked) {
      // Chọn tất cả service orders có status PLANNED hoặc IN_PROGRESS
      const selectableIds = orders
        .filter((order) => {
          const status = getField(order, "Status", "status");
          const svcId = getField(order, "SvcId", "svcId");
          return (status === "PLANNED" || status === "IN_PROGRESS") && svcId;
        })
        .map((order) => getField(order, "SvcId", "svcId"));
      setSelectedIds(new Set(selectableIds));
    } else {
      setSelectedIds(new Set());
    }
  };

  const handleSelectOne = (id, checked) => {
    const newSelected = new Set(selectedIds);
    if (checked) {
      newSelected.add(id);
    } else {
      newSelected.delete(id);
    }
    setSelectedIds(newSelected);
  };

  const handleStartSelected = async () => {
    // Chỉ lấy các service orders có status PLANNED
    const plannedIds = Array.from(selectedIds).filter((id) => {
      const order = orders.find((o) => getField(o, "SvcId", "svcId") === id);
      return order && getField(order, "Status", "status") === "PLANNED";
    });

    if (plannedIds.length === 0) {
      toast.error("Error", {
        description: "Please select at least one PLANNED service order to start",
      });
      return;
    }

    setStarting(true);

    try {
      // Start từng service order một
      const results = await Promise.allSettled(
        plannedIds.map((id) => serviceOrdersApi.start(id))
      );

      const successCount = results.filter((r) => r.status === "fulfilled").length;
      const failCount = results.filter((r) => r.status === "rejected").length;

      if (successCount > 0) {
        toast.success("Success", {
          description: `${successCount} service order(s) started successfully`,
        });
      }

      if (failCount > 0) {
        toast.error("Error", {
          description: `${failCount} service order(s) failed to start`,
        });
      }

      // Clear selection và refresh
      setSelectedIds(new Set());
      fetchOrders();
    } catch (error) {
      toast.error("Error", {
        description: error.message || "Failed to start service orders",
      });
    } finally {
      setStarting(false);
    }
  };

  // Check if all selectable orders (PLANNED and IN_PROGRESS) are selected
  const allSelectableSelected = () => {
    const selectableOrders = orders.filter(
      (order) => {
        const status = getField(order, "Status", "status");
        return status === "PLANNED" || status === "IN_PROGRESS";
      }
    );
    if (selectableOrders.length === 0) return false;
    return selectableOrders.every((order) => {
      const svcId = getField(order, "SvcId", "svcId");
      return svcId && selectedIds.has(svcId);
    });
  };

  const handleOpenCompleteDialog = () => {
    // Chỉ lấy các service orders có status IN_PROGRESS
    const inProgressIds = Array.from(selectedIds).filter((id) => {
      const order = orders.find((o) => getField(o, "SvcId", "svcId") === id);
      return order && getField(order, "Status", "status") === "IN_PROGRESS";
    });

    if (inProgressIds.length === 0) {
      toast.error("Error", {
        description: "Please select at least one IN_PROGRESS service order to complete",
      });
      return;
    }

    // Initialize vehicle results - default all to 'passed'
    const initialResults = {};
    inProgressIds.forEach((svcId) => {
      const order = orders.find((o) => getField(o, "SvcId", "svcId") === svcId);
      if (order) {
        const vehicleId = getField(order, "VehicleId", "vehicleId");
        if (vehicleId) {
          initialResults[vehicleId] = "passed";
        }
      }
    });
    setVehicleResults(initialResults);
    setShowCompleteDialog(true);
  };

  const handleCompleteSelected = async () => {
    // Chỉ lấy các service orders có status IN_PROGRESS
    const inProgressIds = Array.from(selectedIds).filter((id) => {
      const order = orders.find((o) => getField(o, "SvcId", "svcId") === id);
      return order && getField(order, "Status", "status") === "IN_PROGRESS";
    });

    if (inProgressIds.length === 0) {
      return;
    }

    setCompleting(true);

    try {
      // Group vehicles by Passed/Failed
      const passedVehicles = [];
      const failedVehicles = [];

      inProgressIds.forEach((svcId) => {
        const order = orders.find((o) => getField(o, "SvcId", "svcId") === svcId);
        if (order) {
          const vehicleId = getField(order, "VehicleId", "vehicleId");
          if (vehicleId) {
            const result = vehicleResults[vehicleId] || "passed";
            if (result === "passed") {
              passedVehicles.push(vehicleId);
            } else {
              failedVehicles.push(vehicleId);
            }
          }
        }
      });

      // Complete each service order
      const results = await Promise.allSettled(
        inProgressIds.map((svcId) => {
          const order = orders.find((o) => getField(o, "SvcId", "svcId") === svcId);
          if (!order) return Promise.reject(new Error("Order not found"));

          const vehicleId = getField(order, "VehicleId", "vehicleId");
          if (!vehicleId) return Promise.reject(new Error("Vehicle ID not found"));

          const result = vehicleResults[vehicleId] || "passed";
          const payload = {
            PassedVehicles: result === "passed" ? [vehicleId] : [],
            FailedVehicles: result === "failed" ? [vehicleId] : [],
          };

          return serviceOrdersApi.complete(svcId, payload);
        })
      );

      const successCount = results.filter((r) => r.status === "fulfilled").length;
      const failCount = results.filter((r) => r.status === "rejected").length;

      if (successCount > 0) {
        toast.success("Success", {
          description: `${successCount} service order(s) completed successfully. Passed: ${passedVehicles.length}, Failed: ${failedVehicles.length}`,
        });
      }

      if (failCount > 0) {
        toast.error("Error", {
          description: `${failCount} service order(s) failed to complete`,
        });
      }

      // Clear selection và refresh
      setSelectedIds(new Set());
      setVehicleResults({});
      setShowCompleteDialog(false);
      fetchOrders();
    } catch (error) {
      toast.error("Error", {
        description: error.message || "Failed to complete service orders",
      });
    } finally {
      setCompleting(false);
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
          <h1 className="text-3xl font-bold text-gray-900">Service Orders</h1>
          <p className="text-gray-600 mt-2">Manage vehicle inspection service orders</p>
        </div>
        <Link href="/admin/service-orders/create">
          <Button>
            <Plus className="h-4 w-4 mr-2" />
            Create Service Order
          </Button>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
          <CardTitle>Service Orders List</CardTitle>
            <div className="flex gap-2">
              {(() => {
                const inProgressCount = Array.from(selectedIds).filter((id) => {
                  const order = orders.find((o) => getField(o, "SvcId", "svcId") === id);
                  return order && getField(order, "Status", "status") === "IN_PROGRESS";
                }).length;
                const plannedCount = Array.from(selectedIds).filter((id) => {
                  const order = orders.find((o) => getField(o, "SvcId", "svcId") === id);
                  return order && getField(order, "Status", "status") === "PLANNED";
                }).length;

                return (
                  <>
                    {inProgressCount > 0 && (
                      <Button
                        onClick={handleOpenCompleteDialog}
                        disabled={completing}
                        variant="default"
                        size="sm"
                      >
                        <CheckCircle className="h-4 w-4 mr-2" />
                        Complete Selected ({inProgressCount})
                      </Button>
                    )}
                    {plannedCount > 0 && (
                      <Button
                        onClick={handleStartSelected}
                        disabled={starting}
                        variant="default"
                        size="sm"
                      >
                        <Play className="h-4 w-4 mr-2" />
                        Start Selected ({plannedCount})
                      </Button>
                    )}
                  </>
                );
              })()}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">
                    <Checkbox
                      checked={allSelectableSelected()}
                      onCheckedChange={handleSelectAll}
                      disabled={
                        orders.filter(
                          (o) =>
                            getField(o, "Status", "status") === "PLANNED" ||
                            getField(o, "Status", "status") === "IN_PROGRESS"
                        ).length === 0
                      }
                    />
                  </TableHead>
                  <TableHead>SVC No</TableHead>
                  <TableHead>Vehicle ID</TableHead>
                  <TableHead>VIN</TableHead>
                  <TableHead>Scheduled Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-gray-500">
                      No service orders found
                    </TableCell>
                  </TableRow>
                ) : (
                  orders.map((order) => {
                    const svcId = getField(order, "SvcId", "svcId");
                    const svcNo = getField(order, "SvcNo", "svcNo") || "N/A";
                    const vehicleId = getField(order, "VehicleId", "vehicleId") || "N/A";
                    const vehicleVin = getField(order, "VehicleVin", "vehicleVin") || "N/A";
                    const scheduledDate = getField(order, "ScheduledDate", "scheduledDate");
                    const status = getField(order, "Status", "status") || "N/A";
                    const isPlanned = status === "PLANNED";
                    const isInProgress = status === "IN_PROGRESS";
                    const isSelectable = isPlanned || isInProgress;
                    const isSelected = svcId && selectedIds.has(svcId);

                    return (
                      <TableRow key={svcId}>
                        <TableCell>
                          <Checkbox
                            checked={isSelected}
                            onCheckedChange={(checked) => {
                              if (svcId && isSelectable) {
                                handleSelectOne(svcId, checked);
                              }
                            }}
                            disabled={!isSelectable}
                          />
                        </TableCell>
                        <TableCell className="font-medium">{svcNo}</TableCell>
                        <TableCell>{vehicleId}</TableCell>
                        <TableCell className="font-mono text-sm">{vehicleVin}</TableCell>
                        <TableCell>{formatDate(scheduledDate)}</TableCell>
                        <TableCell>
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(status)}`}>
                            {status}
                          </span>
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-2">
                            {svcId && status === "PLANNED" && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleStart(svcId)}
                              >
                                <Play className="h-4 w-4 mr-1" />
                                Start
                              </Button>
                            )}
                            {svcId && status === "IN_PROGRESS" && (
                              <Link href={`/admin/service-orders/${svcId}/complete`}>
                                <Button variant="outline" size="sm">
                                  <CheckCircle className="h-4 w-4 mr-1" />
                                  Complete
                                </Button>
                              </Link>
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

      {/* Complete Dialog */}
      <Dialog open={showCompleteDialog} onOpenChange={setShowCompleteDialog}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Complete Service Orders</DialogTitle>
            <DialogDescription>
              Select Passed or Failed for each vehicle. You can complete{" "}
              {
                Array.from(selectedIds).filter((id) => {
                  const order = orders.find((o) => getField(o, "SvcId", "svcId") === id);
                  return order && getField(order, "Status", "status") === "IN_PROGRESS";
                }).length
              }{" "}
              service order(s).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {Array.from(selectedIds)
              .filter((id) => {
                const order = orders.find((o) => getField(o, "SvcId", "svcId") === id);
                return order && getField(order, "Status", "status") === "IN_PROGRESS";
              })
              .map((svcId) => {
              const order = orders.find((o) => getField(o, "SvcId", "svcId") === svcId);
              if (!order) return null;

              const vehicleId = getField(order, "VehicleId", "vehicleId");
              const vehicleVin = getField(order, "VehicleVin", "vehicleVin") || "N/A";
              const svcNo = getField(order, "SvcNo", "svcNo") || "N/A";
              const currentResult = vehicleResults[vehicleId] || "passed";

              return (
                <div
                  key={svcId}
                  className="flex items-center justify-between p-4 border rounded-lg"
                >
                  <div className="flex-1">
                    <div className="font-medium">SVC No: {svcNo}</div>
                    <div className="text-sm text-gray-600">VIN: {vehicleVin}</div>
                    <div className="text-sm text-gray-600">Vehicle ID: {vehicleId}</div>
                  </div>
                  <div className="flex gap-6">
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id={`passed-${svcId}`}
                        checked={currentResult === "passed"}
                        onCheckedChange={(checked) => {
                          if (checked && vehicleId) {
                            setVehicleResults((prev) => ({
                              ...prev,
                              [vehicleId]: "passed",
                            }));
                          }
                        }}
                      />
                      <Label
                        htmlFor={`passed-${svcId}`}
                        className="text-green-600 font-medium cursor-pointer"
                      >
                        Passed
                      </Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id={`failed-${svcId}`}
                        checked={currentResult === "failed"}
                        onCheckedChange={(checked) => {
                          if (checked && vehicleId) {
                            setVehicleResults((prev) => ({
                              ...prev,
                              [vehicleId]: "failed",
                            }));
                          }
                        }}
                      />
                      <Label
                        htmlFor={`failed-${svcId}`}
                        className="text-red-600 font-medium cursor-pointer"
                      >
                        Failed
                      </Label>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowCompleteDialog(false)}
              disabled={completing}
            >
              Cancel
            </Button>
            <Button onClick={handleCompleteSelected} disabled={completing}>
              {completing ? "Completing..." : "Complete All"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
