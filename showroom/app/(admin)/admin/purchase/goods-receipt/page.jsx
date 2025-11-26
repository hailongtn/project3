"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { goodsReceiptsApi, purchaseOrdersApi, vehicleImagesApi } from "@/lib/api";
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
import { toast } from "sonner";
import { Plus, Trash2, Upload, Image as ImageIcon, X, CheckCircle2 } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function GoodsReceiptPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [poDetails, setPoDetails] = useState(null);
  const [loadingPO, setLoadingPO] = useState(false);
  const [poModels, setPoModels] = useState([]);

  const [formData, setFormData] = useState({
    PoId: "",
    WarehouseId: "1",
    ReceiptDate: new Date().toISOString().split("T")[0],
  });

  const [vehicleForm, setVehicleForm] = useState({
    ModelId: "",
    Vin: "",
    EngineNo: "",
    Color: "",
    Year: new Date().getFullYear().toString(),
    Mileage: "",
  });

  const [vehicles, setVehicles] = useState([]);
  const [vehicleImages, setVehicleImages] = useState({}); // { index: File }
  const [dragActive, setDragActive] = useState({}); // { index: boolean }

  // Fetch PO details when PO ID is provided
  // Generate VIN
  const generateVIN = (modelId, index) => {
    const timestamp = Date.now().toString().slice(-8); // Last 8 digits of timestamp
    const random = Math.random().toString(36).substring(2, 6).toUpperCase(); // 4 random chars
    return `VIN${modelId}-${index}-${timestamp}-${random}`.substring(0, 17).toUpperCase();
  };

  // Generate Engine No
  const generateEngineNo = (modelId, index) => {
    const timestamp = Date.now().toString().slice(-8);
    const random = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `ENG${modelId}-${index}-${timestamp}-${random}`.substring(0, 17).toUpperCase();
  };

  const fetchPODetails = async (poId) => {
    if (!poId) {
      setPoDetails(null);
      setPoModels([]);
      setVehicles([]);
      return;
    }

    try {
      setLoadingPO(true);
      console.log("[GR] Fetching PO with ID:", poId);
      const response = await purchaseOrdersApi.getById(poId);
      console.log("[GR] PO raw response:", response);
      
      // Handle different response formats
      let po = null;
      if (response?.data) {
        po = response.data;
      } else if (Array.isArray(response)) {
        po = response[0];
      } else if (response && typeof response === 'object') {
        po = response;
      }
      
      if (!po) {
        throw new Error("PO not found or invalid response format");
      }
      
      console.log("[GR] PO parsed:", po);
      console.log("[GR] PO Status:", po.Status, po.status);
      
      // Get status with case-insensitive check
      const poStatus = po.Status || po.status || "";
      const poNo = po.PoNo || po.poNo || po.PoId || po.poId || "N/A";
      
      // Frontend validation for PO status
      if (poStatus.toUpperCase() !== "RECEIVING") {
        toast.error("Validation Error", {
          description: `PO ${poNo} must be confirmed by supplier first (status must be RECEIVING). Current status: ${poStatus}`,
          duration: 7000,
        });
        setFormData((prev) => ({ ...prev, PoId: "" })); // Clear PO ID
        setPoDetails(null);
        setPoModels([]);
        setVehicles([]);
        return;
      }

      setPoDetails(po);
      
      // Extract models từ PO items - handle different response formats
      let items = [];
      if (po.Items) {
        items = Array.isArray(po.Items) ? po.Items : [];
      } else if (po.items) {
        items = Array.isArray(po.items) ? po.items : [];
      } else if (po.PurchaseOrderItems) {
        items = Array.isArray(po.PurchaseOrderItems) ? po.PurchaseOrderItems : [];
      } else if (po.purchaseOrderItems) {
        items = Array.isArray(po.purchaseOrderItems) ? po.purchaseOrderItems : [];
      }
      
      console.log("[GR] PO Items:", items);
      
      if (items.length === 0) {
        toast.warning("Warning", {
          description: "PO has no items",
        });
        setPoModels([]);
        setVehicles([]);
        return;
      }
      
      const modelsList = items.map((item) => ({
        ModelId: item.ModelId ?? item.modelId,
        ModelName: item.ModelName ?? item.modelName ?? `Model ${item.ModelId}`,
        ModelNo: item.ModelNo ?? item.modelNo ?? "",
        BrandName: item.BrandName ?? item.brandName ?? "",
        Qty: item.Qty ?? item.qty ?? 0,
        UnitPrice: item.UnitPrice ?? item.unitPrice ?? 0,
      }));
      setPoModels(modelsList);
      
      // Tự động tạo vehicles dựa trên số lượng trong PO
      const autoVehicles = [];
      let vehicleIndex = 0;
      items.forEach((item) => {
        const modelId = item.ModelId ?? item.modelId;
        const qty = item.Qty ?? item.qty ?? 0;
        
        if (!modelId || qty <= 0) {
          console.warn("[GR] Skipping invalid item:", item);
          return;
        }
        
        // Tạo qty dòng cho mỗi model với VIN và EngineNo tự động
        for (let i = 0; i < qty; i++) {
          autoVehicles.push({
            ModelId: modelId,
            Vin: generateVIN(modelId, vehicleIndex),
            EngineNo: generateEngineNo(modelId, vehicleIndex),
            Color: "",
            Year: new Date().getFullYear(),
            Mileage: 0,
          });
          vehicleIndex++;
        }
      });
      
      console.log("[GR] Created vehicles:", autoVehicles.length);
      setVehicles(autoVehicles);
      setVehicleForm({
        ModelId: "",
        Vin: "",
        EngineNo: "",
        Color: "",
        Year: new Date().getFullYear().toString(),
        Mileage: "",
      });
      
      toast.success("PO loaded", {
        description: `Loaded PO: ${poNo}. Status: ${poStatus}. Created ${autoVehicles.length} vehicle form(s).`,
        duration: 3000,
      });
    } catch (error) {
      console.error("[GR] Failed to fetch PO:", error);
      setPoDetails(null);
      setPoModels([]);
      setVehicles([]);
      toast.error("Error", {
        description: error.message || "Failed to load PO details. Please check PO ID.",
        duration: 5000,
      });
    } finally {
      setLoadingPO(false);
    }
  };

  const handleChange = async (e) => {
    const { name, value } = e.target;
    // For number inputs, allow empty string
    const processedValue = e.target.type === "number" ? (value === "" ? "" : value) : value;
    
    setFormData((prev) => ({
      ...prev,
      [name]: processedValue,
    }));

    // If PoId changed, fetch PO details
    if (name === "PoId" && processedValue && processedValue.trim() !== "") {
      const trimmed = processedValue.trim();
      let poIdValue = null;

      if (trimmed.toUpperCase().startsWith("PO-")) {
        // Fetch PO list to find PoId from PoNo - search through multiple pages
        // First try to find in RECEIVING status (most likely)
        try {
          let foundPO = null;
          let page = 1;
          const pageSize = 50;
          const maxPages = 20; // Search up to 20 pages (1000 records)
          
          console.log("[GR] Searching for PO No:", trimmed);
          
          // First, try searching in RECEIVING status only
          let searchStatuses = ["RECEIVING", null]; // Try RECEIVING first, then all
          
          for (const status of searchStatuses) {
            if (foundPO) break;
            
            page = 1;
            console.log(`[GR] Searching in status: ${status || "ALL"}`);
            
            while (page <= maxPages && !foundPO) {
              const response = await purchaseOrdersApi.getAll(status, page, pageSize);
              console.log(`[GR] Page ${page} (status: ${status || "ALL"}) response:`, response);
              
              // Handle different response formats
              let poArray = [];
              if (Array.isArray(response)) {
                poArray = response;
              } else if (response?.data && Array.isArray(response.data)) {
                poArray = response.data;
              } else if (response?.items && Array.isArray(response.items)) {
                poArray = response.items;
              }
              
              console.log(`[GR] Page ${page} has ${poArray.length} PO(s)`);
              
              foundPO = poArray.find((po) => {
                const poNo = (po.PoNo ?? po.poNo ?? "").toUpperCase();
                const searchNo = trimmed.toUpperCase();
                const match = poNo === searchNo;
                if (match) {
                  console.log("[GR] Found PO:", po);
                }
                return match;
              });
              
          if (foundPO) {
            poIdValue = foundPO.PoId ?? foundPO.poId ?? null;
                console.log("[GR] Found PO ID:", poIdValue);
                break;
              }
              
              // If we got fewer items than pageSize, we've reached the end
              if (poArray.length < pageSize) {
                console.log(`[GR] Reached end of PO list for status: ${status || "ALL"}`);
                break;
              }
              
              page++;
            }
          }
          
          if (!foundPO) {
            console.error("[GR] PO not found after searching", maxPages, "pages");
            toast.error("PO Not Found", {
              description: `PO No "${trimmed}" not found. Please check the PO No or enter PO ID directly.`,
              duration: 7000,
            });
          }
        } catch (error) {
          console.error("[GR] Failed to find PO:", error);
          toast.error("Error", {
            description: error.message || "Failed to search for PO. Please try entering PO ID directly.",
            duration: 5000,
          });
        }
      } else {
        const parsed = parseInt(trimmed);
        if (!isNaN(parsed) && parsed > 0) {
          poIdValue = parsed;
        }
      }

      if (poIdValue) {
        await fetchPODetails(poIdValue);
      } else {
        setPoDetails(null);
      }
    } else if (name === "PoId" && (!processedValue || processedValue.trim() === "")) {
      setPoDetails(null);
      setPoModels([]);
      setVehicles([]);
    }
  };

  const handleVehicleChange = (e) => {
    const { name, value } = e.target;
    setVehicleForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // Helper functions
  const getModelLimit = (modelId) => {
    if (!poDetails) return null;
    const poItems = poDetails.Items || poDetails.items || [];
    const poItem = poItems.find(
      (item) => (item.ModelId ?? item.modelId) === modelId
    );
    return poItem ? (poItem.Qty ?? poItem.qty ?? 0) : null;
  };

  const getModelCount = (modelId) => {
    return vehicles.filter((v) => v.ModelId === modelId).length;
  };

  const addVehicle = () => {
    if (!vehicleForm.ModelId || !vehicleForm.Vin || !vehicleForm.EngineNo) {
      toast.error("Validation Error", {
        description: "Please fill in Model ID, VIN, and Engine No",
      });
      return;
    }

    const modelId = parseInt(vehicleForm.ModelId);
    const year = vehicleForm.Year ? parseInt(vehicleForm.Year) : null;
    const mileage = parseInt(vehicleForm.Mileage) || 0;
    const vin = vehicleForm.Vin.trim().toUpperCase();
    const engineNo = vehicleForm.EngineNo.trim().toUpperCase();

    if (isNaN(modelId) || modelId <= 0) {
      toast.error("Validation Error", {
        description: "Model ID must be a positive integer",
      });
      return;
    }

    // ✅ Validate according to PO if PO is selected
    if (poDetails) {
      const poItems = poDetails.Items || poDetails.items || [];
      const poItem = poItems.find(
        (item) => (item.ModelId ?? item.modelId) === modelId
      );

      if (!poItem) {
        toast.error("Validation Error", {
          description: `Model ID ${modelId} is not in the selected PO. Please check the PO items.`,
        });
        return;
      }

      const poQty = poItem.Qty ?? poItem.qty ?? 0;
      const currentCount = vehicles.filter(
        (v) => v.ModelId === modelId
      ).length;

      if (currentCount >= poQty) {
        toast.error("Validation Error", {
          description: `Cannot add more vehicles. Model ID ${modelId} limit is ${poQty} (from PO). Already added: ${currentCount}`,
        });
        return;
      }
    }

    // Check for duplicate VIN in the list
    const duplicateVin = vehicles.find((v) => v.Vin.toUpperCase() === vin);
    if (duplicateVin) {
      toast.error("Validation Error", {
        description: "This VIN is already in the list",
      });
      return;
    }

    // Check for duplicate Engine No in the list
    const duplicateEngine = vehicles.find((v) => v.EngineNo.toUpperCase() === engineNo);
    if (duplicateEngine) {
      toast.error("Validation Error", {
        description: "This Engine No is already in the list",
      });
      return;
    }

    const newVehicle = {
      ModelId: modelId,
      Vin: vin,
      EngineNo: engineNo,
      Color: vehicleForm.Color.trim() || null,
      Year: year,
      Mileage: mileage,
    };

    setVehicles((prev) => [...prev, newVehicle]);
    setVehicleForm({
      ModelId: "",
      Vin: "",
      EngineNo: "",
      Color: "",
      Year: new Date().getFullYear().toString(),
      LandedCost: "",
    });

    toast.success("Success", {
      description: "Vehicle added to list",
    });
  };

  const removeVehicle = (index) => {
    setVehicles((prev) => prev.filter((_, i) => i !== index));
  };

  // Function để update vehicle tại index cụ thể
  const updateVehicle = (index, field, value) => {
    setVehicles((prev) => {
      const updated = [...prev];
      updated[index] = {
        ...updated[index],
        [field]: value,
      };
      return updated;
    });
  };

  // Function để handle image upload
  const handleImageUpload = (index, file) => {
    if (!file) return;
    
    // Validate file type
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      toast.error("Invalid file type", {
        description: "Only JPG, PNG, WebP are allowed",
      });
      return;
    }
    
    // Validate file size (5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast.error("File too large", {
        description: "File size must be less than 5MB",
      });
      return;
    }
    
    setVehicleImages((prev) => ({
      ...prev,
      [index]: file,
    }));
    
    toast.success("Image uploaded", {
      description: "Image ready to upload",
      duration: 2000,
    });
  };

  // Drag and drop handlers
  const handleDrag = (e, index) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive((prev) => ({ ...prev, [index]: true }));
    } else if (e.type === "dragleave") {
      setDragActive((prev) => ({ ...prev, [index]: false }));
    }
  };

  const handleDrop = (e, index) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive((prev) => ({ ...prev, [index]: false }));
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleImageUpload(index, e.dataTransfer.files[0]);
    }
  };

  // Format file size
  const formatFileSize = (bytes) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + " " + sizes[i];
  };

  // Function để remove image
  const removeImage = (index) => {
    setVehicleImages((prev) => {
      const updated = { ...prev };
      delete updated[index];
      return updated;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (vehicles.length === 0) {
        toast.error("Validation Error", {
          description: "Please add at least one vehicle",
        });
        setLoading(false);
        return;
      }

      // Validate PoId - parse from PoNo (PO-xxx) or direct number (PO is optional)
      let poIdValue = null;
      if (formData.PoId && formData.PoId.trim() !== "") {
        const trimmed = formData.PoId.trim();
        // Check if it's in format "PO-xxx" or just a number
        if (trimmed.toUpperCase().startsWith("PO-")) {
          // Fetch PO list to find PoId from PoNo - search through multiple pages
          try {
            let foundPO = null;
            let page = 1;
            const pageSize = 50;
            const maxPages = 20;
            
            // Try RECEIVING status first, then all
            const searchStatuses = ["RECEIVING", null];
            
            for (const status of searchStatuses) {
              if (foundPO) break;
              page = 1;
              
              while (page <= maxPages && !foundPO) {
                const response = await purchaseOrdersApi.getAll(status, page, pageSize);
                let poArray = [];
                if (Array.isArray(response)) {
                  poArray = response;
                } else if (response?.data && Array.isArray(response.data)) {
                  poArray = response.data;
                } else if (response?.items && Array.isArray(response.items)) {
                  poArray = response.items;
                }
                
                foundPO = poArray.find(
              (po) => (po.PoNo ?? po.poNo ?? "").toUpperCase() === trimmed.toUpperCase()
            );
            
            if (foundPO) {
              poIdValue = foundPO.PoId ?? foundPO.poId ?? null;
                  break;
                }
                
                if (poArray.length < pageSize) break;
                page++;
              }
            }
            
            if (!foundPO) {
              // PO not found, but allow submission without PO (PO is optional)
              console.warn("[GR] PO not found:", trimmed, "- proceeding without PO");
              toast.warning("PO Not Found", {
                description: `PO No "${trimmed}" not found. Creating GR without PO reference.`,
                duration: 5000,
              });
              poIdValue = null; // Clear PO ID if not found
            }
          } catch (error) {
            console.error("[GR] Failed to fetch PO list:", error);
            // Allow submission even if PO validation fails (PO is optional)
            toast.warning("PO Validation Warning", {
              description: "Could not validate PO. Creating GR without PO reference.",
              duration: 5000,
            });
            poIdValue = null;
          }
        } else {
          // Direct number input (PoId)
          const parsed = parseInt(trimmed);
          if (!isNaN(parsed) && parsed > 0) {
            poIdValue = parsed;
          } else {
            // Invalid PO ID format, but allow submission without PO
            console.warn("[GR] Invalid PO ID format:", trimmed, "- proceeding without PO");
            toast.warning("Invalid PO ID", {
              description: "PO ID format is invalid. Creating GR without PO reference.",
              duration: 5000,
            });
            poIdValue = null;
          }
        }
      }

      // Final validation: check for duplicates in the list
      const vins = vehicles.map((v) => v.Vin.toUpperCase());
      const engineNos = vehicles.map((v) => v.EngineNo.toUpperCase());
      const duplicateVins = vins.filter((v, i) => vins.indexOf(v) !== i);
      const duplicateEngines = engineNos.filter((e, i) => engineNos.indexOf(e) !== i);

      if (duplicateVins.length > 0) {
        toast.error("Validation Error", {
          description: "Duplicate VINs found in the list. Please remove duplicates.",
        });
        setLoading(false);
        return;
      }

      if (duplicateEngines.length > 0) {
        toast.error("Validation Error", {
          description: "Duplicate Engine Nos found in the list. Please remove duplicates.",
        });
        setLoading(false);
        return;
      }

      const payload = {
        PoId: poIdValue || null, // PO is optional
        WarehouseId: parseInt(formData.WarehouseId),
        ReceiptDate: formData.ReceiptDate,
        Vehicles: vehicles.map((v) => ({
          ModelId: parseInt(v.ModelId),
          Vin: v.Vin,
          EngineNo: v.EngineNo,
          Color: v.Color && v.Color.trim() !== "" ? v.Color.trim() : null,
          Year: v.Year ? parseInt(v.Year) : null,
          Mileage: parseInt(v.Mileage) || 0,
        })),
      };

      console.log("[GR CREATE] Payload:", JSON.stringify(payload, null, 2));

      const result = await goodsReceiptsApi.create(payload);
      console.log("[GR CREATE] Response:", result);
      
      const grNo = result?.grNo || result?.GrNo || result?.gr?.GrNo || "N/A";
      
      // Upload images for vehicles if any
      if (Object.keys(vehicleImages).length > 0) {
        try {
          // Get vehicle IDs from response or fetch GR details
          const grId = result?.grId ?? result?.GrId;
          let vehicleIds = [];
          
          // Try to get vehicles from response first
          if (result?.Vehicles && Array.isArray(result.Vehicles)) {
            vehicleIds = result.Vehicles.map(v => v.VehicleId ?? v.vehicleId).filter(Boolean);
          } else if (grId) {
            // Fallback: fetch GR details to get vehicle IDs
            const grDetails = await goodsReceiptsApi.getById(grId);
            const grItems = grDetails?.Items ?? grDetails?.items ?? [];
            vehicleIds = grItems.map(item => item.VehicleId ?? item.vehicleId).filter(Boolean);
          }
          
          if (vehicleIds.length > 0) {
            const uploadPromises = [];
            
            for (const [indexStr, imageFile] of Object.entries(vehicleImages)) {
              const index = parseInt(indexStr);
              if (isNaN(index) || index < 0 || index >= vehicleIds.length) continue;
              
              const vehicleId = vehicleIds[index];
              
              if (vehicleId && imageFile) {
                uploadPromises.push(
                  vehicleImagesApi.upload(vehicleId, imageFile, "INSPECTION")
                    .catch((err) => {
                      console.error(`[GR CREATE] Failed to upload image for vehicle ${vehicleId}:`, err);
                      return null;
                    })
                );
              }
            }
            
            if (uploadPromises.length > 0) {
              await Promise.all(uploadPromises);
              console.log("[GR CREATE] Images uploaded successfully");
            }
          }
        } catch (imageError) {
          console.error("[GR CREATE] Error uploading images:", imageError);
          // Continue even if image upload fails
        }
      }
      
      toast.success("Success", {
        description: `Goods Receipt created successfully: ${grNo}. Service orders created for inspection.`,
        duration: 5000,
      });

      await new Promise((resolve) => setTimeout(resolve, 500));
      router.push("/admin/purchase/goods-receipt/list");
      router.refresh();
    } catch (error) {
      console.error("[GR CREATE] Error:", error);
      console.error("[GR CREATE] Error details:", {
        message: error.message,
        status: error.status,
        stack: error.stack,
      });

      let errorMessage = "Failed to create Goods Receipt";
      
      if (error.message) {
        if (error.message.includes("VIN/EngineNo already exist")) {
          errorMessage = "Some VIN or Engine No already exists in the system. Please check again.";
        } else if (error.message.includes("Model IDs not found")) {
          errorMessage = "Some Model IDs do not exist. Please verify the Model IDs.";
        } else if (error.message.includes("Warehouse not found")) {
          errorMessage = "Warehouse not found. Please check the Warehouse ID.";
        } else if (error.message.includes("PO not found")) {
          errorMessage = "Purchase Order not found. Please select a valid PO or leave it empty.";
        } else if (error.message.includes("is not in PO") || error.message.includes("only allows")) {
          // PO quantity validation errors
          errorMessage = error.message;
        } else {
          errorMessage = error.message;
        }
      }

      toast.error("Error", {
        description: errorMessage,
        duration: 7000,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="px-8 pt-8 pb-12">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Create Goods Receipt</h1>
        <p className="text-gray-600 mt-2">Create a new goods receipt for vehicles</p>
      </div>

      <Card className="max-w-4xl">
        <CardHeader>
          <CardTitle>Goods Receipt Information</CardTitle>
          <CardDescription>
            Fill in the goods receipt details. Vehicles will be created and service orders will be generated for inspection.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="PoId">Purchase Order ID</Label>
                <Input
                  id="PoId"
                  name="PoId"
                  type="text"
                  value={formData.PoId || ""}
                  onChange={handleChange}
                  placeholder="Enter ( PO-xxx )"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="WarehouseId">
                  Warehouse ID <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="WarehouseId"
                  name="WarehouseId"
                  type="number"
                  value={formData.WarehouseId}
                  onChange={handleChange}
                  min="1"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="ReceiptDate">
                  Receipt Date <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="ReceiptDate"
                  name="ReceiptDate"
                  type="date"
                  value={formData.ReceiptDate}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            {/* PO Information Card */}
            {poDetails && (
              <Card className="bg-blue-50 border-blue-200">
                <CardContent className="pt-6">
                  <div className="flex items-start gap-3">
                    <div className="flex-1">
                      <h4 className="font-semibold text-blue-900 mb-2">
                        PO: {poDetails.PoNo || poDetails.poNo}
                      </h4>
                      <div className="text-sm text-blue-800 space-y-1">
                        <p className="font-medium mb-2">Model limits from PO:</p>
                        <ul className="list-disc list-inside space-y-1">
                          {(poDetails.Items || poDetails.items || []).map((item) => {
                            const modelId = item.ModelId ?? item.modelId;
                            const modelName = item.ModelName ?? item.modelName ?? `Model ${modelId}`;
                            const supplierName = poDetails.SupplierName ?? poDetails.supplierName ?? "";
                            const modelDisplay = supplierName ? `${modelName} - ${supplierName}` : modelName;
                            const qty = item.Qty ?? item.qty ?? 0;
                            const currentCount = getModelCount(modelId);
                            const isLimitReached = currentCount >= qty;
                            return (
                              <li key={modelId} className={isLimitReached ? "text-red-600 font-semibold" : ""}>
                                {modelDisplay}: {currentCount} / {qty} vehicles
                                {isLimitReached && (
                                  <span className="ml-2">(Limit reached)</span>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {loadingPO && (
              <div className="text-sm text-gray-500 text-center py-2">
                Loading PO details...
              </div>
            )}

            <div className="border-t pt-4">
              <h3 className="text-lg font-semibold mb-4">Vehicles</h3>

              {!poDetails && (
                <div className="mb-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                  <p className="text-sm text-yellow-800">
                    Please select a PO first to auto-generate vehicle forms.
                  </p>
                </div>
              )}

              {poDetails && vehicles.length > 0 && (
                <div className="space-y-4 mb-4">
                  {vehicles.map((vehicle, index) => {
                    const modelInfo = poModels.find(
                      (m) => m.ModelId?.toString() === vehicle.ModelId?.toString()
                    );
                    const modelName = modelInfo?.ModelName ?? modelInfo?.modelName ?? `Model ${vehicle.ModelId}`;
                    const supplierName = poDetails?.SupplierName ?? poDetails?.supplierName ?? "";
                    const displayModelName = supplierName ? `${modelName} - ${supplierName}` : modelName;
                    
                    return (
                      <Card key={index} className="p-4">
                        <div className="flex items-center justify-between mb-3">
                          <h4 className="font-semibold text-sm text-gray-700">
                            Vehicle #{index + 1}
                          </h4>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => removeVehicle(index)}
                            className="text-red-600 hover:text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="h-4 w-4 mr-1" />
                            Remove
                          </Button>
                        </div>
                        <div className="grid grid-cols-6 gap-4">
                          <div className="space-y-2">
                            <Label>
                              Model <span className="text-red-500">*</span>
                            </Label>
                            <div className="p-2 bg-gray-50 rounded border">
                              <span className="text-sm font-medium">{displayModelName}</span>
                            </div>
                          </div>
                          <div className="space-y-2">
                            <Label>
                              VIN <span className="text-red-500">*</span>
                            </Label>
                            <Input
                              value={vehicle.Vin || ""}
                              onChange={(e) => updateVehicle(index, "Vin", e.target.value.toUpperCase())}
                              placeholder="VIN"
                              className="font-mono uppercase"
                              style={{ textTransform: "uppercase" }}
                            />
                          </div>
                          <div className="space-y-2">
                            <Label>
                              Engine No <span className="text-red-500">*</span>
                            </Label>
                            <Input
                              value={vehicle.EngineNo || ""}
                              onChange={(e) => updateVehicle(index, "EngineNo", e.target.value.toUpperCase())}
                              placeholder="Engine No"
                              className="font-mono uppercase"
                              style={{ textTransform: "uppercase" }}
                            />
                          </div>
                          <div className="space-y-2">
                            <Label>Color</Label>
                            <Input
                              value={vehicle.Color || ""}
                              onChange={(e) => updateVehicle(index, "Color", e.target.value)}
                              placeholder="Color"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label>Year</Label>
                            <Input
                              type="number"
                              value={vehicle.Year || ""}
                              onChange={(e) => updateVehicle(index, "Year", e.target.value ? parseInt(e.target.value) : null)}
                              placeholder="Year"
                              min="1900"
                              max={new Date().getFullYear() + 1}
                            />
                          </div>
                          <div className="space-y-2">
                            <Label>Mileage</Label>
                            <Input
                              type="number"
                              value={vehicle.Mileage || ""}
                              onChange={(e) => updateVehicle(index, "Mileage", e.target.value ? parseInt(e.target.value) : 0)}
                              placeholder="0"
                              min="0"
                              step="1"
                            />
                          </div>
                        </div>
                        
                        {/* Image Upload Section */}
                        <div className="mt-4 pt-4 border-t">
                          <Label className="text-base font-semibold mb-3 block">
                            Vehicle Image
                          </Label>
                          
                          {!vehicleImages[index] ? (
                            <div
                              onDragEnter={(e) => handleDrag(e, index)}
                              onDragLeave={(e) => handleDrag(e, index)}
                              onDragOver={(e) => handleDrag(e, index)}
                              onDrop={(e) => handleDrop(e, index)}
                              className={`
                                relative border-2 border-dashed rounded-xl p-8 transition-all duration-300
                                ${dragActive[index] 
                                  ? "border-blue-500 bg-blue-50 scale-[1.02]" 
                                  : "border-gray-300 hover:border-blue-400 hover:bg-gray-50"
                                }
                                cursor-pointer group
                              `}
                              onClick={() => {
                                const input = document.getElementById(`image-upload-${index}`);
                                input?.click();
                              }}
                            >
                              <input
                                id={`image-upload-${index}`}
                              type="file"
                              accept="image/jpeg,image/jpg,image/png,image/webp"
                                className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  handleImageUpload(index, file);
                                }
                              }}
                            />
                              <div className="flex flex-col items-center justify-center space-y-4">
                                <div className={`
                                  p-4 rounded-full transition-all duration-300
                                  ${dragActive[index] 
                                    ? "bg-blue-100" 
                                    : "bg-gray-100 group-hover:bg-blue-50"
                                  }
                                `}>
                                  <Upload className={`
                                    h-8 w-8 transition-colors duration-300
                                    ${dragActive[index] ? "text-blue-600" : "text-gray-400 group-hover:text-blue-500"}
                                  `} />
                                </div>
                                <div className="text-center space-y-1">
                                  <p className="text-sm font-medium text-gray-700">
                                    {dragActive[index] ? "Drop image here" : "Click to upload or drag and drop"}
                                  </p>
                                  <p className="text-xs text-gray-500">
                                    JPG, PNG, WebP (max 5MB)
                                  </p>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-3">
                              <div className="relative group">
                                <div className="relative overflow-hidden rounded-lg border-2 border-gray-200 bg-gray-50">
                                <img
                                  src={URL.createObjectURL(vehicleImages[index])}
                                  alt="Vehicle preview"
                                    className="w-full h-64 object-cover transition-transform duration-300 group-hover:scale-105"
                                  />
                                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                                  <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                                    <Button
                                      type="button"
                                      variant="destructive"
                                      size="sm"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        removeImage(index);
                                      }}
                                      className="h-8 w-8 rounded-full p-0 shadow-lg"
                                    >
                                      <X className="h-4 w-4" />
                                    </Button>
                                  </div>
                                  <div className="absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-black/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                                    <div className="flex items-center justify-between text-white text-xs">
                                      <div className="flex items-center gap-2">
                                        <ImageIcon className="h-3 w-3" />
                                        <span className="font-medium truncate max-w-[200px]">
                                          {vehicleImages[index].name}
                                        </span>
                                      </div>
                                      <span className="text-gray-300">
                                        {formatFileSize(vehicleImages[index].size)}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              </div>
                              
                              <div className="flex items-center justify-between p-3 bg-green-50 border border-green-200 rounded-lg">
                                <div className="flex items-center gap-2">
                                  <CheckCircle2 className="h-4 w-4 text-green-600" />
                                  <span className="text-sm font-medium text-green-800">
                                    Image ready to upload
                                  </span>
                                </div>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => removeImage(index)}
                                  className="text-red-600 hover:text-red-700 hover:bg-red-50 h-8"
                                >
                                  <X className="h-4 w-4 mr-1" />
                                  Remove
                                </Button>
                              </div>
                              
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  const input = document.getElementById(`image-upload-${index}`);
                                  input?.click();
                                }}
                                className="w-full"
                              >
                                <Upload className="h-4 w-4 mr-2" />
                                Change Image
                              </Button>
                              <input
                                id={`image-upload-${index}`}
                                type="file"
                                accept="image/jpeg,image/jpg,image/png,image/webp"
                                className="hidden"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) {
                                    handleImageUpload(index, file);
                                  }
                                }}
                              />
                              </div>
                            )}
                        </div>
                      </Card>
                    );
                  })}
                </div>
              )}

              {/* Nút Add Vehicle thêm (nếu muốn thêm thủ công) */}
              {poDetails && (
                <div className="mb-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={addVehicle}
                    className="w-full"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Add Additional Vehicle
                  </Button>
                </div>
              )}

              {vehicles.length > 0 && (
                <div className="mt-4 pt-4 border-t">
                  <div className="flex justify-between items-center">
                    <span className="text-lg font-semibold">Total Vehicles:</span>
                    <span className="text-xl font-bold text-blue-600">{vehicles.length}</span>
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
              <Button type="submit" disabled={loading || vehicles.length === 0}>
                {loading ? "Creating..." : "Create Goods Receipt"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
