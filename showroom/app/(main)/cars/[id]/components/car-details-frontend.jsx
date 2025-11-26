"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AlertCircle } from "lucide-react";
import { vehicleRequestsApi } from "@/lib/api";
import {
  Car,
  Fuel,
  Gauge,
  LocateFixed,
  Share2,
  Heart,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatCurrency } from "@/lib/helpers";
import { format } from "date-fns";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Calendar as CalendarIcon } from "lucide-react";

// Mock data cho car
const mockCar = {
  id: 1,
  year: 2023,
  make: "Toyota",
  model: "Camry XLE",
  price: 32900,
  bodyType: "Sedan",
  fuelType: "Hybrid",
  transmission: "Automatic",
  mileage: 15000,
  color: "Pearl White",
  seats: 5,
  status: "AVAILABLE",
  wishlisted: false,
  description: `Experience the perfect blend of style, performance, and efficiency with the 2023 Toyota Camry XLE. This premium sedan offers exceptional fuel economy, advanced safety features, and a luxurious interior that makes every drive a pleasure.

Key highlights:
• Hybrid powertrain for exceptional fuel efficiency
• Spacious and comfortable interior with premium materials
• Advanced Toyota Safety Sense 2.5+ suite
• Apple CarPlay and Android Auto compatibility
• Premium audio system with JBL speakers
• Panoramic moonroof for an open-air experience

Perfect for daily commuting or long road trips, this Camry combines reliability with modern technology.`,
  images: [
    "/1.png",
    "/2.webp",
    "/3.jpg",
  ],
};

// Mock data cho testDriveInfo
const mockTestDriveInfo = {
  userTestDrive: null, // null nếu chưa book, hoặc object nếu đã book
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
};

export function CarDetailsFrontend({ 
  car = mockCar, 
  testDriveInfo = mockTestDriveInfo 
}) {
  const router = useRouter();
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [isWishlisted, setIsWishlisted] = useState(car.wishlisted || false);
  const [savingCar, setSavingCar] = useState(false);
  const [reservationForm, setReservationForm] = useState({
    name: "",
    email: "",
    phone: "",
    visitDate: "",
  });
  const [submittingReservation, setSubmittingReservation] = useState(false);

  // Handle save car - Frontend only, không cần backend
  const handleSaveCar = async () => {
    setSavingCar(true);
    
    // Simulate API call delay
    await new Promise((resolve) => setTimeout(resolve, 500));
    
    setIsWishlisted(!isWishlisted);
    toast.success(
      isWishlisted 
        ? "Removed from favorites" 
        : "Added to favorites"
    );
    
    setSavingCar(false);
  };

  // Handle share
  const handleShare = () => {
    if (navigator.share) {
      navigator
        .share({
          title: `${car.year} ${car.make} ${car.model}`,
          text: `Check out this ${car.year} ${car.make} ${car.model} on Vehiql!`,
          url: window.location.href,
        })
        .catch((error) => {
          console.log("Error sharing", error);
          copyToClipboard();
        });
    } else {
      copyToClipboard();
    }
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(window.location.href);
    toast.success("Link copied to clipboard");
  };

  // Handle reservation form change
  const handleReservationChange = (e) => {
    const { name, value } = e.target;
    setReservationForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // Handle reservation submit
  const handleReservationSubmit = async (e) => {
    e.preventDefault();
    
    // Validation
    if (!reservationForm.name.trim()) {
      toast.error("Error", {
        description: "Please enter your name",
      });
      return;
    }
    
    if (!reservationForm.email.trim()) {
      toast.error("Error", {
        description: "Please enter your email",
      });
      return;
    }
    
    if (!reservationForm.phone.trim()) {
      toast.error("Error", {
        description: "Please enter your phone number",
      });
      return;
    }
    
    if (!reservationForm.visitDate) {
      toast.error("Error", {
        description: "Please select a visit date",
      });
      return;
    }
    
    try {
      setSubmittingReservation(true);
      
      // Get ModelId from car (car should have modelId from backend)
      // If not available, try to extract from car data
      const modelId = car.modelId || car.ModelId;
      
      if (!modelId) {
        toast.error("Error", {
          description: "Car model information is missing. Please refresh the page.",
        });
        return;
      }
      
      // Call API to submit reservation
      const requestData = {
        ModelId: modelId,
        VehicleId: car.id || null, // Optional: include if available
        FullName: reservationForm.name.trim(),
        Email: reservationForm.email.trim(),
        Phone: reservationForm.phone.trim(),
        Content: `Customer wants to visit showroom on ${reservationForm.visitDate}`,
        Source: "WEB",
        PreferredColor: car.color || null,
      };
      
      const response = await vehicleRequestsApi.create(requestData);
      
      toast.success("Success", {
        description: "Your reservation has been submitted successfully. We will contact you soon!",
      });
      
      // Reset form
      setReservationForm({
        name: "",
        email: "",
        phone: "",
        visitDate: "",
      });
    } catch (error) {
      console.error("[Reservation] Error:", error);
      toast.error("Error", {
        description: error.message || "Failed to submit reservation. Please try again.",
      });
    } finally {
      setSubmittingReservation(false);
    }
  };

  return (
    <div>
      <div className="flex flex-col lg:flex-row gap-8">
        {/* Image Gallery */}
        <div className="w-full lg:w-7/12">
          <div className="aspect-video rounded-lg overflow-hidden relative mb-4 bg-gray-200">
            {car.images && car.images.length > 0 ? (
              car.images[currentImageIndex]?.startsWith('http') ? (
                // Use regular img tag for external URLs
                <img
                  src={car.images[currentImageIndex]}
                  alt={`${car.year} ${car.make} ${car.model}`}
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    console.error("[Car Detail] Image load error:", car.images[currentImageIndex]);
                    e.target.style.display = 'none';
                    const fallback = e.target.nextElementSibling;
                    if (fallback) fallback.style.display = 'flex';
                  }}
                />
              ) : (
                // Use Next.js Image for local/relative URLs
                <Image
                  src={car.images[currentImageIndex]}
                  alt={`${car.year} ${car.make} ${car.model}`}
                  fill
                  className="object-cover"
                  priority
                  onError={(e) => {
                    console.error("[Car Detail] Image load error:", car.images[currentImageIndex]);
                  }}
                />
              )
            ) : (
              <div className="w-full h-full bg-gray-200 flex items-center justify-center">
                <Car className="h-24 w-24 text-gray-400" />
              </div>
            )}
            {/* Fallback placeholder */}
            <div className="w-full h-full bg-gray-200 flex items-center justify-center hidden">
              <Car className="h-24 w-24 text-gray-400" />
            </div>
          </div>

          {/* Thumbnails */}
          {car.images && car.images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-2">
              {car.images.map((image, index) => (
                <div
                  key={index}
                  className={`relative cursor-pointer rounded-md h-20 w-24 flex-shrink-0 transition ${
                    index === currentImageIndex
                      ? "border-2 border-blue-600"
                      : "opacity-70 hover:opacity-100"
                  }`}
                  onClick={() => setCurrentImageIndex(index)}
                >
                  {image?.startsWith('http') ? (
                    <img
                      src={image}
                      alt={`${car.year} ${car.make} ${car.model} - view ${index + 1}`}
                      className="w-full h-full object-cover rounded-md"
                      onError={(e) => {
                        console.error("[Car Detail] Thumbnail load error:", image);
                        e.target.style.display = 'none';
                      }}
                    />
                  ) : (
                    <Image
                      src={image}
                      alt={`${car.year} ${car.make} ${car.model} - view ${index + 1}`}
                      fill
                      className="object-cover rounded-md"
                      onError={(e) => {
                        console.error("[Car Detail] Thumbnail load error:", image);
                      }}
                    />
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Secondary Actions */}
          <div className="flex mt-4 gap-4">
            <Button
              variant="outline"
              className={`flex items-center gap-2 flex-1 ${
                isWishlisted ? "text-red-500" : ""
              }`}
              onClick={handleSaveCar}
              disabled={savingCar}
            >
              <Heart
                className={`h-5 w-5 ${isWishlisted ? "fill-red-500" : ""}`}
              />
              {isWishlisted ? "Saved" : "Save"}
            </Button>
            <Button
              variant="outline"
              className="flex items-center gap-2 flex-1"
              onClick={handleShare}
            >
              <Share2 className="h-5 w-5" />
              Share
            </Button>
          </div>
        </div>

        {/* Car Details */}
        <div className="w-full lg:w-5/12">
          <div className="flex items-center justify-between">
            <Badge className="mb-2">{car.bodyType}</Badge>
          </div>

          <h1 className="text-4xl font-bold mb-1">
            {car.year} {car.model}
          </h1>

          <div className="text-2xl font-bold text-blue-600">
            {formatCurrency(car.price)}
          </div>

          {/* Quick Stats */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4 my-6">
            <div className="flex items-center gap-2">
              <Gauge className="text-gray-500 h-5 w-5" />
              <span>{car.mileage.toLocaleString()} miles</span>
            </div>
            <div className="flex items-center gap-2">
              <Fuel className="text-gray-500 h-5 w-5" />
              <span>{car.fuelType}</span>
            </div>
            <div className="flex items-center gap-2">
              <Car className="text-gray-500 h-5 w-5" />
              <span>{car.transmission}</span>
            </div>
          </div>

          {/* Reservation Form */}
          <Card className="my-6">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 text-lg font-medium mb-4">
                <CalendarIcon className="h-5 w-5 text-blue-600" />
                <h3>Make a Reservation</h3>
              </div>
              <form onSubmit={handleReservationSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="reservation-name">
                    Name <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="reservation-name"
                    name="name"
                    type="text"
                    placeholder="Enter your full name"
                    value={reservationForm.name}
                    onChange={handleReservationChange}
                    required
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="reservation-email">
                    Email <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="reservation-email"
                    name="email"
                    type="email"
                    placeholder="Enter your email address"
                    value={reservationForm.email}
                    onChange={handleReservationChange}
                    required
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="reservation-phone">
                    Phone <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="reservation-phone"
                    name="phone"
                    type="tel"
                    placeholder="Enter your phone number"
                    value={reservationForm.phone}
                    onChange={handleReservationChange}
                    required
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="reservation-visit-date">
                    Date Customer Come Showroom <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="reservation-visit-date"
                    name="visitDate"
                    type="date"
                    min={new Date().toISOString().split("T")[0]}
                    value={reservationForm.visitDate}
                    onChange={handleReservationChange}
                    required
                  />
                </div>
                
                <Button 
                  type="submit" 
                  className="w-full"
                  disabled={submittingReservation}
                >
                  {submittingReservation ? "Submitting..." : "Submit Reservation"}
                </Button>
              </form>
            </CardContent>
          </Card>

          {(car.status === "SOLD" || car.status === "UNAVAILABLE") && (
            <Alert variant="destructive">
              <AlertTitle className="capitalize">
                This car is {car.status.toLowerCase()}
              </AlertTitle>
              <AlertDescription>Please check again later.</AlertDescription>
            </Alert>
          )}
        </div>
      </div>

      {/* Details & Features Section */}
      <div className="mt-12 p-6 bg-white rounded-lg shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div>
            <h3 className="text-2xl font-bold mb-6">Description</h3>
            <p className="whitespace-pre-line text-gray-700">
              {car.description}
            </p>
          </div>
          <div>
            <h3 className="text-2xl font-bold mb-6">Features</h3>
            <ul className="grid grid-cols-1 gap-2">
              <li className="flex items-center gap-2">
                <span className="h-2 w-2 bg-blue-600 rounded-full"></span>
                {car.transmission} Transmission
              </li>
              <li className="flex items-center gap-2">
                <span className="h-2 w-2 bg-blue-600 rounded-full"></span>
                {car.fuelType} Engine
              </li>
              <li className="flex items-center gap-2">
                <span className="h-2 w-2 bg-blue-600 rounded-full"></span>
                {car.bodyType} Body Style
              </li>
              {car.seats && (
                <li className="flex items-center gap-2">
                  <span className="h-2 w-2 bg-blue-600 rounded-full"></span>
                  {car.seats} Seats
                </li>
              )}
              <li className="flex items-center gap-2">
                <span className="h-2 w-2 bg-blue-600 rounded-full"></span>
                {car.color} Exterior
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Specifications Section */}
      <div className="mt-8 p-6 bg-white rounded-lg shadow-sm">
        <h2 className="text-2xl font-bold mb-6">Specifications</h2>
        <div className="bg-gray-50 rounded-lg p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-y-4 gap-x-8">
            <div className="flex justify-between py-2 border-b">
              <span className="text-gray-600">Make</span>
              <span className="font-medium">{car.make}</span>
            </div>
            <div className="flex justify-between py-2 border-b">
              <span className="text-gray-600">Model</span>
              <span className="font-medium">{car.model}</span>
            </div>
            <div className="flex justify-between py-2 border-b">
              <span className="text-gray-600">Year</span>
              <span className="font-medium">{car.year}</span>
            </div>
            <div className="flex justify-between py-2 border-b">
              <span className="text-gray-600">Body Type</span>
              <span className="font-medium">{car.bodyType}</span>
            </div>
            <div className="flex justify-between py-2 border-b">
              <span className="text-gray-600">Fuel Type</span>
              <span className="font-medium">{car.fuelType}</span>
            </div>
            <div className="flex justify-between py-2 border-b">
              <span className="text-gray-600">Transmission</span>
              <span className="font-medium">{car.transmission}</span>
            </div>
            <div className="flex justify-between py-2 border-b">
              <span className="text-gray-600">Mileage</span>
              <span className="font-medium">
                {car.mileage.toLocaleString()} miles
              </span>
            </div>
            <div className="flex justify-between py-2 border-b">
              <span className="text-gray-600">Color</span>
              <span className="font-medium">{car.color}</span>
            </div>
            {car.seats && (
              <div className="flex justify-between py-2 border-b">
                <span className="text-gray-600">Seats</span>
                <span className="font-medium">{car.seats}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Dealership Location Section */}
      <div className="mt-8 p-6 bg-white rounded-lg shadow-sm">
        <h2 className="text-2xl font-bold mb-6">Dealership Location</h2>
        <div className="bg-gray-50 rounded-lg p-6">
          <div className="flex flex-col md:flex-row gap-6 justify-between">
            {/* Dealership Name and Address */}
            <div className="flex items-start gap-3">
              <LocateFixed className="h-5 w-5 text-blue-600 mt-1 flex-shrink-0" />
              <div>
                <h4 className="font-medium">Vehiql Motors</h4>
                <p className="text-gray-600">
                  {testDriveInfo.dealership?.address || "Not Available"}
                </p>
                <p className="text-gray-600 mt-1">
                  Phone: {testDriveInfo.dealership?.phone || "Not Available"}
                </p>
                <p className="text-gray-600">
                  Email: {testDriveInfo.dealership?.email || "Not Available"}
                </p>
              </div>
            </div>

            {/* Working Hours */}
            <div className="md:w-1/2 lg:w-1/3">
              <h4 className="font-medium mb-2">Working Hours</h4>
              <div className="space-y-2">
                {testDriveInfo.dealership?.workingHours
                  ? testDriveInfo.dealership.workingHours
                      .sort((a, b) => {
                        const days = [
                          "MONDAY",
                          "TUESDAY",
                          "WEDNESDAY",
                          "THURSDAY",
                          "FRIDAY",
                          "SATURDAY",
                          "SUNDAY",
                        ];
                        return (
                          days.indexOf(a.dayOfWeek) - days.indexOf(b.dayOfWeek)
                        );
                      })
                      .map((day) => (
                        <div
                          key={day.dayOfWeek}
                          className="flex justify-between text-sm"
                        >
                          <span className="text-gray-600">
                            {day.dayOfWeek.charAt(0) +
                              day.dayOfWeek.slice(1).toLowerCase()}
                          </span>
                          <span>
                            {day.isOpen
                              ? `${day.openTime} - ${day.closeTime}`
                              : "Closed"}
                          </span>
                        </div>
                      ))
                  : // Default hours if none provided
                    [
                      "Monday",
                      "Tuesday",
                      "Wednesday",
                      "Thursday",
                      "Friday",
                      "Saturday",
                      "Sunday",
                    ].map((day, index) => (
                      <div key={day} className="flex justify-between text-sm">
                        <span className="text-gray-600">{day}</span>
                        <span>
                          {index < 5
                            ? "9:00 - 18:00"
                            : index === 5
                            ? "10:00 - 16:00"
                            : "Closed"}
                        </span>
                      </div>
                    ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
