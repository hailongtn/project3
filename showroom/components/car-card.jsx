"use client";
import Image from "next/image";
import { Card, CardContent } from "./ui/card"
import { Button } from "./ui/button";
import React, { useState } from "react";
import { Heart, Car } from "lucide-react";
import { Badge } from "./ui/badge";
import { useRouter } from "next/navigation";


export const CarCard = ({ car }) => {

const [isSaved, setisSaved] = useState(car.wishlisted);
const router = useRouter();

const handleToggleSave = async(e) => {};
    return (
    <Card className="overflow-hidden hover:shadow-lg transition group">
      <div className="relative h-48">
        {car.images && car.images.length > 0 && car.images[0] ? (
          <div className="relative w-full h-full">
            <Image
              src={car.images[0]}
              alt={`${car.make} ${car.model}`}
              fill
              className="object-cover group-hover:scale-105 transition duration-300"
              unoptimized={car.images[0]?.startsWith('http')}
              onError={(e) => {
                console.error("Failed to load image:", car.images[0], e);
                e.target.style.display = 'none';
                const fallback = e.target.nextElementSibling;
                if (fallback) {
                  fallback.style.display = 'flex';
                }
              }}
            />
            <div 
              className="w-full h-full bg-gray-200 flex items-center justify-center text-xs text-gray-400 hidden"
            >
              No Image
            </div>
          </div>
        ) : (
          <div className="w-full h-full bg-gray-200 flex items-center justify-center">
            <Car className="h-12 w-12 text-gray-400" />
          </div>
        )}

     <Button variant="ghost"
          size="icon"
          className={`absolute top-2 right-2 bg-white/90 rounded-full p-1.5 ${
            isSaved
              ? "text-red-500 hover:text-red-600"
              : "text-gray-600 hover:text-gray-900"
          }`}
          onClick={handleToggleSave}
          >
            
        <Heart className={isSaved ? " fill-current" : ""} size={20} />
     </Button>

        
      </div>

      <CardContent className="p-4">
        <div className="flex flex-col mb-2">
            <h3 className="text-lg font-bold line-clamp-1">
                {car.make} {car.model}

            </h3>
            <span className="text-xl font-bold text-blue-600">
                ${car.price.toLocaleString()}
                </span>
        </div>

        <div className="text-gray-600 mb-2 flex items-center">
          <span>{car.year}</span>
          <span className="mx-2">•</span>
          <span>{car.transmission}</span>
          <span className="mx-2">•</span>
          <span>{car.fuelType}</span>
        </div>

        <div className="flex flex-wrap gap-1 mb-4">
          <Badge variant="outline" className="bg-gray-50">
            {car.bodyType}
          </Badge>
          <Badge variant="outline" className="bg-gray-50">
            {car.mileage.toLocaleString()} miles
          </Badge>
          <Badge variant="outline" className="bg-gray-50">
            {car.color}
          </Badge>
        </div>

        <div className="flex justify-between">
          <Button
            className="flex-1"
            onClick={() => {
              router.push(`/cars/${car.id}`);
            }}
          >
            View Car
          </Button>
        </div>

      </CardContent>

    </Card>
  );
};
