"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { paymentsApi, invoicesApi } from "@/lib/api";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";

export default function PaymentDetailPage() {
  const params = useParams();
  const router = useRouter();
  const paymentId = params?.id;

  const [payment, setPayment] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [allocating, setAllocating] = useState(false);
  const [allocationForm, setAllocationForm] = useState({});

  useEffect(() => {
    if (paymentId) {
      fetchData();
    }
  }, [paymentId]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [paymentData, invoicesData] = await Promise.all([
        paymentsApi.getById(paymentId),
        invoicesApi.getAll(),
      ]);
      setPayment(paymentData);
      
      // Get customer invoices
      const customerId = paymentData?.CustomerId ?? paymentData?.customerId;
      const customerInvoices = (Array.isArray(invoicesData) ? invoicesData : []).filter(
        (inv) => (inv.CustomerId ?? inv.customerId) === customerId
      );
      setInvoices(customerInvoices);

      // Get existing allocations
      const existingAllocations = paymentData?.Allocations ?? paymentData?.allocations ?? [];
      setAllocations(existingAllocations);
      
      // Initialize allocation form
      const form = {};
      customerInvoices.forEach((inv) => {
        const invId = inv.InvoiceId ?? inv.invoiceId;
        const allocated = existingAllocations.find(
          (a) => (a.InvoiceId ?? a.invoiceId) === invId
        );
        form[invId] = allocated ? (allocated.AmountApplied ?? allocated.amountApplied ?? 0) : 0;
      });
      setAllocationForm(form);
    } catch (error) {
      console.error("Failed to fetch data:", error);
      toast.error("Error", {
        description: error.message || "Failed to load payment details",
      });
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

  const handleAllocationChange = (invoiceId, value) => {
    setAllocationForm((prev) => ({
      ...prev,
      [invoiceId]: parseFloat(value) || 0,
    }));
  };

  const handleAllocate = async () => {
    try {
      setAllocating(true);
      
      const allocationLines = Object.entries(allocationForm)
        .filter(([_, amount]) => amount > 0)
        .map(([invoiceId, amount]) => ({
          InvoiceId: parseInt(invoiceId),
          Amount: parseFloat(amount),
        }));

      if (allocationLines.length === 0) {
        toast.error("Validation Error", {
          description: "Please enter at least one allocation amount",
        });
        setAllocating(false);
        return;
      }

      const payload = {
        Allocations: allocationLines,
      };

      await paymentsApi.allocate(paymentId, payload);
      toast.success("Success", {
        description: "Payment allocated successfully",
      });
      
      fetchData();
    } catch (error) {
      console.error("Error:", error);
      toast.error("Error", {
        description: error.message || "Failed to allocate payment",
        duration: 5000,
      });
    } finally {
      setAllocating(false);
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

  if (!payment) {
    return (
      <div className="px-8 pt-8 pb-12">
        <Card>
          <CardContent className="pt-6">
            <p className="text-center text-gray-500">Payment not found</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const receiptNo = getField(payment, "ReceiptNo", "receiptNo") || "N/A";
  const customerName = getField(payment, "CustomerName", "customerName") || "N/A";
  const paymentDate = getField(payment, "PaymentDate", "paymentDate");
  const method = getField(payment, "Method", "method") || "N/A";
  const amount = getField(payment, "Amount", "amount") || 0;
  const allocated = getField(payment, "Allocated", "allocated") || 0;
  const remaining = getField(payment, "Remaining", "remaining") || amount;

  return (
    <div className="px-8 pt-8 pb-12">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Payment Details</h1>
        <p className="text-gray-600 mt-2">Receipt No: {receiptNo}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        <Card>
          <CardHeader>
            <CardTitle>Payment Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex justify-between">
              <span className="text-gray-600">Customer:</span>
              <span className="font-medium">{customerName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Payment Date:</span>
              <span className="font-medium">{formatDate(paymentDate)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Method:</span>
              <span className="font-medium">{method}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Amount:</span>
              <span className="font-medium">
                {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(amount)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Allocated:</span>
              <span className="font-medium text-green-600">
                {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(allocated)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Remaining:</span>
              <span className="font-medium text-blue-600">
                {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(remaining)}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Existing Allocations</CardTitle>
          </CardHeader>
          <CardContent>
            {allocations.length === 0 ? (
              <p className="text-gray-500 text-center py-4">No allocations yet</p>
            ) : (
              <div className="space-y-2">
                {allocations.map((alloc, index) => {
                  const invoiceNo = alloc.InvoiceNo ?? alloc.invoiceNo ?? "N/A";
                  const amountApplied = alloc.AmountApplied ?? alloc.amountApplied ?? 0;
                  return (
                    <div key={index} className="flex justify-between p-2 bg-gray-50 rounded">
                      <span>{invoiceNo}</span>
                      <span className="font-medium">
                        {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(amountApplied)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {remaining > 0 && invoices.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Allocate to Invoices</CardTitle>
            <CardDescription>
              Allocate remaining payment amount to customer invoices
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Invoice No</TableHead>
                      <TableHead>Grand Total</TableHead>
                      <TableHead>Allocated</TableHead>
                      <TableHead>Amount Due</TableHead>
                      <TableHead>Allocate Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {invoices.map((invoice) => {
                      const invoiceId = getField(invoice, "InvoiceId", "invoiceId");
                      const invoiceNo = getField(invoice, "InvoiceNo", "invoiceNo") || "N/A";
                      const grandTotal = getField(invoice, "GrandTotal", "grandTotal") || 0;
                      const existingAlloc = allocations.find(
                        (a) => (a.InvoiceId ?? a.invoiceId) === invoiceId
                      );
                      const alreadyAllocated = existingAlloc
                        ? (existingAlloc.AmountApplied ?? existingAlloc.amountApplied ?? 0)
                        : 0;
                      const amountDue = grandTotal - alreadyAllocated;
                      const allocationAmount = allocationForm[invoiceId] || 0;

                      return (
                        <TableRow key={invoiceId}>
                          <TableCell className="font-medium">{invoiceNo}</TableCell>
                          <TableCell>
                            {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(grandTotal)}
                          </TableCell>
                          <TableCell>
                            {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(alreadyAllocated)}
                          </TableCell>
                          <TableCell>
                            {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(amountDue)}
                          </TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              min="0"
                              max={Math.min(amountDue, remaining)}
                              step="0.01"
                              value={allocationAmount}
                              onChange={(e) => handleAllocationChange(invoiceId, e.target.value)}
                              placeholder="0"
                              className="w-32"
                            />
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
              <div className="flex justify-end gap-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => router.back()}
                >
                  Back
                </Button>
                <Button
                  onClick={handleAllocate}
                  disabled={allocating}
                >
                  {allocating ? "Allocating..." : "Allocate Payment"}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
