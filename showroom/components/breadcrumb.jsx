"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, Home } from "lucide-react";

const Breadcrumb = () => {
  const pathname = usePathname();

  // Map pathname to breadcrumb labels
  const getBreadcrumbLabel = (path) => {
    const pathMap = {
      "/": "Home",
      "/cars": "Model",
      "/saved-cars": "Saved Cars",
      "/admin": "Dashboard",
      "/admin/vehicles": "Vehicles",
      "/admin/vehicles/create": "Create Vehicle",
      "/admin/vehicles/registration": "Vehicle Registration",
      "/admin/vehicles/returned": "Returned Vehicles",
      "/admin/purchase": "Purchase",
      "/admin/purchase/orders": "Purchase Orders",
      "/admin/purchase/goods-receipt": "Create Goods Receipt",
      "/admin/purchase/goods-receipt/list": "Goods Receipt List",
      "/admin/sales": "Sales",
      "/admin/sales/orders": "Sales Orders",
      "/admin/service-orders": "Service Orders",
      "/admin/billing": "Billing",
      "/admin/billing/payments": "Payments",
      "/admin/customers": "Customers",
      "/admin/employees": "Employees",
      "/admin/reports": "Reports",
      "/admin/reports/stock": "Stock Report",
      "/admin/reports/customer": "Customer Report",
      "/admin/reports/vehicle-master": "Vehicle Master",
      "/admin/reports/allotment": "Allotment Report",
      "/admin/reports/waiting-list": "Waiting List",
      "/admin/settings": "Settings",
    };

    // Check for dynamic routes like /cars/[id]
    if (path.startsWith("/cars/")) {
      return "Car Details";
    }

    // Check for admin dynamic routes
    if (path.startsWith("/admin/service-orders/") && path !== "/admin/service-orders") {
      return "Service Order Details";
    }
    if (path.startsWith("/admin/sales/orders/") && path !== "/admin/sales/orders") {
      return "Sales Order Details";
    }

    return pathMap[path] || path.split("/").pop()?.replace(/-/g, " ")?.replace(/\b\w/g, l => l.toUpperCase()) || "Home";
  };

  // Generate breadcrumb items from pathname
  const generateBreadcrumbs = () => {
    if (!pathname) return [{ label: "Home", href: "/" }];

    const isAdminPage = pathname.startsWith("/admin");
    const paths = pathname.split("/").filter(Boolean);
    
    // For admin pages, start with Dashboard instead of Home
    const breadcrumbs = isAdminPage 
      ? [{ label: "Dashboard", href: "/admin" }]
      : [{ label: "Home", href: "/" }];

    let currentPath = "";
    paths.forEach((path, index) => {
      currentPath += `/${path}`;
      const label = getBreadcrumbLabel(currentPath);
      
      // Skip if this path already exists in breadcrumbs (avoid duplicates)
      const alreadyExists = breadcrumbs.some(crumb => crumb.href === currentPath);
      if (!alreadyExists) {
        breadcrumbs.push({
          label,
          href: currentPath,
          isLast: index === paths.length - 1,
        });
      } else {
        // Update isLast flag for existing item
        const existingIndex = breadcrumbs.findIndex(crumb => crumb.href === currentPath);
        if (existingIndex !== -1) {
          breadcrumbs[existingIndex].isLast = index === paths.length - 1;
        }
      }
    });

    return breadcrumbs;
  };

  const breadcrumbs = generateBreadcrumbs();
  const isAdminPage = pathname?.startsWith("/admin");

  // Don't show breadcrumb on home page or admin dashboard
  if (pathname === "/" || pathname === "/admin") {
    return null;
  }

  return (
    <nav className="flex items-center gap-2 text-sm text-gray-600 mb-4 px-4 md:px-8">
      {breadcrumbs.map((crumb, index) => (
        <div key={`${crumb.href}-${index}`} className="flex items-center gap-2">
          {index === 0 ? (
            <Link
              href={crumb.href}
              className="flex items-center gap-1 hover:text-blue-600 transition-colors"
            >
              {!isAdminPage && <Home className="h-4 w-4" />}
              <span>{crumb.label}</span>
            </Link>
          ) : (
            <>
              <ChevronRight className="h-4 w-4 text-gray-400" />
              {crumb.isLast ? (
                <span className="text-gray-900 font-medium">{crumb.label}</span>
              ) : (
                <Link
                  href={crumb.href}
                  className="hover:text-blue-600 transition-colors"
                >
                  {crumb.label}
                </Link>
              )}
            </>
          )}
        </div>
      ))}
    </nav>
  );
};

export default Breadcrumb;

