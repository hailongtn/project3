"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { serviceOrdersApi, vehiclesApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";

export default function CompleteServiceOrderPage() {
  const router = useRouter();
  const params = useParams();
  const serviceOrderId = params?.id;

  const [loading, setLoading] = useState(false);
  const [serviceOrder, setServiceOrder] = useState(null);
  const [vehicles, setVehicles] = useState([]);
  const [loadingData, setLoadingData] = useState(true);
  const [selectedVehicles, setSelectedVehicles] = useState({
    passed: [],
    failed: [],
  });

  useEffect(() => {
    if (serviceOrderId) {
      fetchData();
    }
  }, [serviceOrderId]);

  const fetchData = async () => {
    try {
      setLoadingData(true);
      const [orderData, vehiclesData] = await Promise.all([
        serviceOrdersApi.getById(serviceOrderId),
        vehiclesApi.getAll(),
      ]);
      setServiceOrder(orderData);
      setVehicles(Array.isArray(vehiclesData) ? vehiclesData : []);
    } catch (error) {
      console.error("Failed to fetch data:", error);
      toast.error("Error", {
        description: error.message || "Failed to load data",
      });
    } finally {
      setLoadingData(false);
    }
  };

  const getField = (obj, pascalKey, camelKey) => {
    if (!obj) return null;
    return obj[pascalKey] ?? obj[camelKey] ?? null;
  };

  const handlePassedToggle = (vehicleId) => {
    setSelectedVehicles((prev) => {
      const passed = prev.passed.includes(vehicleId)
        ? prev.passed.filter((id) => id !== vehicleId)
        : [...prev.passed, vehicleId];
      const failed = prev.failed.filter((id) => id !== vehicleId);
      return { passed, failed };
    });
  };

  const handleFailedToggle = (vehicleId) => {
    setSelectedVehicles((prev) => {
      const failed = prev.failed.includes(vehicleId)
        ? prev.failed.filter((id) => id !== vehicleId)
        : [...prev.failed, vehicleId];
      const passed = prev.passed.filter((id) => id !== vehicleId);
      return { passed, failed };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (selectedVehicles.passed.length === 0 && selectedVehicles.failed.length === 0) {
        toast.error("Validation Error", {
          description: "Please select at least one vehicle (passed or failed)",
        });
        setLoading(false);
        return;
      }

      const payload = {
        PassedVehicles: selectedVehicles.passed,
        FailedVehicles: selectedVehicles.failed,
      };

      const result = await serviceOrdersApi.complete(serviceOrderId, payload);
      toast.success("Success", {
        description: `Service order completed. Passed: ${selectedVehicles.passed.length}, Failed: ${selectedVehicles.failed.length}`,
        duration: 5000,
      });

      await new Promise((resolve) => setTimeout(resolve, 500));
      router.push("/admin/service-orders");
      router.refresh();
    } catch (error) {
      console.error("Error:", error);
      toast.error("Error", {
        description: error.message || "Failed to complete service order",
        duration: 5000,
      });
    } finally {
      setLoading(false);
    }
  };

  if (loadingData) {
    return (
      <div className="px-8 pt-8 pb-12">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        </div>
      </div>
    );
  }

  if (!serviceOrder) {
    return (
      <div className="px-8 pt-8 pb-12">
        <Card>
          <CardContent className="pt-6">
            <p className="text-center text-gray-500">Service order not found</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const svcNo = getField(serviceOrder, "SvcNo", "svcNo") || "N/A";
  const vehicleId = getField(serviceOrder, "VehicleId", "vehicleId");
  const vehicle = vehicles.find((v) => (v.VehicleId ?? v.vehicleId) === vehicleId);
  const vehicleVin = vehicle?.Vin ?? vehicle?.vin ?? `Vehicle #${vehicleId}`;

  // For single vehicle service order, show that vehicle
  // For batch service orders, show all related vehicles
  const vehiclesToInspect = vehicleId ? [vehicle].filter(Boolean) : vehicles.filter(
    (v) => v.Status === "UNDER_INSPECTION"
  );

  return (
    <div className="px-8 pt-8 pb-12">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Complete Service Order</h1>
        <p className="text-gray-600 mt-2">Service Order: {svcNo}</p>
      </div>

      <Card className="max-w-4xl">
        <CardHeader>
          <CardTitle>Inspection Results</CardTitle>
          <CardDescription>
            Mark vehicles as passed or failed inspection. Passed vehicles will be moved to stock, failed vehicles will be returned.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-4">
              <div>
                <h3 className="text-lg font-semibold mb-3">Vehicles to Inspect</h3>
                <div className="space-y-2">
                  {vehiclesToInspect.length === 0 ? (
                    <p className="text-gray-500">No vehicles found for inspection</p>
                  ) : (
                    vehiclesToInspect.map((v) => {
                      const vId = v.VehicleId ?? v.vehicleId;
                      const vin = v.Vin ?? v.vin ?? `Vehicle #${vId}`;
                      const isPassed = selectedVehicles.passed.includes(vId);
                      const isFailed = selectedVehicles.failed.includes(vId);

                      return (
                        <div
                          key={vId}
                          className="flex items-center justify-between p-4 border rounded-lg"
                        >
                          <div className="flex-1">
                            <p className="font-medium">{vin}</p>
                            <p className="text-sm text-gray-500">
                              Model ID: {v.ModelId ?? v.modelId ?? "N/A"}
                            </p>
                          </div>
                          <div className="flex gap-6">
                            <div className="flex items-center space-x-2">
                              <Checkbox
                                id={`passed-${vId}`}
                                checked={isPassed}
                                onCheckedChange={() => handlePassedToggle(vId)}
                              />
                              <Label
                                htmlFor={`passed-${vId}`}
                                className="text-green-600 font-medium cursor-pointer"
                              >
                                Passed
                              </Label>
                            </div>
                            <div className="flex items-center space-x-2">
                              <Checkbox
                                id={`failed-${vId}`}
                                checked={isFailed}
                                onCheckedChange={() => handleFailedToggle(vId)}
                              />
                              <Label
                                htmlFor={`failed-${vId}`}
                                className="text-red-600 font-medium cursor-pointer"
                              >
                                Failed
                              </Label>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="pt-4 border-t">
                <div className="flex justify-between items-center mb-4">
                  <span className="text-sm text-gray-600">
                    Passed: <span className="font-semibold text-green-600">{selectedVehicles.passed.length}</span>
                  </span>
                  <span className="text-sm text-gray-600">
                    Failed: <span className="font-semibold text-red-600">{selectedVehicles.failed.length}</span>
                  </span>
                </div>
              </div>
            </div>

            <div className="flex gap-4 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => router.back()}
                disabled={loading}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={loading || (selectedVehicles.passed.length === 0 && selectedVehicles.failed.length === 0)}
              >
                {loading ? "Completing..." : "Complete Inspection"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
