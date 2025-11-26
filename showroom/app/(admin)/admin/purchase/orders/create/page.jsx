"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { purchaseOrdersApi, suppliersApi } from "@/lib/api";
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
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";

export default function CreatePurchaseOrderPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [suppliers, setSuppliers] = useState([]);
  const [loadingSuppliers, setLoadingSuppliers] = useState(true);
  const [models, setModels] = useState([]);
  const [loadingModels, setLoadingModels] = useState(false);

  const [formData, setFormData] = useState({
    SupplierId: "",
    OrderDate: new Date().toISOString().split("T")[0],
  });

  const [itemForm, setItemForm] = useState({
    ModelId: "",
    Qty: "",
    UnitPrice: "",
  });

  const [items, setItems] = useState([]);

  useEffect(() => {
    fetchSuppliers();
  }, []);

  const fetchSuppliers = async () => {
    try {
      setLoadingSuppliers(true);
      console.log("[CREATE PO] ===== Starting to fetch suppliers =====");
      console.log("[CREATE PO] suppliersApi:", suppliersApi);
      console.log("[CREATE PO] Calling suppliersApi.getAll()...");
      
      const data = await suppliersApi.getAll();
      
      console.log("[CREATE PO] ===== Response received =====");
      console.log("[CREATE PO] Raw suppliers data:", data);
      console.log("[CREATE PO] Data type:", typeof data);
      console.log("[CREATE PO] Is array:", Array.isArray(data));
      console.log("[CREATE PO] Data value:", JSON.stringify(data, null, 2));
      
      if (Array.isArray(data)) {
        console.log("[CREATE PO] Data is array, length:", data.length);
        
        // Filter out any invalid suppliers (missing ID)
        const validSuppliers = data.filter((s) => {
          const id = s.SupplierId ?? s.supplierId ?? s.id;
          return id != null && id !== undefined;
        });
        
        console.log("[CREATE PO] Valid suppliers count:", validSuppliers.length);
        if (validSuppliers.length > 0) {
          console.log("[CREATE PO] First supplier:", validSuppliers[0]);
          console.log("[CREATE PO] First supplier keys:", Object.keys(validSuppliers[0]));
        }
        
        setSuppliers(validSuppliers);
        
        if (validSuppliers.length === 0) {
          console.warn("[CREATE PO] No valid suppliers found");
          toast.warning("Warning", {
            description: "No suppliers found in database. Please add suppliers first.",
          });
        } else {
          console.log(`[CREATE PO] ✓ Successfully loaded ${validSuppliers.length} suppliers from database`);
          toast.success("Success", {
            description: `Loaded ${validSuppliers.length} suppliers`,
            duration: 2000,
          });
        }
      } else {
        console.error("[CREATE PO] Data is not an array:", data);
        console.error("[CREATE PO] Data structure:", typeof data === 'object' ? Object.keys(data) : 'not an object');
        setSuppliers([]);
        toast.error("Error", {
          description: "Invalid data format received from server. Expected an array.",
        });
      }
    } catch (error) {
      console.error("[CREATE PO] ===== Error occurred =====");
      console.error("[CREATE PO] Error object:", error);
      console.error("[CREATE PO] Error message:", error.message);
      console.error("[CREATE PO] Error status:", error.status);
      console.error("[CREATE PO] Error stack:", error.stack);
      
      let errorMessage = "Failed to load suppliers from database";
      
      if (error.status === 404) {
        errorMessage = "Suppliers endpoint not found (404). Please check if SuppliersController is registered and backend is restarted.";
      } else if (error.status === 401) {
        errorMessage = "You are not logged in. Please log in again.";
      } else if (error.status === 403) {
        errorMessage = "You do not have permission to access suppliers.";
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      toast.error("Error", {
        description: errorMessage,
        duration: 7000,
      });
      setSuppliers([]);
    } finally {
      setLoadingSuppliers(false);
      console.log("[CREATE PO] ===== Fetch suppliers completed =====");
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSupplierChange = async (value) => {
    // Validate that the selected supplier exists in the fetched list
    const selectedSupplier = suppliers.find(
      (s) => (s.SupplierId ?? s.supplierId ?? s.id)?.toString() === value.toString()
    );
    
    if (!selectedSupplier) {
      console.warn("[CREATE PO] Selected supplier not found in list:", value);
      toast.error("Validation Error", {
        description: "Selected supplier is not available. Please select another supplier.",
      });
      return;
    }
    
    const supplierName = selectedSupplier.Name ?? selectedSupplier.name ?? `Supplier #${value}`;
    
    setFormData((prev) => ({
      ...prev,
      SupplierId: value,
    }));
    
    // Reset models và items khi đổi supplier
    setModels([]);
    setItems([]);
    setItemForm({
      ModelId: "",
      Qty: "",
      UnitPrice: "",
    });
    
    console.log("[CREATE PO] Supplier selected:", {
      supplierId: value,
      supplierName: supplierName,
      supplier: selectedSupplier,
    });

    // Fetch models của supplier này
    if (value) {
      await fetchModelsBySupplier(value);
    }
  };

  const fetchModelsBySupplier = async (supplierId) => {
    try {
      setLoadingModels(true);
      console.log("[CREATE PO] Fetching models for supplier:", supplierId);
      
      const data = await suppliersApi.getModels(supplierId);
      
      console.log("[CREATE PO] Models data:", data);
      
      if (Array.isArray(data)) {
        setModels(data);
        if (data.length === 0) {
          toast.warning("Warning", {
            description: "This supplier has no models available. Please add models to this supplier first.",
          });
        } else {
          console.log(`[CREATE PO] ✓ Loaded ${data.length} models for supplier`);
        }
      } else {
        setModels([]);
        toast.error("Error", {
          description: "Invalid data format received from server.",
        });
      }
    } catch (error) {
      console.error("[CREATE PO] Error fetching models:", error);
      setModels([]);
      
      let errorMessage = "Failed to load models for this supplier";
      if (error.status === 404) {
        errorMessage = "No models found for this supplier. Please add models first.";
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      toast.error("Error", {
        description: errorMessage,
      });
    } finally {
      setLoadingModels(false);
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
    if (!itemForm.ModelId || !itemForm.Qty || !itemForm.UnitPrice) {
      toast.error("Validation Error", {
        description: "Please fill in Model ID, Quantity, and Unit Price",
      });
      return;
    }

    const modelId = parseInt(itemForm.ModelId);
    const qty = parseInt(itemForm.Qty);
    const unitPrice = parseFloat(itemForm.UnitPrice);

    if (isNaN(modelId) || modelId <= 0) {
      toast.error("Validation Error", {
        description: "Model ID must be a positive integer",
      });
      return;
    }

    if (isNaN(qty) || qty <= 0) {
      toast.error("Validation Error", {
        description: "Quantity must be a positive integer",
      });
      return;
    }

    if (isNaN(unitPrice) || unitPrice < 0) {
      toast.error("Validation Error", {
        description: "Unit Price must be a non-negative number",
      });
      return;
    }

    // Check for duplicate ModelId
    const existingItem = items.find((item) => item.ModelId === modelId);
    if (existingItem) {
      toast.error("Validation Error", {
        description: `Model ID ${modelId} already exists in the list. Please remove the existing item or update the quantity.`,
      });
      return;
    }

    const newItem = {
      ModelId: modelId,
      Qty: qty,
      UnitPrice: unitPrice,
    };

    setItems((prev) => [...prev, newItem]);
    setItemForm({
      ModelId: "",
      Qty: "",
      UnitPrice: "",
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
      const lineTotal = item.Qty * item.UnitPrice;
      return sum + lineTotal;
    }, 0);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Validate supplier
      if (!formData.SupplierId) {
        toast.error("Validation Error", {
          description: "Please select a supplier",
        });
        setLoading(false);
        return;
      }

      // Validate that selected supplier exists in the fetched suppliers list
      const selectedSupplier = suppliers.find(
        (s) => (s.SupplierId ?? s.supplierId ?? s.id)?.toString() === formData.SupplierId.toString()
      );
      
      if (!selectedSupplier) {
        toast.error("Validation Error", {
          description: "Selected supplier is not available. Please refresh the page and select a valid supplier.",
        });
        setLoading(false);
        return;
      }

      // Validate items
      if (items.length === 0) {
        toast.error("Validation Error", {
          description: "Please add at least one item",
        });
        setLoading(false);
        return;
      }

      // Validate all items have valid data
      const invalidItems = items.filter(
        (item) =>
          !item.ModelId ||
          !item.Qty ||
          item.Qty <= 0 ||
          !item.UnitPrice ||
          item.UnitPrice < 0
      );

      if (invalidItems.length > 0) {
        toast.error("Validation Error", {
          description: "Some items are invalid. Please check again.",
        });
        setLoading(false);
        return;
      }

      // Prepare payload
      const payload = {
        SupplierId: parseInt(formData.SupplierId),
        OrderDate: formData.OrderDate, // Format: YYYY-MM-DD (backend will parse to DateOnly)
        Items: items.map((item) => ({
          ModelId: parseInt(item.ModelId),
          Qty: parseInt(item.Qty),
          UnitPrice: parseFloat(item.UnitPrice),
        })),
      };

      console.log("[CREATE PO] Sending payload:", JSON.stringify(payload, null, 2));

      const result = await purchaseOrdersApi.create(payload);

      console.log("[CREATE PO] Success response:", result);

      const poNo = result?.poNo || result?.PoNo || "N/A";
      toast.success("Success", {
        description: `Purchase Order created successfully: ${poNo}`,
        duration: 3000,
      });

      // Small delay to ensure backend has processed
      await new Promise((resolve) => setTimeout(resolve, 500));

      router.push("/admin/purchase/orders");
      router.refresh();
    } catch (error) {
      console.error("[CREATE PO] Error:", error);
      console.error("[CREATE PO] Error details:", {
        message: error.message,
        status: error.status,
        stack: error.stack,
      });

      let errorMessage = "Failed to create Purchase Order";
      
      if (error.message) {
        if (error.message.includes("Supplier not found")) {
          errorMessage = "Supplier not found. Please select another supplier.";
        } else if (error.message.includes("model IDs do not exist")) {
          errorMessage = "Some Model IDs do not exist in the system. Please check again.";
        } else if (error.message.includes("at least one item")) {
          errorMessage = "Purchase Order must have at least one item.";
        } else if (error.message.includes("401") || error.message.includes("Unauthorized")) {
          errorMessage = "You are not logged in. Please log in again.";
        } else if (error.message.includes("403") || error.message.includes("Forbidden")) {
          errorMessage = "You do not have permission to create Purchase Order.";
        } else if (error.message.includes("Cannot connect") || error.message.includes("fetch")) {
          errorMessage = "Cannot connect to server. Please check if backend is running.";
        } else {
          errorMessage = error.message;
        }
      }

      toast.error("Error", {
        description: errorMessage,
        duration: 5000,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Create Purchase Order</h1>
        <p className="text-gray-600 mt-2">Create a new purchase order</p>
      </div>

      <Card className="max-w-4xl">
        <CardHeader>
          <CardTitle>Purchase Order Information</CardTitle>
          <CardDescription>
            Fill in the purchase order details. Please add at least one item.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="SupplierId">
                  Supplier <span className="text-red-500">*</span>
                </Label>
                <Select
                  value={formData.SupplierId || undefined}
                  onValueChange={handleSupplierChange}
                  disabled={loadingSuppliers}
                  required
                >
                  <SelectTrigger id="SupplierId" className="w-full">
                    <SelectValue placeholder={loadingSuppliers ? "Loading..." : "Select a supplier"} />
                  </SelectTrigger>
                  <SelectContent>
                    {loadingSuppliers ? (
                      <div className="px-2 py-1.5 text-sm text-gray-500">
                        Loading...
                      </div>
                    ) : suppliers.length === 0 ? (
                      <div className="px-2 py-1.5 text-sm text-gray-500">
                        No suppliers available in database
                      </div>
                    ) : (
                      suppliers.map((supplier, index) => {
                        // Handle both PascalCase and camelCase
                        const supplierId = supplier.SupplierId ?? supplier.supplierId ?? supplier.id;
                        const supplierName = supplier.Name ?? supplier.name ?? `Supplier #${supplierId}`;
                        
                        // All suppliers should have ID (already filtered in fetchSuppliers)
                        if (!supplierId) {
                          console.warn("[CREATE PO] Supplier missing ID (should not happen):", supplier);
                          return null;
                        }
                        
                        // Display Supplier Name - value is still Supplier ID for backend
                        return (
                          <SelectItem key={supplierId} value={supplierId.toString()}>
                            {supplierName}
                          </SelectItem>
                        );
                      }).filter(Boolean) // Remove null items (should not happen)
                    )}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="OrderDate">
                  Order Date <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="OrderDate"
                  name="OrderDate"
                  type="date"
                  value={formData.OrderDate}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            <div className="border-t pt-4">
              <h3 className="text-lg font-semibold mb-4">Items</h3>

              {!formData.SupplierId && (
                <div className="mb-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                  <p className="text-sm text-yellow-800">
                    Please select a supplier first to see available models.
                  </p>
                </div>
              )}

              <div className="space-y-4 mb-4">
                <div className="grid grid-cols-4 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="ModelId">
                      Model <span className="text-red-500">*</span>
                    </Label>
                    <Select
                      value={itemForm.ModelId || undefined}
                      onValueChange={(value) => {
                        setItemForm((prev) => ({
                          ...prev,
                          ModelId: value,
                        }));
                      }}
                      disabled={!formData.SupplierId || loadingModels}
                    >
                      <SelectTrigger id="ModelId" className="w-full">
                        <SelectValue 
                          placeholder={
                            !formData.SupplierId 
                              ? "Select supplier first" 
                              : loadingModels 
                              ? "Loading models..." 
                              : "Select a model"
                          } 
                        />
                      </SelectTrigger>
                      <SelectContent>
                        {!formData.SupplierId ? (
                          <div className="px-2 py-1.5 text-sm text-gray-500">
                            Please select a supplier first
                          </div>
                        ) : loadingModels ? (
                          <div className="px-2 py-1.5 text-sm text-gray-500">
                            Loading models...
                          </div>
                        ) : models.length === 0 ? (
                          <div className="px-2 py-1.5 text-sm text-gray-500">
                            No models available for this supplier
                          </div>
                        ) : (
                          models.map((model) => {
                            const modelId = model.ModelId ?? model.modelId ?? model.id;
                            const modelName = model.Name ?? model.name ?? `Model #${modelId}`;
                            const modelNo = model.ModelNo ?? model.modelNo ?? "";
                            const brandName = model.BrandName ?? model.brandName ?? "";
                            
                            return (
                              <SelectItem key={modelId} value={modelId.toString()}>
                                {modelName} {modelNo ? `(${modelNo})` : ""} {brandName ? `- ${brandName}` : ""}
                              </SelectItem>
                            );
                          })
                        )}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="Qty">
                      Quantity <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="Qty"
                      name="Qty"
                      type="number"
                      value={itemForm.Qty}
                      onChange={handleItemChange}
                      placeholder="Enter quantity"
                      min="1"
                    />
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
              </div>

              {items.length > 0 && (
                <div className="border rounded-lg p-4">
                  <div className="space-y-2">
                    {items.map((item, index) => {
                      const lineTotal = item.Qty * item.UnitPrice;
                      // Tìm model name từ danh sách models
                      const selectedModel = models.find(
                        (m) => (m.ModelId ?? m.modelId ?? m.id)?.toString() === item.ModelId?.toString()
                      );
                      const modelName = selectedModel 
                        ? `${selectedModel.Name ?? selectedModel.name ?? ""} ${selectedModel.ModelNo ? `(${selectedModel.ModelNo})` : ""}`.trim()
                        : `Model ID: ${item.ModelId}`;
                      
                      return (
                        <div
                          key={index}
                          className="flex items-center justify-between p-2 bg-gray-50 rounded"
                        >
                          <div className="flex-1 grid grid-cols-4 gap-4">
                            <span className="font-medium">{modelName}</span>
                            <span>Quantity: {item.Qty}</span>
                            <span>
                              Unit Price:{" "}
                              {new Intl.NumberFormat("vi-VN", {
                                style: "currency",
                                currency: "VND",
                              }).format(item.UnitPrice)}
                            </span>
                            <span className="font-semibold">
                              Total:{" "}
                              {new Intl.NumberFormat("vi-VN", {
                                style: "currency",
                                currency: "VND",
                              }).format(lineTotal)}
                            </span>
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
                      <span className="text-lg font-semibold">Total Amount:</span>
                      <span className="text-xl font-bold text-blue-600">
                        {new Intl.NumberFormat("vi-VN", {
                          style: "currency",
                          currency: "VND",
                        }).format(calculateTotal())}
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
                {loading ? "Creating..." : "Create Purchase Order"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
