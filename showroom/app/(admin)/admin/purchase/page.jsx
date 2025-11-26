"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ShoppingCart, FileText, Package } from "lucide-react";

export default function PurchasePage() {
  return (
    <div className="px-8 pt-8 pb-12">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Purchase Management</h1>
        <p className="text-gray-600 mt-2">Manage purchase orders and goods receipts</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <Link href="/admin/purchase/orders">
          <Card className="hover:shadow-lg transition-shadow cursor-pointer">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Purchase Orders
              </CardTitle>
              <CardDescription>
                Create and manage purchase orders from suppliers
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="outline" className="w-full">
                View Purchase Orders
              </Button>
            </CardContent>
          </Card>
        </Link>

        <Link href="/admin/purchase/goods-receipt">
          <Card className="hover:shadow-lg transition-shadow cursor-pointer">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Package className="h-5 w-5" />
                Create Goods Receipt
              </CardTitle>
              <CardDescription>
                Create a new goods receipt for vehicles
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="outline" className="w-full">
                Create GR
              </Button>
            </CardContent>
          </Card>
        </Link>

        <Link href="/admin/purchase/goods-receipt/list">
          <Card className="hover:shadow-lg transition-shadow cursor-pointer">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Package className="h-5 w-5" />
                Goods Receipt List
              </CardTitle>
              <CardDescription>
                View and manage goods receipts
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="outline" className="w-full">
                View List
              </Button>
            </CardContent>
          </Card>
        </Link>
      </div>
    </div>
  );
}
