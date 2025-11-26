"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FileText, Users, Package, Car, List, Clock } from "lucide-react";

export default function ReportsPage() {
  return (
    <div className="px-8 pt-8 pb-12">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Reports</h1>
        <p className="text-gray-600 mt-2">View and generate various reports</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <Link href="/admin/reports/stock">
          <Card className="hover:shadow-lg transition-shadow cursor-pointer">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Package className="h-5 w-5" />
                Stock Report
              </CardTitle>
              <CardDescription>
                View inventory and stock levels
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="outline" className="w-full">
                View Report
              </Button>
            </CardContent>
          </Card>
        </Link>

        <Link href="/admin/reports/customer">
          <Card className="hover:shadow-lg transition-shadow cursor-pointer">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                Customer Report
              </CardTitle>
              <CardDescription>
                View customer information and statistics
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="outline" className="w-full">
                View Report
              </Button>
            </CardContent>
          </Card>
        </Link>

        <Link href="/admin/reports/vehicle-master">
          <Card className="hover:shadow-lg transition-shadow cursor-pointer">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Car className="h-5 w-5" />
                Vehicle Master Report
              </CardTitle>
              <CardDescription>
                View vehicle master data
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="outline" className="w-full">
                View Report
              </Button>
            </CardContent>
          </Card>
        </Link>

        <Link href="/admin/reports/allotment">
          <Card className="hover:shadow-lg transition-shadow cursor-pointer">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <List className="h-5 w-5" />
                Allotment Report
              </CardTitle>
              <CardDescription>
                View vehicle allotment information
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="outline" className="w-full">
                View Report
              </Button>
            </CardContent>
          </Card>
        </Link>

        <Link href="/admin/reports/waiting-list">
          <Card className="hover:shadow-lg transition-shadow cursor-pointer">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                Waiting List Report
              </CardTitle>
              <CardDescription>
                View waiting list for vehicles
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="outline" className="w-full">
                View Report
              </Button>
            </CardContent>
          </Card>
        </Link>
      </div>
    </div>
  );
}
