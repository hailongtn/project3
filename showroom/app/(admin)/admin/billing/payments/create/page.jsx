"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { paymentsApi, customersApi } from "@/lib/api";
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

export default function CreatePaymentPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [customers, setCustomers] = useState([]);
  const [loadingCustomers, setLoadingCustomers] = useState(true);

  const [formData, setFormData] = useState({
    CustomerId: "",
    PaymentDate: new Date().toISOString().split("T")[0],
    Method: "CASH",
    Amount: "",
    Notes: "",
  });

  useEffect(() => {
    fetchCustomers();
  }, []);

  const fetchCustomers = async () => {
    try {
      setLoadingCustomers(true);
      const data = await customersApi.getAll();
      setCustomers(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Failed to fetch customers:", error);
      toast.error("Error", {
        description: error.message || "Failed to load customers",
      });
    } finally {
      setLoadingCustomers(false);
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
      if (!formData.CustomerId) {
        toast.error("Validation Error", {
          description: "Please select a customer",
        });
        setLoading(false);
        return;
      }

      if (!formData.Amount || parseFloat(formData.Amount) <= 0) {
        toast.error("Validation Error", {
          description: "Amount must be greater than 0",
        });
        setLoading(false);
        return;
      }

      const payload = {
        CustomerId: parseInt(formData.CustomerId),
        PaymentDate: formData.PaymentDate,
        Method: formData.Method,
        Amount: parseFloat(formData.Amount),
        Notes: formData.Notes || null,
      };

      const result = await paymentsApi.create(payload);
      const receiptNo = result?.ReceiptNo || result?.receiptNo || "N/A";
      toast.success("Success", {
        description: `Payment created successfully: ${receiptNo}`,
        duration: 3000,
      });

      await new Promise((resolve) => setTimeout(resolve, 500));
      router.push("/admin/billing/payments");
      router.refresh();
    } catch (error) {
      console.error("Error:", error);
      toast.error("Error", {
        description: error.message || "Failed to create Payment",
        duration: 5000,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="px-8 pt-8 pb-12">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Create Payment</h1>
        <p className="text-gray-600 mt-2">Create a new payment receipt</p>
      </div>

      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>Payment Information</CardTitle>
          <CardDescription>
            Fill in the payment details
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="CustomerId">
                Customer <span className="text-red-500">*</span>
              </Label>
              <Select
                value={formData.CustomerId || undefined}
                onValueChange={(value) => setFormData((prev) => ({ ...prev, CustomerId: value }))}
                disabled={loadingCustomers}
                required
              >
                <SelectTrigger id="CustomerId" className="w-full">
                  <SelectValue placeholder={loadingCustomers ? "Loading..." : "Select a customer"} />
                </SelectTrigger>
                <SelectContent>
                  {loadingCustomers ? (
                    <div className="px-2 py-1.5 text-sm text-gray-500">Loading...</div>
                  ) : customers.length === 0 ? (
                    <div className="px-2 py-1.5 text-sm text-gray-500">No customers available</div>
                  ) : (
                    customers.map((customer) => {
                      const customerId = customer.CustomerId ?? customer.customerId;
                      const customerName = customer.FullName ?? customer.fullName ?? `Customer #${customerId}`;
                      return (
                        <SelectItem key={customerId} value={customerId.toString()}>
                          {customerName}
                        </SelectItem>
                      );
                    })
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="PaymentDate">
                  Payment Date <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="PaymentDate"
                  name="PaymentDate"
                  type="date"
                  value={formData.PaymentDate}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="Method">
                  Payment Method <span className="text-red-500">*</span>
                </Label>
                <Select
                  value={formData.Method}
                  onValueChange={(value) => setFormData((prev) => ({ ...prev, Method: value }))}
                  required
                >
                  <SelectTrigger id="Method" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="CASH">Cash</SelectItem>
                    <SelectItem value="BANK_TRANSFER">Bank Transfer</SelectItem>
                    <SelectItem value="CREDIT_CARD">Credit Card</SelectItem>
                    <SelectItem value="CHEQUE">Cheque</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="Amount">
                Amount <span className="text-red-500">*</span>
              </Label>
              <Input
                id="Amount"
                name="Amount"
                type="number"
                value={formData.Amount}
                onChange={handleChange}
                placeholder="Enter amount"
                min="0"
                step="0.01"
                required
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
                {loading ? "Creating..." : "Create Payment"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}







