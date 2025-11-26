"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { invoicesApi, customersApi, vehiclesApi, salesOrdersApi, vehicleRequestsApi } from "@/lib/api";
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
import { Badge } from "@/components/ui/badge";

export default function CreateInvoicePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [customers, setCustomers] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [loadingData, setLoadingData] = useState(true);
  
  // Phone search states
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
  const [selectedRequestId, setSelectedRequestId] = useState(null);
  
  // Sales Orders states
  const [salesOrders, setSalesOrders] = useState([]);
  const [loadingSalesOrders, setLoadingSalesOrders] = useState(false);
  const [selectedSalesOrderId, setSelectedSalesOrderId] = useState(null);

  const [formData, setFormData] = useState({
    CustomerId: "",
  });

  const [itemForm, setItemForm] = useState({
    VehicleId: "",
    UnitPrice: "",
    Discount: "0",
    Tax: "0",
  });

  const [items, setItems] = useState([]);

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
      setVehicles(Array.isArray(vehiclesData) ? vehiclesData : []);
    } catch (error) {
      console.error("Failed to fetch data:", error);
      toast.error("Error", {
        description: error.message || "Failed to load data",
      });
    } finally {
      setLoadingData(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // Load Sales Orders for customer
  const loadSalesOrders = async (customerId) => {
    if (!customerId) {
      setSalesOrders([]);
      setItems([]);
      setSelectedSalesOrderId(null);
      return;
    }
    
    try {
      setLoadingSalesOrders(true);
      const data = await salesOrdersApi.getAll(customerId);
      const orders = Array.isArray(data) ? data : [];
      
      // Chỉ lấy Sales Orders với status WAITING (chưa có Invoice)
      const waitingOrders = orders.filter(so => {
        const status = so.Status ?? so.status;
        return status === "WAITING";
      });
      
      setSalesOrders(waitingOrders);
      
      if (waitingOrders.length > 0) {
        toast.info("Thông tin", {
          description: `Tìm thấy ${waitingOrders.length} Sales Order chưa có Invoice cho khách hàng này.`,
        });
      } else {
        setItems([]);
      }
    } catch (error) {
      console.error("Failed to load sales orders:", error);
      setSalesOrders([]);
      if (error.status !== 404) {
        toast.error("Lỗi", {
          description: `Không thể tải Sales Orders: ${error.message || "Unknown error"}`,
        });
      }
    } finally {
      setLoadingSalesOrders(false);
    }
  };

  // Helper function để set CustomerId và load sales orders
  const handleSetCustomerId = async (customerId) => {
    setFormData((prev) => ({ ...prev, CustomerId: customerId.toString() }));
    setPhoneSearch("");
    setSearchResults([]);
    setItems([]);
    setSelectedSalesOrderId(null);
    await loadSalesOrders(parseInt(customerId));
  };

  const handleCustomerChange = async (customerId) => {
    await handleSetCustomerId(customerId);
  };

  // Search customer by phone (similar to Sales Order page)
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
            const convertedResults = requestArray.map(req => {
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
              return {
                FullName: req.FullName ?? req.fullName,
                Phone: req.Phone ?? req.phone,
                Email: req.Email ?? req.email,
                fromRequest: true,
                RequestId: req.RequestId ?? req.requestId,
                Status: req.Status ?? req.status
              };
            });
            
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
        }
      }
      
      setSearchResults(customerArray);

      if (customerArray.length === 0) {
        setNewCustomer((prev) => ({ ...prev, Phone: phoneSearch.trim() }));
        setShowCreateCustomerDialog(true);
      } else if (customerArray.length === 1) {
        const result = customerArray[0];
        const customerId = result.CustomerId ?? result.customerId;
        const fromRequest = result.fromRequest || false;
        
        if (customerId) {
          await handleSetCustomerId(customerId);
          toast.success("Thành công", {
            description: `Tìm thấy khách hàng: ${result.FullName ?? result.fullName}`,
          });
        } else if (fromRequest) {
          const requestId = result.RequestId ?? result.requestId;
          setNewCustomer({
            FullName: result.FullName ?? result.fullName ?? "",
            Phone: result.Phone ?? result.phone ?? phoneSearch.trim(),
            Email: result.Email ?? result.email ?? "",
            Address: ""
          });
          setSelectedRequestId(requestId);
          setShowCreateCustomerDialog(true);
          setSearchResults([]);
        }
      } else {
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
        toast.success("Thành công", {
          description: "Customer created successfully",
        });
        
        await handleSetCustomerId(customerId);
        setShowCreateCustomerDialog(false);
        setNewCustomer({ FullName: "", Phone: "", Email: "", Address: "" });
        setSelectedRequestId(null);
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

  // Handle Sales Order selection - populate items from Sales Order
  const handleSelectSalesOrder = (salesOrderId) => {
    const salesOrder = salesOrders.find(so => 
      (so.SoId ?? so.soId) === salesOrderId
    );
    
    if (!salesOrder) return;
    
    const salesOrderItems = salesOrder.Items ?? salesOrder.items ?? [];
    
    if (salesOrderItems.length === 0) {
      toast.error("Validation Error", {
        description: "Sales Order không có items",
      });
      return;
    }
    
    // Convert Sales Order Items to Invoice Items (read-only display)
    const invoiceItems = salesOrderItems.map(item => ({
      VehicleId: item.VehicleId ?? item.vehicleId,
      VehicleVin: item.VehicleVin ?? item.vehicleVin ?? `Vehicle #${item.VehicleId ?? item.vehicleId}`,
      UnitPrice: item.SellPrice ?? item.sellPrice ?? 0,
      Discount: item.Discount ?? item.discount ?? 0,
      Tax: item.Tax ?? item.tax ?? 0,
      fromSalesOrder: true,
      SoId: salesOrder.SoId ?? salesOrder.soId,
      SoNo: salesOrder.SoNo ?? salesOrder.soNo
    }));
    
    setItems(invoiceItems);
    setSelectedSalesOrderId(salesOrderId);
    
    toast.success("Thành công", {
      description: `Đã load ${invoiceItems.length} items từ Sales Order ${salesOrder.SoNo ?? salesOrder.soNo}`,
    });
  };

  const handleItemChange = (e) => {
    const { name, value } = e.target;
    setItemForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const addItem = () => {
    if (!itemForm.VehicleId || !itemForm.UnitPrice) {
      toast.error("Validation Error", {
        description: "Please fill in Vehicle and Unit Price",
      });
      return;
    }

    const vehicleId = parseInt(itemForm.VehicleId);
    const unitPrice = parseFloat(itemForm.UnitPrice);
    const discount = parseFloat(itemForm.Discount) || 0;
    const tax = parseFloat(itemForm.Tax) || 0;

    if (isNaN(vehicleId) || vehicleId <= 0) {
      toast.error("Validation Error", {
        description: "Please select a vehicle",
      });
      return;
    }

    if (isNaN(unitPrice) || unitPrice <= 0) {
      toast.error("Validation Error", {
        description: "Unit Price must be greater than 0",
      });
      return;
    }

    if (isNaN(discount) || discount < 0) {
      toast.error("Validation Error", {
        description: "Discount must be non-negative",
      });
      return;
    }

    if (isNaN(tax) || tax < 0) {
      toast.error("Validation Error", {
        description: "Tax must be non-negative",
      });
      return;
    }

    const existingItem = items.find((item) => item.VehicleId === vehicleId);
    if (existingItem) {
      toast.error("Validation Error", {
        description: "This vehicle is already in the list",
      });
      return;
    }

    const newItem = {
      VehicleId: vehicleId,
      UnitPrice: unitPrice,
      Discount: discount,
      Tax: tax,
    };

    setItems((prev) => [...prev, newItem]);
    setItemForm({
      VehicleId: "",
      UnitPrice: "",
      Discount: "0",
      Tax: "0",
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
      const lineTotal = item.UnitPrice - item.Discount + item.Tax;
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
        SoId: selectedSalesOrderId ? parseInt(selectedSalesOrderId) : null, // Link với Sales Order nếu có
        Items: items.map((item) => ({
          VehicleId: parseInt(item.VehicleId),
          UnitPrice: parseFloat(item.UnitPrice),
          Discount: parseFloat(item.Discount) || 0,
          Tax: parseFloat(item.Tax) || 0,
        })),
      };

      const result = await invoicesApi.create(payload);
      const invoiceId = result?.InvoiceId || result?.invoiceId;
      const invoiceNo = result?.InvoiceNo || result?.invoiceNo || "N/A";
      
      toast.success("Success", {
        description: `Invoice created successfully: ${invoiceNo}`,
        duration: 3000,
      });

      // Redirect đến trang xem hóa đơn điện tử
      if (invoiceId) {
        await new Promise((resolve) => setTimeout(resolve, 500));
        router.push(`/admin/billing/invoices/${invoiceId}`);
      } else {
        await new Promise((resolve) => setTimeout(resolve, 500));
        router.push("/admin/billing");
      }
      router.refresh();
    } catch (error) {
      console.error("Error:", error);
      toast.error("Error", {
        description: error.message || "Failed to create Invoice",
        duration: 5000,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="px-8 pt-8 pb-12">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Create Invoice</h1>
        <p className="text-gray-600 mt-2">Create a new invoice</p>
      </div>

      <Card className="max-w-4xl">
        <CardHeader>
          <CardTitle>Invoice Information</CardTitle>
          <CardDescription>
            Fill in the invoice details. Please add at least one item.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Search Customer by Phone - Giống Sales Order */}
            <div className="space-y-2 p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <div className="flex items-center gap-2 mb-2">
                <Search className="h-5 w-5 text-blue-600" />
                <Label htmlFor="PhoneSearch" className="text-base font-semibold text-blue-900">
                  Tìm kiếm khách hàng bằng số điện thoại
                </Label>
              </div>
              <div className="flex gap-2">
                <Input
                  id="PhoneSearch"
                  type="tel"
                  placeholder="Enter phone number (e.g., 0912345678)"
                  value={phoneSearch}
                  onChange={(e) => setPhoneSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleSearchByPhone();
                    }
                  }}
                  disabled={searchingCustomer}
                />
                <Button
                  type="button"
                  onClick={handleSearchByPhone}
                  disabled={searchingCustomer || !phoneSearch.trim()}
                  variant="default"
                  className="bg-blue-600 hover:bg-blue-700 text-white"
                >
                  <Search className="h-4 w-4 mr-2" />
                  {searchingCustomer ? "Đang tìm..." : "Tìm kiếm"}
                </Button>
              </div>
              {searchResults.length > 0 && (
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
                              setSelectedRequestId(requestId);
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
                                setSelectedRequestId(requestId);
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

            {/* Customer Selection (Fallback) */}
            <div className="space-y-2">
              <Label htmlFor="CustomerId">
                Customer <span className="text-red-500">*</span> (hoặc chọn từ danh sách)
              </Label>
              <Select
                value={formData.CustomerId || undefined}
                onValueChange={handleCustomerChange}
                disabled={loadingData}
                required
              >
                <SelectTrigger id="CustomerId" className="w-full">
                  <SelectValue placeholder={loadingData ? "Loading..." : "Select a customer"} />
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
                      return (
                        <SelectItem key={customerId} value={customerId.toString()}>
                          {customerName}
                        </SelectItem>
                      );
                    })
                  )}
                </SelectContent>
              </Select>
            </div>

            {/* Sales Orders List - Hiển thị khi đã chọn customer */}
            {formData.CustomerId && salesOrders.length > 0 && (
              <div className="space-y-2 p-4 bg-green-50 border border-green-200 rounded-lg">
                <div className="flex items-center gap-2 mb-3">
                  <Label className="text-base font-semibold text-green-900">
                    Sales Orders chưa có Invoice ({salesOrders.length})
                  </Label>
                </div>
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {salesOrders.map((so) => {
                    const soId = so.SoId ?? so.soId;
                    const soNo = so.SoNo ?? so.soNo ?? `SO #${soId}`;
                    const status = so.Status ?? so.status;
                    const grandTotal = so.GrandTotal ?? so.grandTotal ?? 0;
                    const itemsCount = (so.Items ?? so.items ?? []).length;
                    const isSelected = selectedSalesOrderId === soId;
                    
                    return (
                      <div
                        key={soId}
                        className={`flex items-center justify-between p-3 bg-white rounded border ${
                          isSelected ? "border-green-500 bg-green-50" : "border-green-300 hover:border-green-400"
                        } cursor-pointer transition-colors`}
                        onClick={() => handleSelectSalesOrder(soId)}
                      >
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <p className="font-medium text-gray-900">{soNo}</p>
                            <Badge variant="outline" className="bg-yellow-100 text-yellow-800 text-xs">
                              {status}
                            </Badge>
                            {isSelected && (
                              <Badge variant="default" className="bg-green-600 text-white text-xs">
                                Đã chọn
                              </Badge>
                            )}
                          </div>
                          <div className="flex gap-3 mt-1 text-sm text-gray-600">
                            <span>{itemsCount} items</span>
                            <span className="font-semibold">
                              Total: {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(grandTotal)}
                            </span>
                          </div>
                        </div>
                        <Button
                          type="button"
                          variant={isSelected ? "default" : "outline"}
                          size="sm"
                          className={isSelected ? "bg-green-600 hover:bg-green-700 text-white" : ""}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelectSalesOrder(soId);
                          }}
                        >
                          {isSelected ? "Đã chọn" : "Chọn"}
                        </Button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {loadingSalesOrders && (
              <div className="text-center py-4 text-gray-500">
                Đang tải Sales Orders...
              </div>
            )}

            <div className="border-t pt-4">
              <h3 className="text-lg font-semibold mb-4">
                Items {selectedSalesOrderId && <span className="text-sm text-gray-500">(từ Sales Order - chỉ hiển thị, không được sửa)</span>}
              </h3>

              {/* Chỉ hiển thị form thêm item thủ công nếu chưa chọn Sales Order */}
              {!selectedSalesOrderId && (
                <div className="space-y-4 mb-4">
                  <div className="grid grid-cols-5 gap-4">
                    <div className="space-y-2 col-span-2">
                      <Label htmlFor="VehicleId">
                        Vehicle (VIN) <span className="text-red-500">*</span>
                      </Label>
                      <Select
                        value={itemForm.VehicleId || undefined}
                        onValueChange={(value) => setItemForm((prev) => ({ ...prev, VehicleId: value }))}
                        disabled={loadingData}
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
                      <Label htmlFor="UnitPrice">
                        Unit Price <span className="text-red-500">*</span>
                      </Label>
                      <Input
                        id="UnitPrice"
                        name="UnitPrice"
                        type="number"
                        value={itemForm.UnitPrice}
                        onChange={handleItemChange}
                        placeholder="Enter unit price"
                        min="0"
                        step="0.01"
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="Discount">Discount</Label>
                      <Input
                        id="Discount"
                        name="Discount"
                        type="number"
                        value={itemForm.Discount}
                        onChange={handleItemChange}
                        placeholder="0"
                        min="0"
                        step="0.01"
                      />
                    </div>
                    <div className="space-y-2 flex items-end">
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
                  <div className="grid grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="Tax">Tax</Label>
                      <Input
                        id="Tax"
                        name="Tax"
                        type="number"
                        value={itemForm.Tax}
                        onChange={handleItemChange}
                        placeholder="0"
                        min="0"
                        step="0.01"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Thông báo nếu đã chọn Sales Order */}
              {selectedSalesOrderId && (
                <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                  <p className="text-sm text-blue-800">
                    <strong>Lưu ý:</strong> Items được load từ Sales Order. Thông tin chỉ hiển thị, không thể chỉnh sửa.
                    {items.length > 0 && (
                      <span className="block mt-1">
                        Sales Order: <strong>{items[0]?.SoNo || `SO #${selectedSalesOrderId}`}</strong>
                      </span>
                    )}
                  </p>
                </div>
              )}

              {items.length > 0 && (
                <div className="border rounded-lg p-4">
                  <div className="space-y-2">
                    {items.map((item, index) => {
                      const vin = item.VehicleVin ?? `Vehicle #${item.VehicleId}`;
                      const lineTotal = item.UnitPrice - item.Discount + item.Tax;
                      const isFromSalesOrder = item.fromSalesOrder || false;
                      
                      return (
                        <div
                          key={index}
                          className={`flex items-center justify-between p-2 rounded ${
                            isFromSalesOrder ? "bg-blue-50 border border-blue-200" : "bg-gray-50"
                          }`}
                        >
                          <div className="flex-1 grid grid-cols-5 gap-4">
                            <div>
                              <span className="font-medium">{vin}</span>
                              {isFromSalesOrder && (
                                <Badge variant="outline" className="ml-2 text-xs bg-blue-100 text-blue-800">
                                  Từ SO
                                </Badge>
                              )}
                            </div>
                            <span>
                              Price: {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(item.UnitPrice)}
                            </span>
                            <span>
                              Discount: {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(item.Discount)}
                            </span>
                            <span>
                              Tax: {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(item.Tax)}
                            </span>
                            <span className="font-semibold">
                              Total: {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(lineTotal)}
                            </span>
                          </div>
                          {/* Chỉ cho phép xóa nếu không phải từ Sales Order */}
                          {!isFromSalesOrder && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => removeItem(index)}
                              className="ml-4"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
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
                {loading ? "Creating..." : "Create Invoice"}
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
              Create a new customer account. Phone number: {newCustomer.Phone}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="newCustomerFullName">
                Full Name <span className="text-red-500">*</span>
              </Label>
              <Input
                id="newCustomerFullName"
                value={newCustomer.FullName}
                onChange={(e) => setNewCustomer((prev) => ({ ...prev, FullName: e.target.value }))}
                placeholder="Enter customer full name"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="newCustomerPhone">Phone</Label>
              <Input
                id="newCustomerPhone"
                value={newCustomer.Phone}
                onChange={(e) => setNewCustomer((prev) => ({ ...prev, Phone: e.target.value }))}
                placeholder="Enter phone number"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="newCustomerEmail">Email</Label>
              <Input
                id="newCustomerEmail"
                type="email"
                value={newCustomer.Email}
                onChange={(e) => setNewCustomer((prev) => ({ ...prev, Email: e.target.value }))}
                placeholder="Enter email address"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="newCustomerAddress">Address</Label>
              <Input
                id="newCustomerAddress"
                value={newCustomer.Address}
                onChange={(e) => setNewCustomer((prev) => ({ ...prev, Address: e.target.value }))}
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
            <Button
              type="button"
              onClick={handleCreateCustomer}
              disabled={loading || !newCustomer.FullName.trim()}
            >
              {loading ? "Creating..." : "Create Customer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
