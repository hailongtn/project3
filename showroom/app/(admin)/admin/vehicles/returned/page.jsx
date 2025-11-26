"use client";

import { useEffect, useState } from "react";
import { vehiclesApi } from "@/lib/api";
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
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, RefreshCw, PackageX, AlertCircle, Download, ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

// Get backend URL - same logic as api.js
const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:5000";

export default function ReturnedVehiclesPage() {
  const router = useRouter();
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  useEffect(() => {
    fetchReturnedVehicles();
  }, []);

  const fetchReturnedVehicles = async () => {
    try {
      setLoading(true);
      const data = await vehiclesApi.getAll();
      const allVehicles = Array.isArray(data) ? data : [];
      
      // Filter vehicles with status = "RETURNED"
      const returnedVehicles = allVehicles.filter(
        (v) => (v.Status ?? v.status) === "RETURNED"
      );
      
      // Debug: Log vehicles with images
      returnedVehicles.forEach(v => {
        const images = v.VehicleImages || v.vehicleImages || [];
        if (images.length > 0) {
          console.log(`[Returned Vehicle ${v.VehicleId || v.vehicleId}] Has ${images.length} image(s):`, images);
        }
      });
      
      setVehicles(returnedVehicles);
    } catch (error) {
      console.error("Failed to fetch returned vehicles:", error);
      toast.error("Error", {
        description: error.message || "Failed to load returned vehicles list",
        className: "bg-red-50 border-red-200 text-red-800",
      });
      setVehicles([]);
    } finally {
      setLoading(false);
    }
  };

  const getField = (obj, pascalKey, camelKey) => {
    if (!obj) return null;
    return obj[pascalKey] ?? obj[camelKey] ?? null;
  };

  const formatDate = (dateValue) => {
    if (!dateValue) return "N/A";
    try {
      const date = new Date(dateValue);
      return date.toLocaleDateString("vi-VN", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      });
    } catch {
      return "N/A";
    }
  };

  // Pagination calculations
  const totalPages = Math.ceil(vehicles.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentVehicles = vehicles.slice(startIndex, endIndex);

  // Reset to page 1 when vehicles change
  useEffect(() => {
    const totalPages = Math.ceil(vehicles.length / itemsPerPage);
    if (currentPage > totalPages && totalPages > 0) {
      setCurrentPage(1);
    }
  }, [vehicles.length, currentPage]);

  const handlePageChange = (page) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
      // Scroll to top of table
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Generate page numbers to display
  const getPageNumbers = () => {
    const pages = [];
    const maxVisiblePages = 7; // Show max 7 page numbers
    
    if (totalPages <= maxVisiblePages) {
      // Show all pages if total pages is less than max
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      // Show pages with ellipsis
      if (currentPage <= 4) {
        // Show first pages
        for (let i = 1; i <= 5; i++) {
          pages.push(i);
        }
        pages.push('...');
        pages.push(totalPages);
      } else if (currentPage >= totalPages - 3) {
        // Show last pages
        pages.push(1);
        pages.push('...');
        for (let i = totalPages - 4; i <= totalPages; i++) {
          pages.push(i);
        }
      } else {
        // Show middle pages
        pages.push(1);
        pages.push('...');
        for (let i = currentPage - 1; i <= currentPage + 1; i++) {
          pages.push(i);
        }
        pages.push('...');
        pages.push(totalPages);
      }
    }
    
    return pages;
  };

  // Function export CSV
  const exportToCSV = () => {
    if (vehicles.length === 0) {
      toast.warning("No data to export", {
        className: "bg-yellow-50 border-yellow-200 text-yellow-800",
      });
      return;
    }

    try {
      // Create CSV headers
      const headers = [
        "ID",
        "VIN",
        "Engine No",
        "Brand",
        "Model",
        "Color",
        "Year",
        "Warehouse",
        "Status"
      ];

      // Create CSV data
      const rows = vehicles.map((vehicle) => {
        const vehicleId = getField(vehicle, "VehicleId", "vehicleId");
        const vin = getField(vehicle, "Vin", "vin") || "";
        const engineNo = getField(vehicle, "EngineNo", "engineNo") || "";
        const modelName = getField(vehicle, "ModelName", "modelName") || "";
        const brandName = getField(vehicle, "BrandName", "brandName") || "";
        const color = getField(vehicle, "Color", "color") || "";
        const year = getField(vehicle, "Year", "year") || "";
        const warehouseName = getField(vehicle, "WarehouseName", "warehouseName") || "";
        const status = getField(vehicle, "Status", "status") || "RETURNED";

        return [
          vehicleId,
          vin,
          engineNo,
          brandName,
          modelName,
          color,
          year,
          warehouseName,
          status
        ];
      });

      // Create CSV content with BOM for proper UTF-8 encoding
      const csvContent = [
        "\uFEFF" + headers.join(","), // BOM for UTF-8
        ...rows.map(row => 
          row.map(cell => {
            // Escape commas and quotes in cell
            const cellStr = String(cell || "");
            if (cellStr.includes(",") || cellStr.includes('"') || cellStr.includes("\n")) {
              return `"${cellStr.replace(/"/g, '""')}"`;
            }
            return cellStr;
          }).join(",")
        )
      ].join("\n");

      // Create blob and download
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const link = document.createElement("a");
      const url = URL.createObjectURL(blob);
      
      const now = new Date();
      const dateStr = now.toISOString().split("T")[0];
      const fileName = `returned-vehicles_${dateStr}.csv`;
      
      link.setAttribute("href", url);
      link.setAttribute("download", fileName);
      link.style.visibility = "hidden";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      toast.success("Export successful", {
        description: `Exported ${vehicles.length} returned vehicles`,
        className: "bg-green-50 border-green-200 text-green-800",
      });
    } catch (error) {
      console.error("Export error:", error);
      toast.error("Error", {
        description: "Failed to export file. Please try again.",
        className: "bg-red-50 border-red-200 text-red-800",
      });
    }
  };

  if (loading) {
    return (
      <div className="px-8 pt-8 pb-12">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-600"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="px-8 pt-8 pb-12">
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => router.back()}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-2">
              <PackageX className="h-8 w-8 text-red-500" />
              Returned Vehicles
            </h1>
            <p className="text-gray-600 mt-2">
              Manage vehicles that failed inspection and were returned to suppliers
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {vehicles.length > 0 && (
            <Button 
              onClick={exportToCSV} 
              variant="outline" 
              size="sm"
              className="h-9"
            >
              <Download className="h-4 w-4 mr-2" />
              Export CSV
            </Button>
          )}
          <Button onClick={fetchReturnedVehicles} variant="outline">
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
          <Link href="/admin/vehicles">
            <Button variant="outline">
              View All Vehicles
            </Button>
          </Link>
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-red-500" />
              Returned Vehicles ({vehicles.length})
            </CardTitle>
            <div className="flex items-center gap-4">
              {vehicles.length > 0 && (
                <div className="text-sm text-gray-600">
                  Showing {vehicles.length === 0 ? 0 : startIndex + 1} to {Math.min(endIndex, vehicles.length)} of {vehicles.length} vehicles
                </div>
              )}
              {vehicles.length > 0 && (
                <div className="flex items-center gap-2">
                  <Button 
                    onClick={exportToCSV} 
                    variant="ghost" 
                    size="sm"
                    className="h-8 px-2"
                    title="Export list to CSV file"
                  >
                    <Download className="h-4 w-4 text-gray-600" />
                  </Button>
                  <Badge variant="destructive" className="text-sm">
                    {vehicles.length} vehicles
                  </Badge>
                </div>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Image</TableHead>
                  <TableHead>ID</TableHead>
                  <TableHead>VIN</TableHead>
                  <TableHead>Engine No</TableHead>
                  <TableHead>Brand/Model</TableHead>
                  <TableHead>Color</TableHead>
                  <TableHead>Year</TableHead>
                  <TableHead>Warehouse</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {vehicles.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center py-12 text-gray-500">
                      <div className="flex flex-col items-center gap-2">
                        <PackageX className="h-12 w-12 text-gray-300" />
                        <p className="text-lg font-medium">No returned vehicles</p>
                        <p className="text-sm">All vehicles passed inspection</p>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  currentVehicles.map((vehicle) => {
                    const vehicleId = getField(vehicle, "VehicleId", "vehicleId");
                    const vin = getField(vehicle, "Vin", "vin") || "N/A";
                    const engineNo = getField(vehicle, "EngineNo", "engineNo") || "N/A";
                    const modelName = getField(vehicle, "ModelName", "modelName") || "N/A";
                    const brandName = getField(vehicle, "BrandName", "brandName") || "";
                    const color = getField(vehicle, "Color", "color") || "N/A";
                    const year = getField(vehicle, "Year", "year") || "N/A";
                    const warehouseName = getField(vehicle, "WarehouseName", "warehouseName") || "N/A";
                    const status = getField(vehicle, "Status", "status") || "RETURNED";
                    
                    // Get first image
                    const images = getField(vehicle, "VehicleImages", "vehicleImages") || [];
                    const firstImage = Array.isArray(images) && images.length > 0
                      ? (images[0].Url ?? images[0].url ?? null)
                      : null;
                    
                    // Build image URL (handle both relative and absolute URLs)
                    const imageUrl = firstImage 
                      ? (firstImage.startsWith('http') 
                          ? firstImage 
                          : `${BACKEND_URL}${firstImage.startsWith('/') ? firstImage : '/' + firstImage}`)
                      : null;

                    return (
                      <TableRow key={vehicleId} className="hover:bg-red-50/50 transition-colors">
                        <TableCell>
                          {imageUrl ? (
                            <>
                              <img
                                src={imageUrl}
                                alt={`Vehicle ${vehicleId}`}
                                className="w-16 h-16 object-cover rounded border"
                                onError={(e) => {
                                  console.error(`[Vehicle ${vehicleId}] Failed to load image: ${imageUrl}`, e);
                                  e.target.style.display = 'none';
                                  const fallback = e.target.nextElementSibling;
                                  if (fallback) {
                                    fallback.style.display = 'flex';
                                  }
                                }}
                                onLoad={() => {
                                  console.log(`[Vehicle ${vehicleId}] Image loaded successfully: ${imageUrl}`);
                                }}
                              />
                              <div 
                                className="w-16 h-16 bg-gray-200 rounded flex items-center justify-center text-xs text-gray-400 hidden"
                              >
                                No Image
                              </div>
                            </>
                          ) : (
                            <div className="w-16 h-16 bg-gray-200 rounded flex items-center justify-center text-xs text-gray-400">
                              No Image
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="font-medium">{vehicleId}</TableCell>
                        <TableCell className="font-mono text-sm">{vin}</TableCell>
                        <TableCell className="font-mono text-sm">{engineNo}</TableCell>
                        <TableCell>
                          <div>
                            {brandName && (
                              <div className="font-medium text-sm">{brandName}</div>
                            )}
                            <div className="text-sm text-gray-600">{modelName}</div>
                          </div>
                        </TableCell>
                        <TableCell>{color}</TableCell>
                        <TableCell>{year}</TableCell>
                        <TableCell>{warehouseName}</TableCell>
                        <TableCell>
                          <Badge variant="destructive" className="font-medium">
                            {status}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>

          {/* Pagination */}
          {vehicles.length > 0 && totalPages > 1 && (
            <div className="flex items-center justify-between mt-4 pt-4 border-t">
              <div className="text-sm text-gray-600">
                Page {currentPage} of {totalPages}
              </div>
              
              <div className="flex items-center gap-2">
                {/* Previous Button */}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={currentPage === 1}
                  className="flex items-center gap-1"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </Button>

                {/* Page Numbers */}
                <div className="flex items-center gap-1">
                  {getPageNumbers().map((page, index) => {
                    if (page === '...') {
                      return (
                        <span key={`ellipsis-${index}`} className="px-2 text-gray-400">
                          ...
                        </span>
                      );
                    }
                    
                    return (
                      <Button
                        key={page}
                        variant={currentPage === page ? "default" : "outline"}
                        size="sm"
                        onClick={() => handlePageChange(page)}
                        className="min-w-[40px]"
                      >
                        {page}
                      </Button>
                    );
                  })}
                </div>

                {/* Next Button */}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={currentPage === totalPages}
                  className="flex items-center gap-1"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {vehicles.length > 0 && (
        <Card className="mt-6 border-red-200 bg-red-50/30">
          <CardContent className="pt-6">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-red-600 mt-0.5" />
              <div className="text-sm text-gray-700">
                <p className="font-medium text-red-900 mb-1">Note:</p>
                <ul className="list-disc list-inside space-y-1 text-gray-600">
                  <li>Vehicles in this list have been marked as RETURNED after failing inspection</li>
                  <li>Returned vehicles will have a Goods Return created and be sent back to suppliers</li>
                  <li>RETURNED status cannot be changed directly from this list</li>
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

