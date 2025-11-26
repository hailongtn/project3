"use client";

import { useEffect, useState } from "react";
import { paymentsApi } from "@/lib/api";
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
import { Plus } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

export default function PaymentsPage() {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchPayments();
  }, []);

  const fetchPayments = async () => {
    try {
      setLoading(true);
      const data = await paymentsApi.getAll();
      setPayments(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Failed to fetch payments:", error);
      toast.error("Error", {
        description: error.message || "Failed to fetch payments",
      });
      setPayments([]);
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
          <h1 className="text-3xl font-bold text-gray-900">Payments</h1>
          <p className="text-gray-600 mt-2">Manage payment records</p>
        </div>
        <Link href="/admin/billing/payments/create">
          <Button>
            <Plus className="h-4 w-4 mr-2" />
            Create Payment
          </Button>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Payments List</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Receipt No</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Payment Date</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Allocated</TableHead>
                  <TableHead>Remaining</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payments.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-gray-500">
                      No payments found
                    </TableCell>
                  </TableRow>
                ) : (
                  payments.map((payment) => {
                    const paymentId = getField(payment, "PaymentId", "paymentId");
                    const receiptNo = getField(payment, "ReceiptNo", "receiptNo") || "N/A";
                    const customerName = getField(payment, "CustomerName", "customerName") || "N/A";
                    const paymentDate = getField(payment, "PaymentDate", "paymentDate");
                    const method = getField(payment, "Method", "method") || "N/A";
                    const amount = getField(payment, "Amount", "amount") || 0;
                    const allocated = getField(payment, "Allocated", "allocated") || 0;
                    const remaining = getField(payment, "Remaining", "remaining") || amount;

                    return (
                      <TableRow key={paymentId}>
                        <TableCell className="font-medium">{receiptNo}</TableCell>
                        <TableCell>{customerName}</TableCell>
                        <TableCell>{formatDate(paymentDate)}</TableCell>
                        <TableCell>{method}</TableCell>
                        <TableCell>
                          {typeof amount === "number" && !isNaN(amount)
                            ? new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(amount)
                            : "N/A"}
                        </TableCell>
                        <TableCell>
                          {typeof allocated === "number" && !isNaN(allocated)
                            ? new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(allocated)
                            : "N/A"}
                        </TableCell>
                        <TableCell>
                          {typeof remaining === "number" && !isNaN(remaining)
                            ? new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(remaining)
                            : "N/A"}
                        </TableCell>
                        <TableCell>
                          {paymentId && (
                            <Link href={`/admin/billing/payments/${paymentId}`}>
                              <Button variant="outline" size="sm">View</Button>
                            </Link>
                          )}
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
    </div>
  );
}
