"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { goodsReceiptsApi } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

export default function GoodsReceiptDetailPage() {
  const params = useParams();
  const grId = params?.id;
  const [goodsReceipt, setGoodsReceipt] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (grId) {
      fetchGoodsReceipt();
    }
  }, [grId]);

  const fetchGoodsReceipt = async () => {
    try {
      setLoading(true);
      const data = await goodsReceiptsApi.getById(grId);
      setGoodsReceipt(data);
    } catch (error) {
      console.error("Failed to fetch goods receipt:", error);
      toast.error("Error", {
        description: error.message || "Failed to load goods receipt",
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

  if (loading) {
    return (
      <div className="px-8 pt-8 pb-12">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        </div>
      </div>
    );
  }

  if (!goodsReceipt) {
    return (
      <div className="px-8 pt-8 pb-12">
        <Card>
          <CardContent className="pt-6">
            <p className="text-center text-gray-500">Goods receipt not found</p>
            <Link href="/admin/purchase/goods-receipt/list">
              <Button variant="outline" className="mt-4">
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to List
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const grNo = getField(goodsReceipt, "GrNo", "grNo") || "N/A";
  const poId = getField(goodsReceipt, "PoId", "poId");
  const receiptDate = getField(goodsReceipt, "ReceiptDate", "receiptDate");
  const warehouseId = getField(goodsReceipt, "WarehouseId", "warehouseId") || "N/A";
  const items = getField(goodsReceipt, "Items", "items") || [];

  return (
    <div className="px-8 pt-8 pb-12">
      <div className="mb-6 flex items-center gap-4">
        <Link href="/admin/purchase/goods-receipt/list">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Goods Receipt Details</h1>
          <p className="text-gray-600 mt-2">GR No: {grNo}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        <Card>
          <CardHeader>
            <CardTitle>Goods Receipt Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex justify-between">
              <span className="text-gray-600">GR No:</span>
              <span className="font-medium">{grNo}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">PO ID:</span>
              <span className="font-medium">{poId ? `PO-${poId}` : "N/A"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Receipt Date:</span>
              <span className="font-medium">{formatDate(receiptDate)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Warehouse ID:</span>
              <span className="font-medium">{warehouseId}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Total Vehicles:</span>
              <span className="font-medium">{items.length}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Vehicles Received</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>VIN (Identification Number)</TableHead>
                  <TableHead>Engine No (External Number)</TableHead>
                  <TableHead>Landed Cost</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} className="text-center py-4 text-gray-500">
                      No vehicles found
                    </TableCell>
                  </TableRow>
                ) : (
                  items.map((item) => {
                    const vin = getField(item, "Vin", "vin") || "N/A";
                    const engineNo = getField(item, "EngineNo", "engineNo") || "N/A";
                    const landedCost = getField(item, "LandedCost", "landedCost") || 0;
                    return (
                      <TableRow key={getField(item, "GrItemId", "grItemId")}>
                        <TableCell className="font-mono font-medium">{vin}</TableCell>
                        <TableCell className="font-mono">{engineNo}</TableCell>
                        <TableCell>
                          {typeof landedCost === "number" && !isNaN(landedCost)
                            ? new Intl.NumberFormat("vi-VN", {
                                style: "currency",
                                currency: "VND",
                              }).format(landedCost)
                            : "N/A"}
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






