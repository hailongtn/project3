"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { Sidebar } from "./admin/_components/sidebar";
import { useAuth } from "@/contexts/AuthContext";
import Header from "@/components/header";
import Breadcrumb from "@/components/breadcrumb";
import { SidebarProvider, useSidebar } from "./sidebar-context";

function AdminLayoutContent({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated, loading, token } = useAuth();
  const { collapsed: sidebarCollapsed } = useSidebar();
  const [mounted, setMounted] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Check if this is login page - handle all login routes
  const isLoginPage = pathname === '/admin/login' || pathname === '/admin-login' || (pathname && pathname.includes('/login'));

  // CRITICAL: Render login page IMMEDIATELY, before ANY other logic
  // This must be the FIRST check to ensure login page always renders
  if (isLoginPage) {
    return <>{children}</>;
  }

  // If pathname is null and not mounted yet, render children to avoid blocking
  if (!pathname && !mounted) {
    return <>{children}</>;
  }

  // Verify token with backend when mounted (only for non-login pages)
  useEffect(() => {
    if (!mounted || isLoginPage) {
      setAuthChecked(true);
      return;
    }

    const verifyAuth = async () => {
      if (!token) {
        setAuthChecked(true);
        return;
      }

      try {
        const res = await fetch('/api/admin/auth', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        });

        const data = await res.json();
        
        if (!data.authorized) {
          // Token invalid, clear it
          localStorage.removeItem('admin_token');
          localStorage.removeItem('admin_user');
          router.push('/admin-login');
          router.refresh();
        }
      } catch (err) {
        console.error('Auth check failed:', err);
      } finally {
        setAuthChecked(true);
      }
    };

    verifyAuth();
  }, [mounted, token, router, isLoginPage]);

  useEffect(() => {
    if (!mounted || !authChecked || isLoginPage) return;

    // Nếu chưa authenticated, redirect về login
    if (!isAuthenticated) {
      router.push('/admin-login');
      router.refresh();
      return;
    }
  }, [isAuthenticated, router, mounted, authChecked, isLoginPage]);

  // Nếu chưa mount hoặc chưa check auth, render children để tránh flash
  if (!mounted || !authChecked) {
    return <>{children}</>;
  }

  // Nếu đang loading, show loading state
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Đang tải...</p>
        </div>
      </div>
    );
  }

  // Nếu chưa authenticated, show loading (sẽ redirect)
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Đang chuyển hướng...</p>
        </div>
      </div>
    );
  }

  // Render admin layout với sidebar (chỉ khi authenticated)
  return (
    <div className="h-full">
      <Header isAdminPage={true} />
      <div className={`
        hidden md:flex h-full flex-col top-20 fixed inset-y-0 z-50 transition-all duration-300
        ${sidebarCollapsed ? 'w-16' : 'w-64'}
      `}>
        <Sidebar />
      </div>
      <main className={`
        pt-[80px] h-full transition-all duration-300
        ${sidebarCollapsed ? 'md:pl-16' : 'md:pl-64'}
      `}>
        <Breadcrumb />
        {children}
      </main>
    </div>
  );
}

export default function AdminLayoutClient({ children }) {
  return (
    <SidebarProvider>
      <AdminLayoutContent>{children}</AdminLayoutContent>
    </SidebarProvider>
  );
}
