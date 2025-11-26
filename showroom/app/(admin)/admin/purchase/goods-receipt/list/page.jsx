"use client";

import { useEffect, useState } from "react";
import { goodsReceiptsApi } from "@/lib/api";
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
import { Plus, Eye } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

export default function GoodsReceiptListPage() {
  const [goodsReceipts, setGoodsReceipts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchGoodsReceipts();
  }, []);

  const fetchGoodsReceipts = async () => {
    try {
      setLoading(true);
      const data = await goodsReceiptsApi.getAll();
      setGoodsReceipts(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Failed to fetch goods receipts:", error);
      toast.error("Error", {
        description: error.message || "Failed to fetch goods receipts",
      });
      setGoodsReceipts([]);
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
          <h1 className="text-3xl font-bold text-gray-900">Goods Receipts</h1>
          <p className="text-gray-600 mt-2">View and manage goods receipts</p>
        </div>
        <Link href="/admin/purchase/goods-receipt">
          <Button>
            <Plus className="h-4 w-4 mr-2" />
            Create Goods Receipt
          </Button>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Goods Receipts List</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>GR No</TableHead>
                  <TableHead>PO No</TableHead>
                  <TableHead>Receipt Date</TableHead>
                  <TableHead>Warehouse ID</TableHead>
                  <TableHead>Vehicles</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {goodsReceipts.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-gray-500">
                      No goods receipts found
                    </TableCell>
                  </TableRow>
                ) : (
                  goodsReceipts.map((gr) => {
                    const grId = getField(gr, "GrId", "grId");
                    const grNo = getField(gr, "GrNo", "grNo") || "N/A";
                    const poId = getField(gr, "PoId", "poId");
                    const receiptDate = getField(gr, "ReceiptDate", "receiptDate");
                    const warehouseId = getField(gr, "WarehouseId", "warehouseId") || "N/A";
                    const items = getField(gr, "Items", "items") || [];

                    return (
                      <TableRow key={grId}>
                        <TableCell className="font-medium">{grNo}</TableCell>
                        <TableCell>{poId ? `PO-${poId}` : "N/A"}</TableCell>
                        <TableCell>{formatDate(receiptDate)}</TableCell>
                        <TableCell>{warehouseId}</TableCell>
                        <TableCell>
                          {Array.isArray(items) ? (
                            <div className="space-y-1">
                              <span className="font-medium">{items.length} vehicles</span>
                              <div className="text-xs text-gray-500">
                                {items.slice(0, 2).map((item, idx) => {
                                  const vin = getField(item, "Vin", "vin") || "N/A";
                                  const engineNo = getField(item, "EngineNo", "engineNo") || "N/A";
                                  return (
                                    <div key={idx}>
                                      VIN: {vin} | Engine: {engineNo}
                                    </div>
                                  );
                                })}
                                {items.length > 2 && (
                                  <div>... and {items.length - 2} more</div>
                                )}
                              </div>
                            </div>
                          ) : (
                            "0 vehicles"
                          )}
                        </TableCell>
                        <TableCell>
                          {grId && (
                            <Link href={`/admin/purchase/goods-receipt/${grId}`}>
                              <Button variant="outline" size="sm">
                                <Eye className="h-4 w-4 mr-1" />
                                View
                              </Button>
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







