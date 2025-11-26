"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ShoppingBag, Search, UserCheck, FileText } from "lucide-react";

export default function SalesPage() {
  return (
    <div className="px-8 pt-8 pb-12">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Sales Management</h1>
        <p className="text-gray-600 mt-2">Manage sales orders and customer interactions</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Link href="/admin/sales/orders">
          <Card className="hover:shadow-lg transition-shadow cursor-pointer">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShoppingBag className="h-5 w-5" />
                Sales Orders
              </CardTitle>
              <CardDescription>
                View and manage sales orders
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="outline" className="w-full">
                View Sales Orders
              </Button>
            </CardContent>
          </Card>
        </Link>

        <Link href="/admin/sales/orders/create">
          <Card className="hover:shadow-lg transition-shadow cursor-pointer">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Create Sales Order
              </CardTitle>
              <CardDescription>
                Create new sales orders for customers
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="outline" className="w-full">
                Create Sales Order
              </Button>
            </CardContent>
          </Card>
        </Link>

        <Link href="/admin/sales/search">
          <Card className="hover:shadow-lg transition-shadow cursor-pointer">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Search className="h-5 w-5" />
                Search
              </CardTitle>
              <CardDescription>
                Search for vehicles and customers
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="outline" className="w-full">
                Search
              </Button>
            </CardContent>
          </Card>
        </Link>

        <Link href="/admin/sales/assign">
          <Card className="hover:shadow-lg transition-shadow cursor-pointer">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UserCheck className="h-5 w-5" />
                Assign Salesperson
              </CardTitle>
              <CardDescription>
                Assign salespersons to customers
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="outline" className="w-full">
                Assign Salesperson
              </Button>
            </CardContent>
          </Card>
        </Link>
      </div>
    </div>
  );
}
