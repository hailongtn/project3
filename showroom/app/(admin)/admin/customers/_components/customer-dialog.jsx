"use client";

import { useState, useEffect } from "react";
import { customersApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";

export default function CustomerDialog({ open, onClose, customer }) {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    FullName: "",
    Phone: "",
    Email: "",
    Address: "",
    IdNo: "",
  });

  useEffect(() => {
    if (customer) {
      setFormData({
        FullName: customer.FullName ?? customer.fullName ?? "",
        Phone: customer.Phone ?? customer.phone ?? "",
        Email: customer.Email ?? customer.email ?? "",
        Address: customer.Address ?? customer.address ?? "",
        IdNo: customer.IdNo ?? customer.idNo ?? "",
      });
    } else {
      setFormData({
        FullName: "",
        Phone: "",
        Email: "",
        Address: "",
        IdNo: "",
      });
    }
  }, [customer, open]);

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
      if (customer) {
        const customerId = customer.CustomerId ?? customer.customerId;
        await customersApi.update(customerId, formData);
        toast.success("Success", {
          description: "Customer updated successfully",
        });
      } else {
        await customersApi.create(formData);
        toast.success("Success", {
          description: "Customer created successfully",
        });
      }
      onClose(true);
    } catch (error) {
      toast.error("Error", {
        description: error.message || "Failed to save customer",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(open) => !open && onClose(false)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{customer ? "Edit Customer" : "Add Customer"}</DialogTitle>
          <DialogDescription>
            {customer ? "Update customer information" : "Create a new customer"}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="FullName">
                Full Name <span className="text-red-500">*</span>
              </Label>
              <Input
                id="FullName"
                name="FullName"
                value={formData.FullName}
                onChange={handleChange}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="Phone">Phone</Label>
              <Input
                id="Phone"
                name="Phone"
                value={formData.Phone}
                onChange={handleChange}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="Email">Email</Label>
              <Input
                id="Email"
                name="Email"
                type="email"
                value={formData.Email}
                onChange={handleChange}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="Address">Address</Label>
              <Input
                id="Address"
                name="Address"
                value={formData.Address}
                onChange={handleChange}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="IdNo">ID Number</Label>
              <Input
                id="IdNo"
                name="IdNo"
                value={formData.IdNo}
                onChange={handleChange}
                placeholder="National ID or Passport Number"
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onClose(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Saving..." : customer ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}







