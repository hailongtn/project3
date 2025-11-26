"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Car,
  FileText,
  ShoppingCart,
  Package,
  Users,
  UserCheck,
  Receipt,
  Wrench,
  DollarSign,
  BarChart3,
  UserCog,
  Settings,
  LogOut,
  ClipboardList,
  Menu,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useState, useRef, useEffect } from "react";
import { useSidebar } from "../../sidebar-context";

// Navigation items with submenus
const menuItems = [
  {
    label: "Dashboard",
    icon: LayoutDashboard,
    href: "/admin",
    children: null,
    requiredRole: null, // Tất cả đều thấy
  },
  {
    label: "Vehicles",
    icon: Car,
    href: "/admin/vehicles",
    children: [
      { label: "Vehicle List", href: "/admin/vehicles" },
      { label: "Create Vehicle", href: "/admin/vehicles/create" },
      { label: "Vehicle Registration", href: "/admin/vehicles/registration" },
      { label: "Returned Vehicles", href: "/admin/vehicles/returned" },
    ],
    requiredRole: null, // Tất cả đều thấy
  },
  {
    label: "Purchase",
    icon: ShoppingCart,
    href: "/admin/purchase",
    children: [
      { label: "Purchase Orders", href: "/admin/purchase/orders" },
      { label: "Create Goods Receipt", href: "/admin/purchase/goods-receipt" },
      { label: "Goods Receipt List", href: "/admin/purchase/goods-receipt/list" },
    ],
    requiredRole: "ADMIN", // Chỉ ADMIN mới thấy
  },
  {
    label: "Sales",
    icon: Receipt,
    href: "/admin/sales",
    children: [
      { label: "Sales Orders", href: "/admin/sales/orders" },
    ],
    requiredRole: null, // Tất cả đều thấy
  },
  {
    label: "Service Orders",
    icon: Wrench,
    href: "/admin/service-orders",
    children: null,
    requiredRole: null, // Tất cả đều thấy
  },
  {
    label: "Billing",
    icon: DollarSign,
    href: "/admin/billing",
    children: [
      { label: "Invoices", href: "/admin/billing" },
      { label: "Payments", href: "/admin/billing/payments" },
    ],
    requiredRole: null, // Tất cả đều thấy
  },
  {
    label: "Customers",
    icon: Users,
    href: "/admin/customers",
    children: null,
    requiredRole: null, // Tất cả đều thấy
  },
  {
    label: "Vehicle Requests",
    icon: ClipboardList,
    href: "/admin/vehicle-requests",
    children: null,
    requiredRole: null, // Tất cả đều thấy
  },
  {
    label: "Employees",
    icon: UserCog,
    href: "/admin/employees",
    children: null,
    requiredRole: null, // Tất cả đều thấy
  },
  {
    label: "Reports",
    icon: BarChart3,
    href: "/admin/reports",
    children: [
      { label: "Stock Report", href: "/admin/reports/stock" },
      { label: "Customer Report", href: "/admin/reports/customer" },
      { label: "Vehicle Master", href: "/admin/reports/vehicle-master" },
      { label: "Allotment Report", href: "/admin/reports/allotment" },
      { label: "Waiting List", href: "/admin/reports/waiting-list" },
    ],
    requiredRole: null, // Tất cả đều thấy
  },
  {
    label: "Settings",
    icon: Settings,
    href: "/admin/settings",
    children: null,
    requiredRole: null, // Tất cả đều thấy
  },
];

export const Sidebar = () => {
  const pathname = usePathname();
  const router = useRouter();
  const { logout, user } = useAuth();
  const { collapsed, setCollapsed } = useSidebar();
  const [openMenus, setOpenMenus] = useState([]);
  const [isHovered, setIsHovered] = useState(false);
  const sidebarRef = useRef(null);
  const hoverTimeoutRef = useRef(null);
  const wasAutoExpandedRef = useRef(false);

  const toggleCollapse = () => {
    setCollapsed(!collapsed);
    // Reset auto-expand flag khi người dùng toggle thủ công
    wasAutoExpandedRef.current = false;
    // Close all submenus when collapsing
    if (!collapsed) {
      setOpenMenus([]);
    }
  };

  const toggleMenu = (label) => {
    setOpenMenus((prev) =>
      prev.includes(label) ? prev.filter((m) => m !== label) : [...prev, label]
    );
  };

  const isMenuOpen = (label) => openMenus.includes(label);
  const isActive = (href) => pathname === href || pathname?.startsWith(href + "/");

  // Helper function để check quyền
  const hasPermission = (requiredRole) => {
    if (!requiredRole) return true; // Không yêu cầu role = tất cả đều thấy
    if (!user || !user.roles) return false;
    // Admin có thể thấy tất cả
    if (user.roles.includes("ADMIN")) return true;
    // Check role cụ thể
    return user.roles.includes(requiredRole);
  };

  // Filter menu items dựa trên role
  const filteredMenuItems = menuItems.filter(item => hasPermission(item.requiredRole));

  // Handle hover để tự động expand sidebar khi collapsed
  const handleMouseEnter = () => {
    setIsHovered(true);
    if (collapsed) {
      // Clear timeout nếu có
      if (hoverTimeoutRef.current) {
        clearTimeout(hoverTimeoutRef.current);
        hoverTimeoutRef.current = null;
      }
      // Tự động expand khi hover vào sidebar đang collapsed
      wasAutoExpandedRef.current = true;
      setCollapsed(false);
    }
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    // Không tự động collapse - chỉ collapse khi click nút Menu
  };

  // Cleanup timeout khi component unmount
  useEffect(() => {
    return () => {
      if (hoverTimeoutRef.current) {
        clearTimeout(hoverTimeoutRef.current);
      }
    };
  }, []);

  const onLogout = async () => {
    try {
      await fetch('/api/admin/logout', { method: 'POST' });
    } catch (e) {
      // ignore
    }
    logout();
    router.push('/admin-login');
    router.refresh();
  };

  return (
    <>
      {/* Desktop Sidebar */}
      <div 
        ref={sidebarRef}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        className={cn(
          "h-full flex flex-col overflow-y-auto bg-white shadow-sm border-r transition-all duration-300 ease-in-out",
        collapsed ? "w-16" : "w-64"
        )}
      >
        <div className={cn(
          "p-6 border-b flex items-center justify-between",
          collapsed && "px-2 py-4 justify-center"
        )}>
          {!collapsed && (
            <Link href="/admin">
              <h1 className="text-sm font-medium text-slate-600">Menu</h1>
            </Link>
          )}
          <button
            onClick={toggleCollapse}
            className={cn(
              "p-1.5 rounded-md hover:bg-slate-100 transition-colors",
              collapsed && "mx-auto"
            )}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <Menu className="h-5 w-5 text-slate-600" />
          </button>
        </div>
        <div className="flex flex-col w-full flex-1 overflow-y-auto">
          {filteredMenuItems.map((item) => {
            const hasChildren = item.children && item.children.length > 0;
            const active = isActive(item.href);
            const open = isMenuOpen(item.label);

            return (
              <div key={item.href}>
                {hasChildren ? (
                  <>
                    <button
                      onClick={() => !collapsed && toggleMenu(item.label)}
                      className={cn(
                        "w-full flex items-center gap-x-2 text-slate-600 text-sm font-medium transition-all hover:bg-slate-100/50",
                        active && "bg-blue-50 text-blue-700",
                        collapsed ? "px-4 py-3 justify-center" : "px-6 py-3 justify-between"
                      )}
                      title={collapsed ? item.label : undefined}
                    >
                      <div className="flex items-center gap-x-2">
                        <item.icon className="h-5 w-5 flex-shrink-0" />
                        {!collapsed && <span>{item.label}</span>}
                      </div>
                      {!collapsed && (
                        <svg
                          className={cn(
                            "h-4 w-4 transition-transform flex-shrink-0",
                            open && "rotate-180"
                          )}
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M19 9l-7 7-7-7"
                          />
                        </svg>
                      )}
                    </button>
                    {!collapsed && open && (
                      <div className="bg-slate-50">
                        {item.children.map((child) => (
                          <Link
                            key={child.href}
                            href={child.href}
                            className={cn(
                              "flex items-center gap-x-2 text-slate-600 text-sm px-6 py-2 pl-12 transition-all hover:bg-slate-100",
                              isActive(child.href) &&
                                "bg-blue-100 text-blue-700 font-medium"
                            )}
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-current" />
                            {child.label}
                          </Link>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <Link
                    href={item.href}
                    className={cn(
                      "flex items-center gap-x-2 text-slate-600 text-sm font-medium transition-all hover:bg-slate-100/50",
                      active && "bg-blue-50 text-blue-700 font-medium",
                      collapsed ? "px-4 py-3 justify-center" : "px-6 py-3"
                    )}
                    title={collapsed ? item.label : undefined}
                  >
                    <item.icon className="h-5 w-5 flex-shrink-0" />
                    {!collapsed && <span>{item.label}</span>}
                  </Link>
                )}
              </div>
            );
          })}
        </div>
        <div className={cn(
          "mt-auto border-t",
          collapsed ? "p-4" : "p-6"
        )}>
          <button
            onClick={onLogout}
            className={cn(
              "flex items-center gap-x-2 text-slate-600 text-sm font-medium transition-all hover:text-red-600 w-full",
              collapsed ? "justify-center" : ""
            )}
            title={collapsed ? "Log out" : undefined}
          >
            <LogOut className="h-5 w-5 flex-shrink-0" />
            {!collapsed && <span>Log out</span>}
          </button>
        </div>
      </div>

      {/* Mobile Bottom Tabs - Show only main items */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white border-t flex justify-around items-center h-16">
        {filteredMenuItems.slice(0, 5).map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex flex-col items-center justify-center text-slate-500 text-xs font-medium transition-all",
              isActive(item.href) && "text-blue-700",
              "py-1 flex-1"
            )}
          >
            <item.icon
              className={cn(
                "h-6 w-6 mb-1",
                isActive(item.href) ? "text-blue-700" : "text-slate-500"
              )}
            />
            <span className="text-[10px]">{item.label}</span>
          </Link>
        ))}
      </div>
    </>
  );
};