// API base URL
const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:5000";

// Log backend URL on module load (only in browser)
if (typeof window !== "undefined") {
  console.log("[API] Backend URL:", BACKEND_URL);
}

// Helper function to get auth token
const getToken = () => {
  if (typeof window !== "undefined") {
    return localStorage.getItem("admin_token");
  }
  return null;
};

// Helper function to make API calls
const apiCall = async (endpoint, options = {}) => {
  const token = getToken();
  const url = `${BACKEND_URL}${endpoint}`;

  const headers = {
    "Content-Type": "application/json",
    ...options.headers,
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const config = {
    ...options,
    headers,
  };

  try {
    console.log(`[API] Calling: ${url}`, { method: options.method || "GET", headers });
    const response = await fetch(url, config);

    console.log(`[API] Response status: ${response.status} ${response.statusText}`, { url });

    if (!response.ok) {
      let errorMessage = `HTTP ${response.status}: ${response.statusText}`;
      
      try {
        const errorData = await response.json();
        
        // Xử lý trường hợp errorData là string (backend trả về Conflict("string"))
        if (typeof errorData === 'string') {
          errorMessage = errorData;
        } 
        // Xử lý trường hợp errorData là object
        else if (typeof errorData === 'object' && errorData !== null) {
          errorMessage = errorData.message || errorData.title || errorMessage;
          // Thêm error và innerError vào message nếu có
          if (errorData.error) {
            errorMessage += ` - ${errorData.error}`;
          }
          if (errorData.innerError) {
            errorMessage += ` (${errorData.innerError})`;
          }
        }
        
        console.error(`[API] Error response:`, errorData);
      } catch (e) {
        // Nếu không parse được JSON, thử đọc text
        try {
          const text = await response.text();
          if (text) {
            // Loại bỏ quotes nếu là JSON string
            errorMessage = text.replace(/^"|"$/g, '');
            console.error(`[API] Error text:`, text);
          }
        } catch (textError) {
          console.error(`[API] Failed to read error text:`, textError);
        }
      }

      // Ensure errorMessage is a valid string
      if (typeof errorMessage !== 'string' || !errorMessage) {
        errorMessage = `HTTP ${response.status}: ${response.statusText || 'Unknown error'}`;
      }

      const error = new Error(errorMessage);
      error.status = response.status;
      error.url = url;
      throw error;
    }

    // Handle empty responses
    const contentType = response.headers.get("content-type");
    if (contentType && contentType.includes("application/json")) {
      const data = await response.json();
      console.log(`[API] Success response:`, data);
      return data;
    }

    return null;
  } catch (error) {
    // Log full error details for debugging
    console.error(`[API] Request failed:`, {
      url,
      error: error,
      message: error.message,
      status: error.status,
      stack: error.stack,
      name: error.name,
    });
    
    // If error already has status (from response), throw it as is
    if (error.status) {
      throw error;
    }
    
    // Network errors (CORS, connection refused, etc.)
    if (
      error.message?.includes("fetch") ||
      error.message?.includes("Failed to fetch") ||
      error.message?.includes("NetworkError") ||
      error.name === "TypeError"
    ) {
      const networkError = new Error("Cannot connect to server. Please check if backend is running at " + BACKEND_URL);
      networkError.status = 0;
      networkError.url = url;
      networkError.isNetworkError = true;
      throw networkError;
    }
    
    // CORS errors
    if (error.message?.includes("CORS") || error.message?.includes("cross-origin")) {
      const corsError = new Error("CORS error: Backend may not allow requests from this origin. Check CORS configuration.");
      corsError.status = 0;
      corsError.url = url;
      throw corsError;
    }
    
    // Re-throw with more context if message exists
    if (error && error.message && typeof error.message === 'string') {
      const enhancedError = new Error(error.message);
      enhancedError.status = error.status || 0;
      enhancedError.url = url;
      throw enhancedError;
    }
    
    // Fallback for errors without message
    const errorMsg = error?.message || error?.toString() || 'Unknown error';
    const unknownError = new Error(`Unknown error occurred while calling ${url}: ${errorMsg}`);
    unknownError.status = 0;
    unknownError.url = url;
    unknownError.originalError = error;
    throw unknownError;
  }
};

// ============================================
// VEHICLES
// ============================================

export const vehiclesApi = {
  getAll: async () => {
    return apiCall("/api/vehicles");
  },

  getById: async (id) => {
    return apiCall(`/api/vehicles/${id}`);
  },

  getPublicById: async (id) => {
    // Public endpoint - không cần token
    const url = `${BACKEND_URL}/api/vehicles/public/${id}`;
    const response = await fetch(url, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || `HTTP ${response.status}: ${response.statusText}`);
    }

    return await response.json();
  },

  create: async (data) => {
    return apiCall("/api/vehicles", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  update: async (id, data) => {
    return apiCall(`/api/vehicles/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  delete: async (id) => {
    return apiCall(`/api/vehicles/${id}`, {
      method: "DELETE",
    });
  },

  toggleFeatured: async (id, isFeatured) => {
    return apiCall(`/api/vehicles/${id}/featured`, {
      method: "PUT",
      body: JSON.stringify({ IsFeatured: isFeatured }),
    });
  },

  getFeatured: async () => {
    // Public endpoint - không cần token
    const url = `${BACKEND_URL}/api/vehicles/featured`;
    const response = await fetch(url, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || `HTTP ${response.status}: ${response.statusText}`);
    }

    return await response.json();
  },
};

// ============================================
// VEHICLE IMAGES
// ============================================

export const vehicleImagesApi = {
  upload: async (vehicleId, file, kind = null) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('vehicleId', vehicleId.toString());
    if (kind) formData.append('kind', kind);
    
    const token = getToken();
    const url = `${BACKEND_URL}/api/vehicleimages/upload`;
    
    const headers = {};
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: headers,
        body: formData,
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || `HTTP ${response.status}`);
      }
      
      return await response.json();
    } catch (error) {
      console.error("[API] Upload image error:", error);
      throw error;
    }
  },

  getByVehicle: async (vehicleId) => {
    return apiCall(`/api/vehicleimages/vehicle/${vehicleId}`);
  },

  delete: async (imageId) => {
    return apiCall(`/api/vehicleimages/${imageId}`, {
      method: "DELETE",
    });
  },
};

// ============================================
// CUSTOMERS
// ============================================

export const customersApi = {
  getAll: async (phone = null) => {
    const url = phone ? `/api/customers?phone=${encodeURIComponent(phone)}` : "/api/customers";
    return apiCall(url);
  },

  searchByPhone: async (phone) => {
    return apiCall(`/api/customers?phone=${encodeURIComponent(phone)}`);
  },

  getById: async (id) => {
    return apiCall(`/api/customers/${id}`);
  },

  create: async (data) => {
    return apiCall("/api/customers", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  update: async (id, data) => {
    return apiCall(`/api/customers/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  delete: async (id) => {
    return apiCall(`/api/customers/${id}`, {
      method: "DELETE",
    });
  },
};

// ============================================
// SUPPLIERS
// ============================================

export const suppliersApi = {
  getAll: async () => {
    return apiCall("/api/suppliers");
  },

  getById: async (id) => {
    return apiCall(`/api/suppliers/${id}`);
  },

  getModels: async (supplierId) => {
    return apiCall(`/api/suppliers/${supplierId}/models`);
  },
};

// ============================================
// PURCHASE ORDERS
// ============================================

export const purchaseOrdersApi = {
  getAll: async (status = null, page = 1, pageSize = 10) => {
    const params = new URLSearchParams();
    if (status) params.append("status", status);
    params.append("page", page.toString());
    params.append("pageSize", pageSize.toString());
    const url = `/api/purchaseorders?${params.toString()}`;
    return apiCall(url);
  },

  getById: async (id) => {
    return apiCall(`/api/purchaseorders/${id}`);
  },

  create: async (data) => {
    return apiCall("/api/purchaseorders", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  send: async (id) => {
    return apiCall(`/api/purchaseorders/${id}/send`, {
      method: "POST",
    });
  },

  updateStatus: async (id, status) => {
    return apiCall(`/api/purchaseorders/${id}`, {
      method: "PUT",
      body: JSON.stringify({ Status: status }),
    });
  },
};

// ============================================
// GOODS RECEIPTS
// ============================================

export const goodsReceiptsApi = {
  getAll: async () => {
    return apiCall("/api/GoodsReceipts");
  },

  getById: async (id) => {
    return apiCall(`/api/GoodsReceipts/${id}`);
  },

  create: async (data) => {
    return apiCall("/api/GoodsReceipts", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },
};

// ============================================
// SALES ORDERS
// ============================================

export const salesOrdersApi = {
  getAll: async (customerId = null) => {
    const url = customerId ? `/api/salesorders?customerId=${customerId}` : "/api/salesorders";
    return apiCall(url);
  },

  getById: async (id) => {
    return apiCall(`/api/salesorders/${id}`);
  },

  create: async (data) => {
    return apiCall("/api/salesorders", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  confirm: async (id) => {
    return apiCall(`/api/salesorders/${id}/confirm`, {
      method: "POST",
    });
  },

  delete: async (id) => {
    return apiCall(`/api/salesorders/${id}`, {
      method: "DELETE",
    });
  },
};

// ============================================
// SERVICE ORDERS
// ============================================

export const serviceOrdersApi = {
  getAll: async (params) => {
    const queryParams = new URLSearchParams();
    if (params?.vehicleId) queryParams.append("vehicleId", params.vehicleId);
    if (params?.status) queryParams.append("status", params.status);
    if (params?.fromDate) queryParams.append("fromDate", params.fromDate);
    if (params?.toDate) queryParams.append("toDate", params.toDate);
    const query = queryParams.toString();
    return apiCall(`/api/serviceorders${query ? `?${query}` : ""}`);
  },

  getById: async (id) => {
    return apiCall(`/api/serviceorders/${id}`);
  },

  create: async (data) => {
    return apiCall("/api/serviceorders", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  update: async (id, data) => {
    return apiCall(`/api/serviceorders/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  start: async (id) => {
    return apiCall(`/api/serviceorders/${id}/start`, {
      method: "POST",
    });
  },

  complete: async (id, data) => {
    return apiCall(`/api/serviceorders/${id}/complete`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  cancel: async (id) => {
    return apiCall(`/api/serviceorders/${id}/cancel`, {
      method: "POST",
    });
  },

  delete: async (id) => {
    return apiCall(`/api/serviceorders/${id}`, {
      method: "DELETE",
    });
  },
};

// ============================================
// INVOICES
// ============================================

export const invoicesApi = {
  getAll: async (page = 1, pageSize = 10, phone = null) => {
    const queryParams = new URLSearchParams();
    queryParams.append("page", page.toString());
    queryParams.append("pageSize", pageSize.toString());
    if (phone) {
      queryParams.append("phone", phone);
    }
    return apiCall(`/api/invoices?${queryParams.toString()}`);
  },

  getById: async (id) => {
    return apiCall(`/api/invoices/${id}`);
  },

  create: async (data) => {
    return apiCall("/api/invoices", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  update: async (id, data) => {
    return apiCall(`/api/invoices/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  delete: async (id) => {
    return apiCall(`/api/invoices/${id}`, {
      method: "DELETE",
    });
  },

  // Get PDF invoice - returns blob URL for download
  getPdf: async (id) => {
    const baseUrl = process.env.NEXT_PUBLIC_BACKEND_URL || "";
    const url = `${baseUrl}/api/invoices/${id}/pdf`;
    
    try {
      const token = localStorage.getItem("token");
      const headers = {
        "Authorization": `Bearer ${token}`,
      };
      
      const response = await fetch(url, {
        method: "GET",
        headers: headers,
      });
      
      if (!response.ok) {
        const errorText = await response.text();
        let errorMessage = `HTTP ${response.status}: ${response.statusText}`;
        try {
          const errorData = JSON.parse(errorText);
          errorMessage = errorData.message || errorData.title || errorMessage;
        } catch (e) {
          if (errorText) errorMessage = errorText;
        }
        throw new Error(errorMessage);
      }
      
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      return blobUrl;
    } catch (error) {
      console.error(`[API] Error getting PDF for invoice ${id}:`, error);
      throw error;
    }
  },
};

// ============================================
// PAYMENTS
// ============================================

export const paymentsApi = {
  getAll: async () => {
    return apiCall("/api/payments");
  },

  getById: async (id) => {
    return apiCall(`/api/payments/${id}`);
  },

  create: async (data) => {
    return apiCall("/api/payments", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  allocate: async (paymentId, data) => {
    return apiCall(`/api/payments/${paymentId}/allocate`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },
};

// ============================================
// REPORTS
// ============================================

export const reportsApi = {
  getInventorySummary: async () => {
    return apiCall("/api/reports/inventory");
  },

  getMonthlyRevenue: async () => {
    return apiCall("/api/reports/revenue");
  },

  getAging: async () => {
    return apiCall("/api/reports/aging");
  },

  getTopCustomers: async () => {
    return apiCall("/api/reports/top-customers");
  },
};

// ============================================
// ALLOTMENTS
// ============================================

export const allotmentsApi = {
  getAll: async () => {
    return apiCall("/api/allotments");
  },

  getById: async (id) => {
    return apiCall(`/api/allotments/${id}`);
  },

  create: async (data) => {
    return apiCall("/api/allotments", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },
};

// ============================================
// WAITLISTS
// ============================================

export const waitlistsApi = {
  getAll: async () => {
    return apiCall("/api/waitlists");
  },

  getById: async (id) => {
    return apiCall(`/api/waitlists/${id}`);
  },
};

// ============================================
// VEHICLE REQUESTS
// ============================================

export const vehicleRequestsApi = {
  create: async (data) => {
    return apiCall("/api/vehiclerequests", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  getAll: async (status = null, page = 1, pageSize = 10) => {
    const params = new URLSearchParams();
    if (status) params.append("status", status);
    params.append("page", page.toString());
    params.append("pageSize", pageSize.toString());
    const url = `/api/vehiclerequests?${params.toString()}`;
    return apiCall(url);
  },

  getById: async (id) => {
    return apiCall(`/api/vehiclerequests/${id}`);
  },

  assignVehicle: async (requestId, vehicleId) => {
    return apiCall(`/api/vehiclerequests/${requestId}/assign-vehicle?vehicleId=${vehicleId}`, {
      method: "PUT",
    });
  },

  createPurchaseOrder: async (requestId) => {
    return apiCall(`/api/vehiclerequests/${requestId}/create-po`, {
      method: "POST",
    });
  },

  sendPOToSupplier: async (requestId) => {
    return apiCall(`/api/vehiclerequests/${requestId}/send-po-to-supplier`, {
      method: "POST",
    });
  },

  cancel: async (requestId) => {
    return apiCall(`/api/vehiclerequests/${requestId}/cancel`, {
      method: "PUT",
    });
  },

  confirmVehicle: async (requestId) => {
    return apiCall(`/api/vehiclerequests/${requestId}/confirm-vehicle`, {
      method: "PUT",
    });
  },

  searchByPhone: async (phone) => {
    return apiCall(`/api/vehiclerequests/search-by-phone?phone=${encodeURIComponent(phone)}`);
  },

  getReservedByCustomer: async (customerId) => {
    return apiCall(`/api/vehiclerequests/reserved-by-customer?customerId=${customerId}`);
  },
};

// ============================================
// VEHICLE REGISTRATIONS
// ============================================

export const vehicleRegistrationsApi = {
  getAll: async () => {
    return apiCall("/api/vehicleregistrations");
  },

  getById: async (id) => {
    return apiCall(`/api/vehicleregistrations/${id}`);
  },

  create: async (data) => {
    return apiCall("/api/vehicleregistrations", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },
};

// ============================================
// USERS
// ============================================

export const usersApi = {
  getAll: async () => {
    const result = await apiCall("/api/users");
    // Handle both { success: true, data } and direct array response
    return result?.data || result || [];
  },

  getById: async (id) => {
    const result = await apiCall(`/api/users/${id}`);
    return result?.data || result;
  },

  create: async (data) => {
    const result = await apiCall("/api/users", {
      method: "POST",
      body: JSON.stringify(data),
    });
    return result?.data || result;
  },

  updateRoles: async (userId, roles) => {
    const result = await apiCall(`/api/users/${userId}/roles`, {
      method: "PUT",
      body: JSON.stringify({ roles }),
    });
    return result?.data || result;
  },

  delete: async (id) => {
    return apiCall(`/api/users/${id}`, {
      method: "DELETE",
    });
  },

  updateActive: async (id, active) => {
    const result = await apiCall(`/api/users/${id}/active`, {
      method: "PUT",
      body: JSON.stringify({ active }),
    });
    return result?.data || result;
  },
};