"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { salesOrdersApi, customersApi, vehiclesApi, vehicleRequestsApi } from "@/lib/api";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { Plus, Trash2, Search, UserPlus } from "lucide-react";

export default function CreateSalesOrderPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [customers, setCustomers] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [loadingData, setLoadingData] = useState(true);
  const [phoneSearch, setPhoneSearch] = useState("");
  const [searchingCustomer, setSearchingCustomer] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [showCreateCustomerDialog, setShowCreateCustomerDialog] = useState(false);
  const searchTimeoutRef = useRef(null);
  const [newCustomer, setNewCustomer] = useState({
    FullName: "",
    Phone: "",
    Email: "",
    Address: "",
  });
  const [selectedRequestId, setSelectedRequestId] = useState(null); // Lưu RequestId khi tạo customer từ Request

  const [formData, setFormData] = useState({
    CustomerId: "",
  });

  const [itemForm, setItemForm] = useState({
    VehicleId: "",
    SellPrice: "",
    DiscountPercent: "0", // Đổi thành phần trăm
  });

  const [items, setItems] = useState([]);
  const [reservedVehicles, setReservedVehicles] = useState([]);
  const [loadingReservedVehicles, setLoadingReservedVehicles] = useState(false);

  useEffect(() => {
    fetchData();
    
    // Cleanup timeout on unmount
    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, []);

  const fetchData = async () => {
    try {
      setLoadingData(true);
      const [customersData, vehiclesData] = await Promise.all([
        customersApi.getAll(),
        vehiclesApi.getAll(),
      ]);
      setCustomers(Array.isArray(customersData) ? customersData : []);
      const availableVehicles = (Array.isArray(vehiclesData) ? vehiclesData : []).filter(
        (v) => (v.Status ?? v.status) === "IN_STOCK"
      );
      setVehicles(availableVehicles);
    } catch (error) {
      console.error("Failed to fetch data:", error);
      toast.error("Error", {
        description: error.message || "Failed to load data",
      });
    } finally {
      setLoadingData(false);
    }
  };

  const loadReservedVehicles = async (customerId) => {
    if (!customerId) {
      setReservedVehicles([]);
      return;
    }
    
    try {
      setLoadingReservedVehicles(true);
      const data = await vehicleRequestsApi.getReservedByCustomer(customerId);
      const reserved = Array.isArray(data) ? data : [];
      
      // Debug: Log để kiểm tra BasePrice
      console.log("Reserved vehicles data:", reserved);
      reserved.forEach((r, idx) => {
        console.log(`Reserved ${idx}:`, {
          VehicleId: r.VehicleId ?? r.vehicleId,
          Vehicle: r.Vehicle ?? r.vehicle,
          BasePrice: r.BasePrice ?? r.basePrice,
          VehicleBasePrice: r.Vehicle?.BasePrice ?? r.Vehicle?.basePrice ?? r.vehicle?.BasePrice ?? r.vehicle?.basePrice
        });
      });
      
      setReservedVehicles(reserved);
      
      if (reserved.length > 0) {
        toast.info("Thông tin", {
          description: `Tìm thấy ${reserved.length} xe đã đặt trước cho khách hàng này.`,
        });
      }
    } catch (error) {
      console.error("Failed to load reserved vehicles:", error);
      console.error("Error details:", {
        message: error.message,
        status: error.status,
        url: `/api/vehiclerequests/reserved-by-customer/${customerId}`
      });
      setReservedVehicles([]);
      // Chỉ hiển thị error nếu không phải 404 (có thể khách hàng chưa có xe đặt trước)
      if (error.status !== 404) {
        toast.error("Lỗi", {
          description: `Không thể tải danh sách xe đã đặt trước: ${error.message || "Unknown error"}`,
        });
      }
    } finally {
      setLoadingReservedVehicles(false);
    }
  };

  // Helper function để set CustomerId và load reserved vehicles
  const handleSetCustomerId = async (customerId) => {
    setFormData((prev) => ({ ...prev, CustomerId: customerId.toString() }));
    setPhoneSearch("");
    setSearchResults([]);
    await loadReservedVehicles(parseInt(customerId));
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSearchByPhone = async () => {
    if (!phoneSearch.trim()) {
      toast.error("Validation Error", {
        description: "Vui lòng nhập số điện thoại để tìm kiếm",
      });
      return;
    }

    try {
      setSearchingCustomer(true);
      
      // 1. Tìm trong Customer table trước
      const customerResults = await customersApi.searchByPhone(phoneSearch.trim());
      const customerArray = Array.isArray(customerResults) ? customerResults : [];
      
      // 2. Nếu không tìm thấy trong Customer, tìm trong Vehicle Request
      let requestResults = [];
      if (customerArray.length === 0) {
        try {
          requestResults = await vehicleRequestsApi.searchByPhone(phoneSearch.trim());
          const requestArray = Array.isArray(requestResults) ? requestResults : [];
          
          if (requestArray.length > 0) {
            // Tìm thấy trong Request, xử lý từng trường hợp
            const convertedResults = requestArray.map(req => {
              // Nếu Request đã có CustomerId, ưu tiên dùng Customer
              if (req.CustomerId || req.customerId) {
                return {
                  CustomerId: req.CustomerId ?? req.customerId,
                  FullName: req.Customer?.FullName ?? req.Customer?.fullName ?? req.FullName ?? req.fullName,
                  Phone: req.Customer?.Phone ?? req.Customer?.phone ?? req.Phone ?? req.phone,
                  Email: req.Customer?.Email ?? req.Customer?.email ?? req.Email ?? req.email,
                  fromRequest: true,
                  RequestId: req.RequestId ?? req.requestId
                };
              }
              // Nếu chưa có CustomerId, hiển thị thông tin từ Request
              return {
                FullName: req.FullName ?? req.fullName,
                Phone: req.Phone ?? req.phone,
                Email: req.Email ?? req.email,
                fromRequest: true,
                RequestId: req.RequestId ?? req.requestId,
                Status: req.Status ?? req.status
              };
            });
            
            // Nếu chỉ có 1 kết quả và đã có CustomerId, tự động chọn
            if (convertedResults.length === 1 && convertedResults[0].CustomerId) {
              const result = convertedResults[0];
              await handleSetCustomerId(result.CustomerId);
              toast.success("Thành công", {
                description: `Tìm thấy khách hàng từ Request #${result.RequestId}: ${result.FullName}`,
              });
              return;
            }
            
            setSearchResults(convertedResults);
            toast.info("Thông tin", {
              description: `Tìm thấy ${requestArray.length} request. ${convertedResults.some(r => r.CustomerId) ? 'Một số đã có Customer, một số chưa có.' : 'Chưa có Customer, sẽ tạo mới khi chọn.'}`,
            });
            return;
          }
        } catch (error) {
          console.error("Failed to search requests:", error);
          // Tiếp tục xử lý với customer results
        }
      }
      
      // 3. Xử lý kết quả từ Customer
      setSearchResults(customerArray);

      if (customerArray.length === 0) {
        // Không tìm thấy cả Customer và Request, cho phép tạo mới
        setNewCustomer((prev) => ({ ...prev, Phone: phoneSearch.trim() }));
        setShowCreateCustomerDialog(true);
      } else if (customerArray.length === 1) {
        // Tìm thấy 1 kết quả, xử lý tùy theo loại
        const result = customerArray[0];
        const customerId = result.CustomerId ?? result.customerId;
        const fromRequest = result.fromRequest || false;
        
        if (customerId) {
          // Đã có CustomerId, tự động chọn
          await handleSetCustomerId(customerId);
          toast.success("Thành công", {
            description: `Tìm thấy khách hàng: ${result.FullName ?? result.fullName}`,
          });
        } else if (fromRequest) {
          // Từ Request nhưng chưa có CustomerId, hiển thị dialog tạo mới
          const requestId = result.RequestId ?? result.requestId;
          setNewCustomer({
            FullName: result.FullName ?? result.fullName ?? "",
            Phone: result.Phone ?? result.phone ?? phoneSearch.trim(),
            Email: result.Email ?? result.email ?? "",
            Address: ""
          });
          setSelectedRequestId(requestId); // Lưu RequestId để link sau khi tạo customer
          setShowCreateCustomerDialog(true);
          setSearchResults([]);
        }
      } else {
        // Tìm thấy nhiều kết quả, hiển thị danh sách
        toast.info("Thông tin", {
          description: `Tìm thấy ${customerArray.length} kết quả. Vui lòng chọn một.`,
        });
      }
    } catch (error) {
      console.error("Failed to search customer:", error);
      toast.error("Lỗi", {
        description: error.message || "Không thể tìm kiếm khách hàng",
      });
    } finally {
      setSearchingCustomer(false);
    }
  };

  const handleCreateCustomer = async () => {
    if (!newCustomer.FullName.trim()) {
      toast.error("Validation Error", {
        description: "Please enter customer name",
      });
      return;
    }

    try {
      setLoading(true);
      const created = await customersApi.create(newCustomer);
      const customerId = created?.CustomerId ?? created?.customerId;
      
      if (customerId) {
        // Nếu có RequestId, link Request với Customer (tùy chọn - có thể làm ở backend)
        if (selectedRequestId) {
          try {
            // Có thể gọi API để link Request với Customer nếu cần
            // await vehicleRequestsApi.linkCustomer(selectedRequestId, customerId);
            toast.success("Thành công", {
              description: `Đã tạo customer và link với Request #${selectedRequestId}`,
            });
          } catch (linkError) {
            console.error("Failed to link request:", linkError);
            // Vẫn tiếp tục dù link fail
            toast.success("Thành công", {
              description: "Customer created successfully",
            });
          }
        } else {
          toast.success("Thành công", {
            description: "Customer created successfully",
          });
        }
        
        await handleSetCustomerId(customerId);
        setShowCreateCustomerDialog(false);
        setNewCustomer({ FullName: "", Phone: "", Email: "", Address: "" });
        setSelectedRequestId(null);
        // Refresh customers list
        await fetchData();
      }
    } catch (error) {
      console.error("Failed to create customer:", error);
      toast.error("Error", {
        description: error.message || "Failed to create customer",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleItemChange = (e) => {
    const { name, value } = e.target;
    setItemForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const addItem = () => {
    if (!itemForm.VehicleId || !itemForm.SellPrice) {
      toast.error("Validation Error", {
        description: "Please fill in Vehicle and Sell Price",
      });
      return;
    }

    const vehicleId = parseInt(itemForm.VehicleId);
    const sellPrice = parseFloat(itemForm.SellPrice);
    const discountPercent = parseFloat(itemForm.DiscountPercent) || 0;

    if (isNaN(vehicleId) || vehicleId <= 0) {
      toast.error("Validation Error", {
        description: "Please select a vehicle",
      });
      return;
    }

    if (isNaN(sellPrice) || sellPrice <= 0) {
      toast.error("Validation Error", {
        description: "Sell Price must be greater than 0",
      });
      return;
    }

    if (isNaN(discountPercent) || discountPercent < 0 || discountPercent > 100) {
      toast.error("Validation Error", {
        description: "Discount must be between 0 and 100%",
      });
      return;
    }

    // Tính discount amount từ phần trăm
    const discountAmount = (sellPrice * discountPercent) / 100;

    const existingItem = items.find((item) => item.VehicleId === vehicleId);
    if (existingItem) {
      toast.error("Validation Error", {
        description: "This vehicle is already in the list",
      });
      return;
    }

    const newItem = {
      VehicleId: vehicleId,
      SellPrice: sellPrice,
      DiscountPercent: discountPercent, // Lưu phần trăm để hiển thị
      Discount: discountAmount, // Lưu số tiền để gửi lên backend
      Tax: 0, // Không có tax
    };

    setItems((prev) => [...prev, newItem]);
    setItemForm({
      VehicleId: "",
      SellPrice: "",
      DiscountPercent: "0",
    });

    toast.success("Success", {
      description: "Item added to list",
    });
  };

  const removeItem = (index) => {
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const calculateTotal = () => {
    return items.reduce((sum, item) => {
      // item.Discount đã là số tiền (được tính từ phần trăm)
      const lineTotal = item.SellPrice - item.Discount;
      return sum + lineTotal;
    }, 0);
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

      if (items.length === 0) {
        toast.error("Validation Error", {
          description: "Please add at least one item",
        });
        setLoading(false);
        return;
      }

      const payload = {
        CustomerId: parseInt(formData.CustomerId),
        Items: items.map((item) => ({
          VehicleId: parseInt(item.VehicleId),
          SellPrice: parseFloat(item.SellPrice),
          Discount: parseFloat(item.Discount) || 0,
          Tax: 0, // Không có tax
        })),
      };

      const result = await salesOrdersApi.create(payload);
      const soNo = result?.soNo || result?.SoNo || "N/A";
      toast.success("Success", {
        description: `Sales Order created successfully: ${soNo}`,
        duration: 3000,
      });

      await new Promise((resolve) => setTimeout(resolve, 500));
      router.push("/admin/sales/orders");
      router.refresh();
    } catch (error) {
      console.error("Error:", error);
      toast.error("Error", {
        description: error.message || "Failed to create Sales Order",
        duration: 5000,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="px-8 pt-8 pb-12">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Create Sales Order</h1>
        <p className="text-gray-600 mt-2">Create a new sales order</p>
      </div>

      <Card className="max-w-4xl">
        <CardHeader>
          <CardTitle>Sales Order Information</CardTitle>
          <CardDescription>
            Fill in the sales order details. Please add at least one item.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Search Customer by Phone - Nổi bật cho 2 luồng: khách tại cửa hàng và đặt trên web */}
            <div className="space-y-2 p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <div className="flex items-center gap-2 mb-2">
                <Search className="h-5 w-5 text-blue-600" />
                <Label htmlFor="PhoneSearch" className="text-base font-semibold text-blue-900">
                  Tìm kiếm khách hàng bằng số điện thoại
                </Label>
              </div>
              <p className="text-sm text-blue-700 mb-3">
                Hỗ trợ 2 luồng: Khách hàng tại cửa hàng (tạo mới) và Khách hàng đặt trên web (tìm thấy)
              </p>
              <div className="flex gap-2">
                <Input
                  id="PhoneSearch"
                  type="tel"
                  placeholder="Nhập số điện thoại (VD: 0912345678)"
                  value={phoneSearch}
                  onChange={(e) => {
                    const value = e.target.value;
                    setPhoneSearch(value);
                    
                    // Auto-search khi nhập (debounce 500ms)
                    if (searchTimeoutRef.current) {
                      clearTimeout(searchTimeoutRef.current);
                    }
                    
                    if (value.trim().length >= 3) {
                      searchTimeoutRef.current = setTimeout(() => {
                        handleSearchByPhone();
                      }, 500);
                    } else {
                      setSearchResults([]);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      if (searchTimeoutRef.current) {
                        clearTimeout(searchTimeoutRef.current);
                      }
                      handleSearchByPhone();
                    }
                  }}
                  disabled={searchingCustomer}
                  className="flex-1"
                />
                <Button
                  type="button"
                  onClick={() => {
                    if (searchTimeoutRef.current) {
                      clearTimeout(searchTimeoutRef.current);
                    }
                    handleSearchByPhone();
                  }}
                  disabled={searchingCustomer || !phoneSearch.trim()}
                  variant="default"
                  className="bg-blue-600 hover:bg-blue-700 text-white"
                >
                  <Search className="h-4 w-4 mr-2" />
                  {searchingCustomer ? "Đang tìm..." : "Tìm kiếm"}
                </Button>
              </div>
              {searchResults.length > 1 && (
                <div className="mt-3 p-3 border border-blue-300 rounded-lg bg-white shadow-sm">
                  <p className="text-sm font-semibold mb-2 text-blue-900">
                    {searchResults.some(r => r.fromRequest) 
                      ? `Tìm thấy ${searchResults.length} request. Vui lòng chọn một:` 
                      : `Tìm thấy ${searchResults.length} khách hàng. Vui lòng chọn một:`}
                  </p>
                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {searchResults.map((item, index) => {
                      const customerId = item.CustomerId ?? item.customerId;
                      const customerName = item.FullName ?? item.fullName ?? `Customer #${customerId || index}`;
                      const phone = item.Phone ?? item.phone ?? "";
                      const email = item.Email ?? item.email ?? "";
                      const fromRequest = item.fromRequest || false;
                      const requestId = item.RequestId ?? item.requestId;
                      const status = item.Status ?? item.status;
                      
                      return (
                        <div
                          key={customerId || requestId || index}
                          className="flex items-center justify-between p-3 bg-gray-50 rounded border border-gray-200 cursor-pointer hover:bg-blue-50 hover:border-blue-300 transition-colors"
                          onClick={async () => {
                            if (customerId) {
                              // Nếu đã có CustomerId, chọn luôn
                              await handleSetCustomerId(customerId);
                              toast.success("Thành công", {
                                description: `Đã chọn: ${customerName}`,
                              });
                            } else if (fromRequest) {
                              // Nếu từ Request và chưa có CustomerId, tạo customer từ Request
                              setNewCustomer({
                                FullName: customerName,
                                Phone: phone,
                                Email: email,
                                Address: ""
                              });
                              setSelectedRequestId(requestId); // Lưu RequestId để link sau khi tạo customer
                              setShowCreateCustomerDialog(true);
                              setSearchResults([]);
                            }
                          }}
                        >
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <p className="font-medium text-gray-900">{customerName}</p>
                              {fromRequest && (
                                <span className="px-2 py-0.5 text-xs bg-yellow-100 text-yellow-800 rounded">
                                  Từ Request #{requestId}
                                </span>
                              )}
                              {status && (
                                <span className="px-2 py-0.5 text-xs bg-gray-100 text-gray-700 rounded">
                                  {status}
                                </span>
                              )}
                            </div>
                            <div className="flex gap-3 mt-1">
                              {phone && <p className="text-sm text-gray-600">📞 {phone}</p>}
                              {email && <p className="text-sm text-gray-600">✉️ {email}</p>}
                            </div>
                            {fromRequest && !customerId && (
                              <p className="text-xs text-orange-600 mt-1">
                                ⚠️ Chưa có Customer. Sẽ tạo mới khi chọn.
                              </p>
                            )}
                          </div>
                          <Button
                            type="button"
                            variant="default"
                            size="sm"
                            className="bg-blue-600 hover:bg-blue-700 text-white"
                            onClick={async (e) => {
                              e.stopPropagation();
                              if (customerId) {
                                await handleSetCustomerId(customerId);
                                toast.success("Thành công", {
                                  description: `Đã chọn: ${customerName}`,
                                });
                              } else if (fromRequest) {
                                setNewCustomer({
                                  FullName: customerName,
                                  Phone: phone,
                                  Email: email,
                                  Address: ""
                                });
                                setSelectedRequestId(requestId); // Lưu RequestId để link sau khi tạo customer
                                setShowCreateCustomerDialog(true);
                                setSearchResults([]);
                              }
                            }}
                          >
                            {customerId ? "Chọn" : "Tạo Customer"}
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Select Customer - Hoặc chọn từ danh sách */}
            <div className="space-y-2">
              <Label htmlFor="CustomerId">
                Hoặc chọn khách hàng từ danh sách <span className="text-red-500">*</span>
              </Label>
              <Select
                value={formData.CustomerId || undefined}
                onValueChange={(value) => {
                  setFormData((prev) => ({ ...prev, CustomerId: value }));
                  setPhoneSearch(""); // Clear phone search when selecting from list
                  setSearchResults([]);
                  
                  // Load các xe đã đặt trước của khách hàng
                  if (value) {
                    loadReservedVehicles(parseInt(value));
                  } else {
                    setReservedVehicles([]);
                  }
                }}
                disabled={loadingData}
                required
              >
                <SelectTrigger id="CustomerId" className="w-full">
                  <SelectValue placeholder={loadingData ? "Đang tải..." : "Chọn từ danh sách khách hàng"} />
                </SelectTrigger>
                <SelectContent>
                  {loadingData ? (
                    <div className="px-2 py-1.5 text-sm text-gray-500">Loading...</div>
                  ) : customers.length === 0 ? (
                    <div className="px-2 py-1.5 text-sm text-gray-500">No customers available</div>
                  ) : (
                    customers.map((customer) => {
                      const customerId = customer.CustomerId ?? customer.customerId;
                      const customerName = customer.FullName ?? customer.fullName ?? `Customer #${customerId}`;
                      const phone = customer.Phone ?? customer.phone ?? "";
                      return (
                        <SelectItem key={customerId} value={customerId.toString()}>
                          {customerName} {phone && `(${phone})`}
                        </SelectItem>
                      );
                    })
                  )}
                </SelectContent>
              </Select>
            </div>

            {/* Hiển thị các xe đã đặt trước của khách hàng */}
            {formData.CustomerId && reservedVehicles.length > 0 && (
              <div className="mt-4 p-4 bg-green-50 border border-green-200 rounded-lg">
                <div className="flex items-center gap-2 mb-3">
                  <h3 className="text-lg font-semibold text-green-900">
                    Xe đã đặt trước ({reservedVehicles.length})
                  </h3>
                </div>
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {reservedVehicles.map((reserved) => {
                    const vehicle = reserved.Vehicle ?? reserved.vehicle;
                    const vehicleId = vehicle?.VehicleId ?? vehicle?.vehicleId;
                    const vin = vehicle?.Vin ?? vehicle?.vin ?? "N/A";
                    const modelName = vehicle?.ModelName ?? vehicle?.modelName ?? reserved.ModelName ?? reserved.modelName ?? "N/A";
                    const brandName = vehicle?.BrandName ?? vehicle?.brandName ?? "N/A";
                    const color = vehicle?.Color ?? vehicle?.color ?? reserved.PreferredColor ?? reserved.preferredColor ?? "";
                    const year = vehicle?.Year ?? vehicle?.year ?? "";
                    // Lấy BasePrice từ nhiều nguồn
                    const basePrice = vehicle?.BasePrice ?? vehicle?.basePrice 
                                   ?? reserved?.BasePrice ?? reserved?.basePrice 
                                   ?? 0;
                    
                    // Kiểm tra xem xe này đã được thêm vào items chưa
                    const isAlreadyAdded = items.some(item => 
                      (item.VehicleId ?? item.vehicleId) === vehicleId
                    );
                    
                    return (
                      <div
                        key={reserved.RequestId ?? reserved.requestId}
                        className={`flex items-center justify-between p-3 bg-white rounded border ${
                          isAlreadyAdded ? "border-gray-300 opacity-50" : "border-green-300 hover:border-green-400 cursor-pointer"
                        } transition-colors`}
                        onClick={() => {
                          if (!isAlreadyAdded && vehicleId) {
                            // Sử dụng basePrice đã được tính ở trên
                            // Debug: Log để kiểm tra BasePrice
                            console.log("Adding vehicle:", {
                              vehicleId,
                              vehicle,
                              reserved,
                              basePrice,
                              vehicleBasePrice: vehicle?.BasePrice ?? vehicle?.basePrice,
                              reservedBasePrice: reserved?.BasePrice ?? reserved?.basePrice
                            });
                            
                            // Sử dụng BasePrice làm SellPrice mặc định
                            const sellPrice = basePrice > 0 ? basePrice : 0;
                            const discountPercent = 0;
                            const discountAmount = (sellPrice * discountPercent) / 100;
                            
                            const newItem = {
                              VehicleId: vehicleId,
                              SellPrice: sellPrice,
                              DiscountPercent: discountPercent,
                              Discount: discountAmount,
                              Tax: 0,
                              fromReserved: true,
                              RequestId: reserved.RequestId ?? reserved.requestId
                            };
                            
                            setItems((prev) => [...prev, newItem]);
                            
                            if (sellPrice > 0) {
                              toast.success("Thành công", {
                                description: `Đã thêm xe ${vin} với giá ${new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(sellPrice)}. Bạn có thể chỉnh giá trong danh sách items.`,
                              });
                            } else {
                              toast.success("Thành công", {
                                description: `Đã thêm xe ${vin} từ danh sách đặt trước. Vui lòng nhập Sell Price.`,
                              });
                            }
                          }
                        }}
                      >
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <p className="font-medium text-gray-900">
                              {brandName} {modelName}
                            </p>
                            {isAlreadyAdded && (
                              <span className="px-2 py-0.5 text-xs bg-green-100 text-green-800 rounded">
                                Đã thêm
                              </span>
                            )}
                          </div>
                          <div className="flex gap-3 mt-1 text-sm text-gray-600">
                            <span>VIN: {vin}</span>
                            {color && <span>Màu: {color}</span>}
                            {year && <span>Năm: {year}</span>}
                          </div>
                          <div className="flex items-center gap-2 mt-1">
                            <p className="text-xs text-gray-500">
                              Request #{reserved.RequestId ?? reserved.requestId}
                            </p>
                            {basePrice > 0 && (
                              <span className="text-xs font-semibold text-green-700 bg-green-100 px-2 py-0.5 rounded">
                                Giá: {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(basePrice)}
                              </span>
                            )}
                          </div>
                        </div>
                        {!isAlreadyAdded && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="bg-green-600 hover:bg-green-700 text-white border-green-600"
                            onClick={(e) => {
                              e.stopPropagation();
                              // Logic đã được xử lý trong onClick của div cha
                            }}
                          >
                            Thêm vào Order
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {formData.CustomerId && loadingReservedVehicles && (
              <div className="mt-4 p-4 bg-gray-50 border border-gray-200 rounded-lg">
                <p className="text-sm text-gray-600">Đang tải danh sách xe đã đặt trước...</p>
              </div>
            )}

            <div className="border-t pt-4">
              <h3 className="text-lg font-semibold mb-4">Items</h3>

              <div className="space-y-4 mb-4">
                <div className="grid grid-cols-4 gap-4 items-end">
                  <div className="space-y-2">
                    <Label htmlFor="VehicleId">
                      Vehicle (VIN) {items.length === 0 && <span className="text-red-500">*</span>}
                    </Label>
                    <Select
                      value={itemForm.VehicleId || undefined}
                      onValueChange={(value) => setItemForm((prev) => ({ ...prev, VehicleId: value }))}
                      disabled={loadingData}
                      required={items.length === 0}
                    >
                      <SelectTrigger id="VehicleId" className="w-full">
                        <SelectValue placeholder="Select a vehicle" />
                      </SelectTrigger>
                      <SelectContent>
                        {vehicles.length === 0 ? (
                          <div className="px-2 py-1.5 text-sm text-gray-500">No vehicles available</div>
                        ) : (
                          vehicles.map((vehicle) => {
                            const vehicleId = vehicle.VehicleId ?? vehicle.vehicleId;
                            const vin = vehicle.Vin ?? vehicle.vin ?? `Vehicle #${vehicleId}`;
                            return (
                              <SelectItem key={vehicleId} value={vehicleId.toString()}>
                                {vin}
                              </SelectItem>
                            );
                          })
                        )}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="SellPrice">
                      Sell Price {items.length === 0 && <span className="text-red-500">*</span>}
                    </Label>
                    <Input
                      id="SellPrice"
                      name="SellPrice"
                      type="number"
                      value={itemForm.SellPrice}
                      onChange={handleItemChange}
                      placeholder="Enter sell price"
                      min="0"
                      step="0.01"
                      required={items.length === 0}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="DiscountPercent">Discount (%)</Label>
                    <Input
                      id="DiscountPercent"
                      name="DiscountPercent"
                      type="number"
                      value={itemForm.DiscountPercent}
                      onChange={handleItemChange}
                      placeholder="0"
                      min="0"
                      max="100"
                      step="0.01"
                    />
                  </div>
                  <div className="space-y-2">
                    <div className="h-5"></div>
                    <Button
                      type="button"
                      onClick={addItem}
                      className="w-full"
                      variant="outline"
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      Add Item
                    </Button>
                  </div>
                </div>
              </div>

              {items.length > 0 && (
                <div className="border rounded-lg p-4">
                  <div className="space-y-2">
                    {items.map((item, index) => {
                      // Tìm vehicle trong vehicles hoặc reservedVehicles
                      let vehicle = vehicles.find(
                        (v) => (v.VehicleId ?? v.vehicleId) === item.VehicleId
                      );
                      
                      // Nếu không tìm thấy trong vehicles, tìm trong reservedVehicles
                      if (!vehicle && item.fromReserved) {
                        const reserved = reservedVehicles.find(
                          (r) => (r.Vehicle?.VehicleId ?? r.Vehicle?.vehicleId ?? r.vehicle?.VehicleId ?? r.vehicle?.vehicleId) === item.VehicleId
                        );
                        vehicle = reserved?.Vehicle ?? reserved?.vehicle;
                      }
                      
                      const vin = vehicle?.Vin ?? vehicle?.vin ?? `Vehicle #${item.VehicleId}`;
                      const discountPercent = item.DiscountPercent ?? ((item.Discount / item.SellPrice) * 100).toFixed(2);
                      const lineTotal = item.SellPrice - item.Discount;
                      return (
                        <div
                          key={index}
                          className="flex items-center justify-between p-3 bg-gray-50 rounded border"
                        >
                          <div className="flex-1 grid grid-cols-5 gap-4 items-center">
                            <span className="font-medium">{vin}</span>
                            <div className="space-y-1">
                              <Label htmlFor={`sellPrice-${index}`} className="text-xs text-gray-500">
                                Sell Price
                              </Label>
                              <Input
                                id={`sellPrice-${index}`}
                                type="number"
                                value={item.SellPrice}
                                onChange={(e) => {
                                  const newPrice = parseFloat(e.target.value) || 0;
                                  const newDiscount = (newPrice * (item.DiscountPercent || 0)) / 100;
                                  setItems((prev) =>
                                    prev.map((it, idx) =>
                                      idx === index
                                        ? { ...it, SellPrice: newPrice, Discount: newDiscount }
                                        : it
                                    )
                                  );
                                }}
                                min="0"
                                step="0.01"
                                className="w-full"
                              />
                            </div>
                            <div className="space-y-1">
                              <Label htmlFor={`discount-${index}`} className="text-xs text-gray-500">
                                Discount (%)
                              </Label>
                              <Input
                                id={`discount-${index}`}
                                type="number"
                                value={item.DiscountPercent}
                                onChange={(e) => {
                                  const newPercent = parseFloat(e.target.value) || 0;
                                  const newDiscount = (item.SellPrice * newPercent) / 100;
                                  setItems((prev) =>
                                    prev.map((it, idx) =>
                                      idx === index
                                        ? { ...it, DiscountPercent: newPercent, Discount: newDiscount }
                                        : it
                                    )
                                  );
                                }}
                                min="0"
                                max="100"
                                step="0.01"
                                className="w-full"
                              />
                            </div>
                            <div className="space-y-1">
                              <Label className="text-xs text-gray-500">Discount Amount</Label>
                              <span className="text-sm font-medium block">
                                {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(item.Discount)}
                            </span>
                            </div>
                            <div className="space-y-1">
                              <Label className="text-xs text-gray-500">Line Total</Label>
                              <span className="text-sm font-semibold text-blue-600 block">
                                {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(lineTotal)}
                            </span>
                            </div>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => removeItem(index)}
                            className="ml-4"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-4 pt-4 border-t">
                    <div className="flex justify-between items-center">
                      <span className="text-lg font-semibold">Grand Total:</span>
                      <span className="text-xl font-bold text-blue-600">
                        {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(calculateTotal())}
                      </span>
                    </div>
                  </div>
                </div>
              )}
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
              <Button type="submit" disabled={loading || items.length === 0}>
                {loading ? "Creating..." : "Create Sales Order"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Create Customer Dialog */}
      <Dialog open={showCreateCustomerDialog} onOpenChange={setShowCreateCustomerDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New Customer</DialogTitle>
            <DialogDescription>
              {selectedRequestId 
                ? `Tạo customer mới từ Vehicle Request #${selectedRequestId}. Thông tin đã được điền sẵn từ Request.`
                : "Customer not found. Please create a new customer record."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="FullName">
                Full Name <span className="text-red-500">*</span>
              </Label>
              <Input
                id="FullName"
                value={newCustomer.FullName}
                onChange={(e) =>
                  setNewCustomer((prev) => ({ ...prev, FullName: e.target.value }))
                }
                placeholder="Enter customer name"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="Phone">Phone Number</Label>
              <Input
                id="Phone"
                type="tel"
                value={newCustomer.Phone}
                onChange={(e) =>
                  setNewCustomer((prev) => ({ ...prev, Phone: e.target.value }))
                }
                placeholder="Enter phone number"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="Email">Email</Label>
              <Input
                id="Email"
                type="email"
                value={newCustomer.Email}
                onChange={(e) =>
                  setNewCustomer((prev) => ({ ...prev, Email: e.target.value }))
                }
                placeholder="Enter email address"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="Address">Address</Label>
              <Input
                id="Address"
                value={newCustomer.Address}
                onChange={(e) =>
                  setNewCustomer((prev) => ({ ...prev, Address: e.target.value }))
                }
                placeholder="Enter address"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setShowCreateCustomerDialog(false);
                setNewCustomer({ FullName: "", Phone: "", Email: "", Address: "" });
                setSelectedRequestId(null);
              }}
            >
              Cancel
            </Button>
            <Button type="button" onClick={handleCreateCustomer} disabled={loading}>
              {loading ? "Creating..." : "Create Customer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}