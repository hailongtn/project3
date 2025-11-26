"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button"
import { Calendar, Car, ChevronRight, Shield, ChevronLeft } from "lucide-react";
import Link from 'next/link';
import { CarCard } from "@/components/car-card";
import { carMakes, bodyTypes, faqItems} from "@/lib/data";
import { vehiclesApi } from "@/lib/api";
import Image from "next/image";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import Breadcrumb from "@/components/breadcrumb";
/* import HomeSearch from "@/components/home-search"; */

export default function Home() {
  const [featuredCars, setFeaturedCars] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentSlide, setCurrentSlide] = useState(0);

  // Slideshow images
  const slides = [
    {
      image: "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?w=1920&q=80",
      title: "Find your Dream Car with ShowRoomCar",
      subtitle: "Advanced Car and test drive from thousands of vehicles"
    },
    {
      image: "https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=1920&q=80",
      title: "Premium Quality Vehicles",
      subtitle: "Discover luxury and performance in every model"
    },
    {
      image: "https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?w=1920&q=80",
      title: "Your Journey Starts Here",
      subtitle: "Experience the best in automotive excellence"
    }
  ];

  // Auto-play slideshow
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, 5000); // Change slide every 5 seconds

    return () => clearInterval(interval);
  }, [slides.length]);

  const goToSlide = (index: number) => {
    setCurrentSlide(index);
  };

  const nextSlide = () => {
    setCurrentSlide((prev) => (prev + 1) % slides.length);
  };

  const prevSlide = () => {
    setCurrentSlide((prev) => (prev - 1 + slides.length) % slides.length);
  };

  useEffect(() => {
    fetchFeaturedCars();
  }, []);

  const fetchFeaturedCars = async () => {
    try {
      setLoading(true);
      const data = await vehiclesApi.getFeatured();
      console.log("[Featured Cars] Raw data:", data);
      
      // Transform vehicle data to match CarCard format
      const transformed = (Array.isArray(data) ? data : []).map((v) => {
        const images = v.VehicleImages || v.vehicleImages || [];
        const firstImage = images.length > 0 
          ? (images[0].Url || images[0].url || "")
          : "";
        
        console.log("[Featured Cars] Vehicle:", v.VehicleId || v.vehicleId, "First image:", firstImage);
        
        // Build image URL - try multiple backend URLs
        const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:5015";
        let imageUrl = "/1.png"; // Fallback image
        
        if (firstImage) {
          if (firstImage.startsWith('http')) {
            imageUrl = firstImage;
          } else {
            // Ensure path starts with /
            const imagePath = firstImage.startsWith('/') ? firstImage : `/${firstImage}`;
            imageUrl = `${BACKEND_URL}${imagePath}`;
          }
        }
        
        console.log("[Featured Cars] Final image URL:", imageUrl);
        
        return {
          id: v.VehicleId || v.vehicleId,
          make: (v.ModelName || v.modelName || "Unknown").split(" ")[0],
          model: v.ModelName || v.modelName || "Unknown",
          year: v.Year || v.year || new Date().getFullYear(),
          price: v.BasePrice || v.basePrice || 0,
          images: [imageUrl],
          transmission: v.Transmission || v.transmission || "Automatic",
          fuelType: v.FuelType || v.fuelType || "Gasoline",
          bodyType: v.BodyType || v.bodyType || "Sedan",
          mileage: v.Mileage || v.mileage || 0,
          color: v.Color || v.color || "Unknown",
          wishlisted: false,
        };
      });
      setFeaturedCars(transformed);
    } catch (error) {
      console.error("Failed to fetch featured cars:", error);
      setFeaturedCars([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col pt-20">
      {/*Hero Slideshow */}

      <section className="relative py-16 md:py-28 min-h-[600px] flex items-center overflow-hidden">
        {/* Slideshow Images */}
        {slides.map((slide, index) => (
          <div
            key={index}
            className={`absolute inset-0 z-0 transition-opacity duration-1000 ${
              index === currentSlide ? "opacity-100" : "opacity-0"
            }`}
          >
            <Image
              src={slide.image}
              alt={`Slide ${index + 1}`}
              fill
              className="object-cover"
              priority={index === 0}
              unoptimized
            />
            {/* Overlay để text dễ đọc hơn */}
            <div className="absolute inset-0 bg-black/40"></div>
          </div>
        ))}
        
        {/* Content */}
        <div className="relative z-10 max-w-4xl mx-auto text-center px-4 w-full">
          <div className="mb-8 transition-all duration-500">
            <h1 className="text-5xl md:text-8xl mb-4 text-white font-bold drop-shadow-lg">
              {slides[currentSlide].title}
            </h1>
            <p className="text-xl text-white/90 mb-8 max-w-2xl mx-auto drop-shadow-md">
              {slides[currentSlide].subtitle}
            </p>
          </div>

          {/*Search */}
      

        </div>

        {/* Navigation Arrows */}
        <button
          onClick={prevSlide}
          className="absolute left-4 top-1/2 -translate-y-1/2 z-20 bg-white/20 hover:bg-white/30 backdrop-blur-sm rounded-full p-3 transition-all"
          aria-label="Previous slide"
        >
          <ChevronLeft className="h-6 w-6 text-white" />
        </button>
        <button
          onClick={nextSlide}
          className="absolute right-4 top-1/2 -translate-y-1/2 z-20 bg-white/20 hover:bg-white/30 backdrop-blur-sm rounded-full p-3 transition-all"
          aria-label="Next slide"
        >
          <ChevronRight className="h-6 w-6 text-white" />
        </button>

        {/* Slide Indicators */}
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-20 flex gap-2">
          {slides.map((_, index) => (
            <button
              key={index}
              onClick={() => goToSlide(index)}
              className={`h-2 rounded-full transition-all ${
                index === currentSlide
                  ? "w-8 bg-white"
                  : "w-2 bg-white/50 hover:bg-white/75"
              }`}
              aria-label={`Go to slide ${index + 1}`}
            />
          ))}
        </div>
      </section>
      {/* Featured Cars */}
      <section className="py-12">
        <div className="container mx-auto px-4">
          <Breadcrumb />
          <div className="flex justify-between items-center mb-8">
            <h2 className="text-2xl font-bold">Featured Cars</h2>
            <Button variant="ghost" className="flex items-center" asChild>
              <Link href="/cars">
                View All <ChevronRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
          </div>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            </div>
          ) : featuredCars.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {featuredCars.map((car) => {
              return <CarCard key={car.id} car={car} />
            })}
          </div>
          ) : (
            <div className="text-center py-12 text-gray-500">
              <p>No featured vehicles available at the moment.</p>
            </div>
          )}
        </div>
      </section>

      {/* Browse by Make */}
      <section className="py-12 bg-gray-50">
        <div className="container mx-auto px-4">
          <div className="flex justify-between items-center mb-8">
            <h2 className="text-2xl font-bold">Browse by Make</h2>
            <Button variant="ghost" className="flex items-center" asChild>
              <Link href="/cars">
                View All <ChevronRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {carMakes.map((make) => {
              return (
                <Link key={make.name}
                  href={`/cars?make=${make.name}`}
                  className="bg-white rounded-lg shadow p-4 text-center hover:shadow-md transition cursor-pointer"
                >
                  <div className="h-16 w-auto mx-auto mb-2 relative">
                    <Image
                      src={make.image}
                      alt={make.name}
                      fill
                      style={{ objectFit: "contain" }}
                    />
                  </div>
                  <h3 className="font-medium">{make.name}</h3>
                </Link>

              );
            })}
          </div>
        </div>
      </section>

{/* Why Choose Us */}
      <section className="py-16">
        <div className="container mx-auto px-4">
          <h2 className="text-2xl font-bold text-center mb-12">
            Why Choose Our Platform
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="text-center">
              <div className="bg-blue-100 text-blue-700 rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-4">
                <Car className="h-8 w-8" />
              </div>
              <h3 className="text-xl font-bold mb-2">Wide Selection</h3>
              <p className="text-gray-600">
                Thousands of verified vehicles from trusted dealerships and
                private sellers.
              </p>
            </div>
            <div className="text-center">
              <div className="bg-blue-100 text-blue-700 rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-4">
                <Calendar className="h-8 w-8" />
              </div>
              <h3 className="text-xl font-bold mb-2">Easy Test Drive</h3>
              <p className="text-gray-600">
                Book a test drive online in minutes, with flexible scheduling
                options.
              </p>
            </div>
            <div className="text-center">
              <div className="bg-blue-100 text-blue-700 rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-4">
                <Shield className="h-8 w-8" />
              </div>
              <h3 className="text-xl font-bold mb-2">Secure Process</h3>
              <p className="text-gray-600">
                Verified listings and secure booking process for peace of mind.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Browse by Body Type */}
      <section className="py-12 bg-gray-50">
        <div className="container mx-auto px-4">
          <div className="flex justify-between items-center mb-8">
            <h2 className="text-2xl font-bold">Browse by Body Type</h2>
            <Button variant="ghost" className="flex items-center" asChild>
              <Link href="/cars">
                View All <ChevronRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {bodyTypes.map((type) => (
              <Link
                key={type.name}
                href={`/cars?bodyType=${type.name}`}
                className="relative group cursor-pointer"
              >
                <div className="overflow-hidden rounded-lg flex justify-end h-28 mb-4 relative">
                  <Image
                    src={
                      type.image || `/body/${type.name.toLowerCase()}.webp`
                    }
                    alt={type.name}
                    fill
                    className="object-cover group-hover:scale-105 transition duration-300"
                  />
                </div>
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent rounded-lg flex items-end">
                  <h3 className="text-white text-xl font-bold pl-4 pb-2 ">
                    {type.name}
                  </h3>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ Section with Accordion */}
      <section className="py-12 bg-gray-50">
        <div className="container mx-auto px-4">
          <h2 className="text-2xl font-bold text-center mb-8">
            Frequently Asked Questions
          </h2>
          <Accordion type="single" collapsible className="w-full">
            {faqItems.map((faq, index) => (
              <AccordionItem key={index} value={`item-${index}`}>
                <AccordionTrigger>{faq.question}</AccordionTrigger>
                <AccordionContent>{faq.answer}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>

{/* CTA Section */}
      <section className="py-16 dotted-background text-white">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-3xl font-bold mb-4">
            Ready to Find Your Dream Car?
          </h2>
          <p className="text-xl text-blue-100 mb-8 max-w-2xl mx-auto">
            Join thousands of satisfied customers who found their perfect
            vehicle through our platform.
          </p>
          <div className="flex flex-col sm:flex-row justify-center gap-4">
            <Button size="lg" variant="secondary" asChild>
              <Link href="/cars">View All Cars</Link>
            </Button>
          </div>
        </div>
      </section>

      
    </div>
  );
}