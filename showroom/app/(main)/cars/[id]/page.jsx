"use client";

import React, { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { CarDetailsFrontend } from "./components/car-details-frontend";
import Breadcrumb from "@/components/breadcrumb";
import { vehiclesApi, vehicleImagesApi } from "@/lib/api";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:5015";

const CarPage = () => {
  const params = useParams();
  const { id } = params;
  const [loading, setLoading] = useState(true);
  const [car, setCar] = useState(null);
  const [testDriveInfo, setTestDriveInfo] = useState({
    userTestDrive: null,
    dealership: {
      address: "123 Main Street, Downtown, City 12345",
      phone: "+1 (555) 123-4567",
      email: "info@vehiql.com",
      workingHours: [
        { dayOfWeek: "MONDAY", isOpen: true, openTime: "09:00", closeTime: "18:00" },
        { dayOfWeek: "TUESDAY", isOpen: true, openTime: "09:00", closeTime: "18:00" },
        { dayOfWeek: "WEDNESDAY", isOpen: true, openTime: "09:00", closeTime: "18:00" },
        { dayOfWeek: "THURSDAY", isOpen: true, openTime: "09:00", closeTime: "18:00" },
        { dayOfWeek: "FRIDAY", isOpen: true, openTime: "09:00", closeTime: "18:00" },
        { dayOfWeek: "SATURDAY", isOpen: true, openTime: "10:00", closeTime: "16:00" },
        { dayOfWeek: "SUNDAY", isOpen: false, openTime: "", closeTime: "" },
      ],
    },
  });

  useEffect(() => {
    if (id) {
      fetchCarDetails();
    }
  }, [id]);

  const fetchCarDetails = async () => {
    try {
      setLoading(true);
      
      // Fetch vehicle data using public endpoint (no auth required)
      const vehicleData = await vehiclesApi.getPublicById(id);
      console.log("[Car Detail] Vehicle data:", vehicleData);
      
      // Transform backend data to frontend format
      const vehicle = vehicleData?.data || vehicleData || {};
      
      // Try to get images from vehicle response first
      let images = vehicle.VehicleImages || vehicle.vehicleImages || [];
      console.log("[Car Detail] Images from vehicle response:", images);
      
      // If no images in vehicle response, fetch separately
      if (!Array.isArray(images) || images.length === 0) {
        try {
          const imagesData = await vehicleImagesApi.getByVehicle(id);
          images = Array.isArray(imagesData) ? imagesData : [];
          console.log("[Car Detail] Images from API:", images);
        } catch (imageError) {
          console.error("[Car Detail] Failed to fetch images:", imageError);
          images = [];
        }
      }
      
      // Build image URLs
      const imageUrls = images
        .map((img) => {
          const url = img.Url || img.url || "";
          if (!url) return null;
          
          // If already a full URL, use it
          if (url.startsWith("http://") || url.startsWith("https://")) {
            return url;
          }
          
          // Build full URL from relative path
          const imagePath = url.startsWith("/") ? url : `/${url}`;
          const fullUrl = `${BACKEND_URL}${imagePath}`;
          console.log("[Car Detail] Built image URL:", fullUrl, "from path:", url);
          return fullUrl;
        })
        .filter(Boolean);
      
      console.log("[Car Detail] Final image URLs:", imageUrls);
      
      // Fallback to default image if no images
      if (imageUrls.length === 0) {
        console.warn("[Car Detail] No images found, using fallback");
        imageUrls.push("/1.png");
      }
      
      // Extract make from BrandName or ModelName
      const brandName = vehicle.BrandName || vehicle.brandName || "";
      const modelName = vehicle.ModelName || vehicle.modelName || "Unknown";
      const make = brandName || modelName.split(" ")[0];
      
      // Transform to frontend format
      const transformedCar = {
        id: vehicle.VehicleId || vehicle.vehicleId || id,
        modelId: vehicle.ModelId || vehicle.modelId, // Add ModelId for reservation
        year: vehicle.Year || vehicle.year || new Date().getFullYear(),
        make: make,
        model: modelName,
        price: vehicle.BasePrice || vehicle.basePrice || 0,
        bodyType: vehicle.BodyType || vehicle.bodyType || "Sedan",
        fuelType: vehicle.FuelType || vehicle.fuelType || "Gasoline",
        transmission: vehicle.Transmission || vehicle.transmission || "Automatic",
        mileage: vehicle.Mileage || vehicle.mileage || 0,
        color: vehicle.Color || vehicle.color || "Unknown",
        seats: vehicle.Seats || vehicle.seats || 5,
        status: vehicle.Status || vehicle.status || "AVAILABLE",
        wishlisted: false,
        description: vehicle.Description || vehicle.description || `Experience the ${vehicle.Year || new Date().getFullYear()} ${make} ${modelName}. This premium vehicle offers exceptional performance, advanced safety features, and a luxurious interior that makes every drive a pleasure.`,
        images: imageUrls,
      };
      
      console.log("[Car Detail] Transformed car:", transformedCar);
      setCar(transformedCar);
    } catch (error) {
      console.error("[Car Detail] Failed to fetch car:", error);
      toast.error("Error", {
        description: error.message || "Failed to load car details",
      });
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <Breadcrumb />
        <div className="flex items-center justify-center h-64">
          <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
          <span className="ml-2 text-gray-600">Loading car details...</span>
        </div>
      </div>
    );
  }

  if (!car) {
    return (
      <div className="container mx-auto px-4 py-8">
        <Breadcrumb />
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Car Not Found</h2>
            <p className="text-gray-600">The car you're looking for doesn't exist.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <Breadcrumb />
      <CarDetailsFrontend car={car} testDriveInfo={testDriveInfo} />
    </div>
  );
};

export default CarPage;
