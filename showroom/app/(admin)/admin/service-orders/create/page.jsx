"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { serviceOrdersApi, vehiclesApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";

export default function CreateServiceOrderPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [vehicles, setVehicles] = useState([]);
  const [loadingVehicles, setLoadingVehicles] = useState(true);

  const [formData, setFormData] = useState({
    VehicleId: "",
    ScheduledDate: new Date().toISOString().split("T")[0],
    Notes: "",
  });

  useEffect(() => {
    fetchVehicles();
  }, []);

  const fetchVehicles = async () => {
    try {
      setLoadingVehicles(true);
      const data = await vehiclesApi.getAll();
      setVehicles(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Failed to fetch vehicles:", error);
      toast.error("Error", {
        description: error.message || "Failed to load vehicles",
      });
    } finally {
      setLoadingVehicles(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (!formData.VehicleId) {
        toast.error("Validation Error", {
          description: "Please select a vehicle",
        });
        setLoading(false);
        return;
      }

      const payload = {
        VehicleId: parseInt(formData.VehicleId),
        ScheduledDate: formData.ScheduledDate ? new Date(formData.ScheduledDate).toISOString().split("T")[0] : null,
        Notes: formData.Notes || null,
      };

      const result = await serviceOrdersApi.create(payload);
      const svcNo = result?.svcNo || result?.SvcNo || "N/A";
      toast.success("Success", {
        description: `Service Order created successfully: ${svcNo}`,
        duration: 3000,
      });

      await new Promise((resolve) => setTimeout(resolve, 500));
      router.push("/admin/service-orders");
      router.refresh();
    } catch (error) {
      console.error("Error:", error);
      toast.error("Error", {
        description: error.message || "Failed to create Service Order",
        duration: 5000,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="px-8 pt-8 pb-12">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Create Service Order</h1>
        <p className="text-gray-600 mt-2">Create a new vehicle inspection service order</p>
      </div>

      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>Service Order Information</CardTitle>
          <CardDescription>
            Fill in the service order details for vehicle inspection
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="VehicleId">
                Vehicle (VIN) <span className="text-red-500">*</span>
              </Label>
              <Select
                value={formData.VehicleId || undefined}
                onValueChange={(value) => setFormData((prev) => ({ ...prev, VehicleId: value }))}
                disabled={loadingVehicles}
                required
              >
                <SelectTrigger id="VehicleId" className="w-full">
                  <SelectValue placeholder={loadingVehicles ? "Loading..." : "Select a vehicle"} />
                </SelectTrigger>
                <SelectContent>
                  {loadingVehicles ? (
                    <div className="px-2 py-1.5 text-sm text-gray-500">Loading...</div>
                  ) : vehicles.length === 0 ? (
                    <div className="px-2 py-1.5 text-sm text-gray-500">No vehicles available</div>
                  ) : (
                    vehicles.map((vehicle) => {
                      const vehicleId = vehicle.VehicleId ?? vehicle.vehicleId;
                      const vin = vehicle.Vin ?? vehicle.vin ?? `Vehicle #${vehicleId}`;
                      return (
                        <SelectItem key={vehicleId} value={vehicleId.toString()}>
                          {vin}
                        </SelectItem>
                      );
                    })
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="ScheduledDate">Scheduled Date</Label>
              <Input
                id="ScheduledDate"
                name="ScheduledDate"
                type="date"
                value={formData.ScheduledDate}
                onChange={handleChange}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="Notes">Notes</Label>
              <Input
                id="Notes"
                name="Notes"
                value={formData.Notes}
                onChange={handleChange}
                placeholder="Enter notes (optional)"
              />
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
              <Button type="submit" disabled={loading}>
                {loading ? "Creating..." : "Create Service Order"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
