"use server";

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:5015";

export async function getCars(params = {}) {
  try {
    const {
      search = "",
      make = "",
      bodyType = "",
      fuelType = "",
      transmission = "",
      minPrice = 0,
      maxPrice = Number.MAX_SAFE_INTEGER,
      sortBy = "newest",
      page = 1,
      limit = 6,
    } = params;

    // Build query string
    const queryParams = new URLSearchParams();
    if (search) queryParams.append("search", search);
    if (make) queryParams.append("make", make);
    if (bodyType) queryParams.append("bodyType", bodyType);
    if (fuelType) queryParams.append("fuelType", fuelType);
    if (transmission) queryParams.append("transmission", transmission);
    if (minPrice > 0) queryParams.append("minPrice", minPrice.toString());
    if (maxPrice < Number.MAX_SAFE_INTEGER) queryParams.append("maxPrice", maxPrice.toString());
    if (sortBy) queryParams.append("sortBy", sortBy);
    queryParams.append("page", page.toString());
    queryParams.append("limit", limit.toString());

    const query = queryParams.toString();
    const url = `${BACKEND_URL}/api/vehicles/public${query ? `?${query}` : ""}`;

    const response = await fetch(url, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
      cache: "no-store", // Always fetch fresh data
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || `HTTP ${response.status}: ${response.statusText}`);
    }

    const result = await response.json();

    // Transform backend data to match CarCard format
    const BACKEND_IMG_URL = BACKEND_URL;
    const transformedData = (result.data || []).map((v) => {
      const images = v.VehicleImages || v.vehicleImages || [];
      const firstImage = images.length > 0 
        ? (images[0].Url || images[0].url || "")
        : "";

      // Build image URL
      let imageUrl = "/1.png"; // Fallback
      if (firstImage) {
        if (firstImage.startsWith('http')) {
          imageUrl = firstImage;
        } else {
          const imagePath = firstImage.startsWith('/') ? firstImage : `/${firstImage}`;
          imageUrl = `${BACKEND_IMG_URL}${imagePath}`;
        }
      }

      // Extract make from BrandName or ModelName
      const make = v.BrandName || v.brandName || (v.ModelName || v.modelName || "Unknown").split(" ")[0];
      const model = v.ModelName || v.modelName || "Unknown";

      return {
        id: v.VehicleId || v.vehicleId,
        make: make,
        model: model,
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

    return {
      success: true,
      data: transformedData,
      pagination: result.pagination || {
        page: page,
        limit: limit,
        total: 0,
        pages: 0,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    };
  } catch (error) {
    console.error("[getCars] Error:", error);
    return {
      success: false,
      data: [],
      pagination: {
        page: params.page || 1,
        limit: params.limit || 6,
        total: 0,
        pages: 0,
        hasNextPage: false,
        hasPreviousPage: false,
      },
      error: error.message || "Failed to fetch cars",
    };
  }
}

