"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CarListings } from "../components/cars-listing";
import { CarFilters } from "../components/car-filters";
import Breadcrumb from "@/components/breadcrumb";

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:5015";

export default function CarsPage() {
  const searchParams = useSearchParams();
  const [filters, setFilters] = useState({
    makes: [],
    bodyTypes: [],
    fuelTypes: [],
    transmissions: [],
    priceRange: { min: 0, max: 100000 },
  });
  const [loadingFilters, setLoadingFilters] = useState(true);

  useEffect(() => {
    fetchFilters();
  }, []);

  const fetchFilters = async () => {
    try {
      setLoadingFilters(true);
      const response = await fetch(`${BACKEND_URL}/api/vehicles/public/filters`, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) {
        throw new Error("Failed to fetch filters");
      }

      const data = await response.json();
      setFilters({
        makes: data.makes || [],
        bodyTypes: data.bodyTypes || [],
        fuelTypes: data.fuelTypes || [],
        transmissions: data.transmissions || [],
        priceRange: data.priceRange || { min: 0, max: 100000 },
      });
    } catch (error) {
      console.error("Failed to fetch filters:", error);
      // Fallback to default filters
      setFilters({
        makes: [],
        bodyTypes: [],
        fuelTypes: [],
        transmissions: [],
        priceRange: { min: 0, max: 100000 },
      });
    } finally {
      setLoadingFilters(false);
    }
  };

  if (loadingFilters) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4 mb-6"></div>
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            <div className="lg:col-span-1">
              <div className="h-96 bg-gray-200 rounded"></div>
            </div>
            <div className="lg:col-span-3">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {Array(6).fill(0).map((_, i) => (
                  <div key={i} className="h-64 bg-gray-200 rounded"></div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <Breadcrumb />
      <div className="mb-6">
        <h1 className="text-3xl font-bold">Browse Cars</h1>
        <p className="text-gray-600 mt-2">Find your perfect car from our inventory</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Filters Sidebar */}
        <div className="lg:col-span-1">
          <div className="sticky top-4">
            <CarFilters filters={filters} />
          </div>
        </div>

        {/* Car Listings */}
        <div className="lg:col-span-3">
          <CarListings />
        </div>
      </div>
    </div>
  );
}

