"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { vehiclesApi } from "@/lib/api";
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

export default function CreateVehiclePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const [formData, setFormData] = useState({
    ModelId: "",
    Vin: "",
    EngineNo: "",
    Color: "",
    Year: new Date().getFullYear().toString(),
    Status: "IN_STOCK",
  });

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
      if (!formData.ModelId || !formData.Vin || !formData.EngineNo) {
        toast.error("Validation Error", {
          description: "Please fill in Model ID, VIN, and Engine No",
        });
        setLoading(false);
        return;
      }

      const modelId = parseInt(formData.ModelId);
      const year = formData.Year ? parseInt(formData.Year) : null;

      if (isNaN(modelId) || modelId <= 0) {
        toast.error("Validation Error", {
          description: "Model ID must be a positive integer",
        });
        setLoading(false);
        return;
      }

      const payload = {
        ModelId: modelId,
        Vin: formData.Vin.trim(),
        EngineNo: formData.EngineNo.trim(),
        Color: formData.Color.trim() || null,
        Year: year,
        Status: formData.Status,
      };

      const result = await vehiclesApi.create(payload);
      const vehicleId = result?.VehicleId || result?.vehicleId || "N/A";
      toast.success("Success", {
        description: `Vehicle created successfully: ID ${vehicleId}`,
        duration: 3000,
      });

      await new Promise((resolve) => setTimeout(resolve, 500));
      router.push("/admin/vehicles");
      router.refresh();
    } catch (error) {
      console.error("Error:", error);
      toast.error("Error", {
        description: error.message || "Failed to create Vehicle",
        duration: 5000,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="px-8 pt-8 pb-12">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Create Vehicle</h1>
        <p className="text-gray-600 mt-2">Add a new vehicle to inventory</p>
      </div>

      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>Vehicle Information</CardTitle>
          <CardDescription>
            Fill in the vehicle details
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="ModelId">
                Model ID <span className="text-red-500">*</span>
              </Label>
              <Input
                id="ModelId"
                name="ModelId"
                type="number"
                value={formData.ModelId}
                onChange={handleChange}
                placeholder="Enter Model ID"
                min="1"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="Vin">
                  VIN <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="Vin"
                  name="Vin"
                  value={formData.Vin}
                  onChange={handleChange}
                  placeholder="Enter VIN"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="EngineNo">
                  Engine No <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="EngineNo"
                  name="EngineNo"
                  value={formData.EngineNo}
                  onChange={handleChange}
                  placeholder="Enter Engine No"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="Color">Color</Label>
                <Input
                  id="Color"
                  name="Color"
                  value={formData.Color}
                  onChange={handleChange}
                  placeholder="Enter color"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="Year">Year</Label>
                <Input
                  id="Year"
                  name="Year"
                  type="number"
                  value={formData.Year}
                  onChange={handleChange}
                  placeholder="Enter year"
                  min="1900"
                  max={new Date().getFullYear() + 1}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="Status">
                Status <span className="text-red-500">*</span>
              </Label>
              <Select
                value={formData.Status}
                onValueChange={(value) => setFormData((prev) => ({ ...prev, Status: value }))}
                required
              >
                <SelectTrigger id="Status" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="IN_STOCK">IN_STOCK</SelectItem>
                  <SelectItem value="ALLOCATED">ALLOCATED</SelectItem>
                  <SelectItem value="SOLD">SOLD</SelectItem>
                  <SelectItem value="UNDER_INSPECTION">UNDER_INSPECTION</SelectItem>
                  <SelectItem value="RETURNED">RETURNED</SelectItem>
                </SelectContent>
              </Select>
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
                {loading ? "Creating..." : "Create Vehicle"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
