"use client";

import { useEffect, useState } from "react";
import { vehiclesApi } from "@/lib/api";
import { Button } from "@/components/ui/button";

// Get backend URL - same logic as api.js
const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:5000";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, PackageX, ChevronLeft, ChevronRight, Filter, X, Search, Star } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

export default function VehiclesPage() {
  const [vehicles, setVehicles] = useState([]);
  const [allVehicles, setAllVehicles] = useState([]); // Lưu tất cả vehicles gốc
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  // Filter states - use "all" instead of empty string
  const [selectedModel, setSelectedModel] = useState("all");
  const [selectedColor, setSelectedColor] = useState("all");
  const [selectedBodyType, setSelectedBodyType] = useState("all");
  const [selectedTransmission, setSelectedTransmission] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [updatingFeatured, setUpdatingFeatured] = useState({});

  useEffect(() => {
    fetchVehicles();
  }, []);

  const fetchVehicles = async () => {
    try {
      setLoading(true);
      const data = await vehiclesApi.getAll();
      const allVehicles = Array.isArray(data) ? data : [];
      
      // Debug: Log vehicles with images
      allVehicles.forEach(v => {
        const images = v.VehicleImages || v.vehicleImages || [];
        if (images.length > 0) {
          console.log(`[Vehicle ${v.VehicleId || v.vehicleId}] Has ${images.length} image(s):`, images);
        }
      });
      
      // Lọc bỏ các xe có status = "RETURNED" vì đã có trang riêng
      const activeVehicles = allVehicles.filter(
        (v) => (v.Status ?? v.status) !== "RETURNED"
      );
      
      setAllVehicles(activeVehicles);
      setVehicles(activeVehicles);
    } catch (error) {
      console.error("Failed to fetch vehicles:", error);
      toast.error("Error", {
        description: error.message || "Failed to fetch vehicles",
      });
      setAllVehicles([]);
      setVehicles([]);
    } finally {
      setLoading(false);
    }
  };

  const getField = (obj, pascalKey, camelKey) => {
    if (!obj) return null;
    return obj[pascalKey] ?? obj[camelKey] ?? null;
  };

  // Extract unique models từ vehicles
  const getUniqueModels = () => {
    const models = new Map();
    allVehicles.forEach((v) => {
      const modelName = getField(v, "ModelName", "modelName");
      const modelId = getField(v, "ModelId", "modelId");
      if (modelName && modelId) {
        // Use ModelId as key to avoid duplicates
        if (!models.has(modelId)) {
          models.set(modelId, { id: modelId, name: modelName });
        }
      }
    });
    return Array.from(models.values()).sort((a, b) => a.name.localeCompare(b.name));
  };

  // Extract unique colors từ vehicles
  const getUniqueColors = () => {
    const colors = new Set();
    allVehicles.forEach((v) => {
      const color = getField(v, "Color", "color");
      if (color && color.trim() !== "" && color !== "N/A") {
        colors.add(color.trim());
      }
    });
    return Array.from(colors).sort();
  };

  // Extract unique body types từ vehicles
  const getUniqueBodyTypes = () => {
    const bodyTypes = new Set();
    allVehicles.forEach((v) => {
      const bodyType = getField(v, "BodyType", "bodyType");
      if (bodyType && bodyType.trim() !== "" && bodyType !== "N/A") {
        bodyTypes.add(bodyType.trim());
      }
    });
    return Array.from(bodyTypes).sort();
  };

  // Extract unique transmissions từ vehicles
  const getUniqueTransmissions = () => {
    const transmissions = new Set();
    allVehicles.forEach((v) => {
      const transmission = getField(v, "Transmission", "transmission");
      if (transmission && transmission.trim() !== "" && transmission !== "N/A") {
        transmissions.add(transmission.trim());
      }
    });
    return Array.from(transmissions).sort();
  };

  // Apply filters and search
  useEffect(() => {
    let filtered = [...allVehicles];

    // Filter by Model
    if (selectedModel && selectedModel !== "all") {
      filtered = filtered.filter((v) => {
        const modelId = getField(v, "ModelId", "modelId");
        return modelId?.toString() === selectedModel;
      });
    }

    // Filter by Color
    if (selectedColor && selectedColor !== "all") {
      filtered = filtered.filter((v) => {
        const color = getField(v, "Color", "color") || "";
        return color.trim().toLowerCase() === selectedColor.toLowerCase();
      });
    }

    // Filter by Body Type
    if (selectedBodyType && selectedBodyType !== "all") {
      filtered = filtered.filter((v) => {
        const bodyType = getField(v, "BodyType", "bodyType") || "";
        return bodyType.trim().toLowerCase() === selectedBodyType.toLowerCase();
      });
    }

    // Filter by Transmission
    if (selectedTransmission && selectedTransmission !== "all") {
      filtered = filtered.filter((v) => {
        const transmission = getField(v, "Transmission", "transmission") || "";
        return transmission.trim().toLowerCase() === selectedTransmission.toLowerCase();
      });
    }

    // Search filter - chỉ search theo VIN và EngineNo
    if (searchQuery.trim()) {
      const query = searchQuery.trim().toLowerCase();
      filtered = filtered.filter((v) => {
        const vin = (getField(v, "Vin", "vin") || "").toLowerCase();
        const engineNo = (getField(v, "EngineNo", "engineNo") || "").toLowerCase();
        
        return vin.includes(query) || engineNo.includes(query);
      });
    }

    setVehicles(filtered);
    setCurrentPage(1); // Reset về trang 1 khi filter thay đổi
  }, [selectedModel, selectedColor, selectedBodyType, selectedTransmission, searchQuery, allVehicles]);

  // Clear filters
  const handleClearFilters = () => {
    setSelectedModel("all");
    setSelectedColor("all");
    setSelectedBodyType("all");
    setSelectedTransmission("all");
    setSearchQuery("");
  };

  const getStatusColor = (status) => {
    const colors = {
      IN_STOCK: "bg-green-100 text-green-800",
      ALLOCATED: "bg-yellow-100 text-yellow-800",
      SOLD: "bg-blue-100 text-blue-800",
      UNDER_INSPECTION: "bg-purple-100 text-purple-800",
      RETURNED: "bg-red-100 text-red-800",
    };
    return colors[status] || "bg-gray-100 text-gray-800";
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

  const handleToggleFeatured = async (vehicleId, currentStatus) => {
    const newStatus = !currentStatus;
    
    // Kiểm tra giới hạn 3 xe
    if (newStatus) {
      const featuredCount = vehicles.filter(
        (v) => getField(v, "IsFeatured", "isFeatured") === true
      ).length;
      
      if (featuredCount >= 3) {
        toast.error("Limit Reached", {
          description: "Maximum 3 vehicles can be featured. Please unfeature another vehicle first.",
        });
        return;
      }
    }

    setUpdatingFeatured((prev) => ({ ...prev, [vehicleId]: true }));

    try {
      await vehiclesApi.toggleFeatured(vehicleId, newStatus);
      
      // Update local state
      setVehicles((prev) =>
        prev.map((v) => {
          const id = getField(v, "VehicleId", "vehicleId");
          if (id === vehicleId) {
            return { ...v, IsFeatured: newStatus, isFeatured: newStatus };
          }
          return v;
        })
      );
      
      setAllVehicles((prev) =>
        prev.map((v) => {
          const id = getField(v, "VehicleId", "vehicleId");
          if (id === vehicleId) {
            return { ...v, IsFeatured: newStatus, isFeatured: newStatus };
          }
          return v;
        })
      );

      toast.success("Success", {
        description: newStatus ? "Vehicle featured successfully" : "Vehicle unfeatured successfully",
      });
    } catch (error) {
      console.error("Failed to toggle featured:", error);
      toast.error("Error", {
        description: error.message || "Failed to update featured status",
      });
    } finally {
      setUpdatingFeatured((prev) => ({ ...prev, [vehicleId]: false }));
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
          <h1 className="text-3xl font-bold text-gray-900">Vehicles</h1>
          <p className="text-gray-600 mt-2">Manage vehicle inventory</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/admin/vehicles/returned">
            <Button variant="outline" className="text-red-600 hover:text-red-700 hover:bg-red-50">
              <PackageX className="h-4 w-4 mr-2" />
              Returned Vehicles
            </Button>
          </Link>
          <Link href="/admin/vehicles/create">
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Add Vehicle
            </Button>
          </Link>
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Vehicle List</CardTitle>
            <div className="text-sm text-gray-600">
              Showing {vehicles.length === 0 ? 0 : startIndex + 1} to {Math.min(endIndex, vehicles.length)} of {vehicles.length} vehicles
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {/* Search and Filter Section */}
          <div className="mb-6 pb-6 border-b">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              {/* Search Bar - Left Side */}
              <div className="flex-1 min-w-[300px] max-w-md">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    type="text"
                    placeholder="Search..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>

              {/* Filters - Right Side */}
              <div className="flex items-center gap-3 flex-wrap ml-auto">
                <div className="flex items-center gap-2">
                  <Filter className="h-4 w-4 text-gray-500" />
                  <span className="text-sm font-medium text-gray-700">Filter:</span>
                </div>
                
                {/* Model Filter */}
                <div className="w-[180px]">
                  <Select value={selectedModel} onValueChange={setSelectedModel}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="All Models" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Models</SelectItem>
                      {getUniqueModels().map((model) => (
                        <SelectItem key={model.id} value={model.id.toString()}>
                          {model.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Color Filter */}
                <div className="w-[180px]">
                  <Select value={selectedColor} onValueChange={setSelectedColor}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="All Colors" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Colors</SelectItem>
                      {getUniqueColors().map((color) => (
                        <SelectItem key={color} value={color}>
                          {color}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Body Type Filter */}
                <div className="w-[180px]">
                  <Select value={selectedBodyType} onValueChange={setSelectedBodyType}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="All Body Types" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Body Types</SelectItem>
                      {getUniqueBodyTypes().map((bodyType) => (
                        <SelectItem key={bodyType} value={bodyType}>
                          {bodyType}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Transmission Filter */}
                <div className="w-[180px]">
                  <Select value={selectedTransmission} onValueChange={setSelectedTransmission}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="All Transmissions" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Transmissions</SelectItem>
                      {getUniqueTransmissions().map((transmission) => (
                        <SelectItem key={transmission} value={transmission}>
                          {transmission}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Clear Filters Button */}
                {(selectedModel !== "all" || selectedColor !== "all" || selectedBodyType !== "all" || selectedTransmission !== "all" || searchQuery.trim()) && (
                  <Button
                    variant="outline"
                    onClick={handleClearFilters}
                    className="flex items-center gap-2"
                  >
                    <X className="h-4 w-4" />
                    Clear
                  </Button>
                )}
              </div>
            </div>
          </div>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Image</TableHead>
                  <TableHead>Vehicle ID</TableHead>
                  <TableHead>VIN</TableHead>
                  <TableHead>Engine No</TableHead>
                  <TableHead>Model</TableHead>
                  <TableHead>Color</TableHead>
                  <TableHead>Year</TableHead>
                  <TableHead>Mileage</TableHead>
                  <TableHead>Body Type</TableHead>
                  <TableHead>Transmission</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Featured</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {vehicles.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={12} className="text-center py-8 text-gray-500">
                      No vehicles found
                    </TableCell>
                  </TableRow>
                ) : (
                  currentVehicles.map((vehicle) => {
                    const vehicleId = getField(vehicle, "VehicleId", "vehicleId");
                    const vin = getField(vehicle, "Vin", "vin") || "N/A";
                    const engineNo = getField(vehicle, "EngineNo", "engineNo") || "N/A";
                    const modelName = getField(vehicle, "ModelName", "modelName") || "N/A";
                    const color = getField(vehicle, "Color", "color") || "N/A";
                    const year = getField(vehicle, "Year", "year") || "N/A";
                    const mileage = getField(vehicle, "Mileage", "mileage");
                    const bodyType = getField(vehicle, "BodyType", "bodyType") || "N/A";
                    const transmission = getField(vehicle, "Transmission", "transmission") || "N/A";
                    const status = getField(vehicle, "Status", "status") || "N/A";
                    const isFeatured = getField(vehicle, "IsFeatured", "isFeatured") || false;
                    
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
                    
                    // Debug logging
                    if (firstImage && !imageUrl) {
                      console.warn(`[Vehicle ${vehicleId}] Could not build image URL from:`, firstImage);
                    }

                    return (
                      <TableRow key={vehicleId}>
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
                        <TableCell>{vin}</TableCell>
                        <TableCell>{engineNo}</TableCell>
                        <TableCell>{modelName}</TableCell>
                        <TableCell>{color}</TableCell>
                        <TableCell>{year}</TableCell>
                        <TableCell>{mileage !== null && mileage !== undefined ? `${mileage.toLocaleString()} km` : "N/A"}</TableCell>
                        <TableCell>{bodyType}</TableCell>
                        <TableCell>{transmission}</TableCell>
                        <TableCell>
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(status)}`}>
                            {status}
                          </span>
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleToggleFeatured(vehicleId, isFeatured)}
                            disabled={updatingFeatured[vehicleId]}
                            className={`hover:bg-yellow-50 ${
                              isFeatured ? "text-yellow-500" : "text-gray-400"
                            }`}
                            title={isFeatured ? "Click to unfeature" : "Click to feature"}
                          >
                            <Star
                              className={`h-5 w-5 ${
                                isFeatured ? "fill-current" : ""
                              }`}
                            />
                          </Button>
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
    </div>
  );
}
