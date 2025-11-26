"use client";

import { usePathname } from "next/navigation";
import Header from "@/components/header";

export default function RootLayoutClient({ children }) {
  const pathname = usePathname();
  // Check if this is login page - handle all login routes
  const isLoginPage = pathname === '/admin/login' || pathname === '/admin-login' || (pathname && pathname.includes('/login'));

  // CRITICAL: Don't render Header/Footer for login page
  // Return children directly for login page
  if (isLoginPage) {
    return <>{children}</>;
  }

  // If pathname is null, render children to avoid blocking
  if (!pathname) {
    return <>{children}</>;
  }

  // Render Header và Footer cho các routes khác
  return (
    <>
      <Header />
      <main className="min-h-screen">{children}</main>
      <footer className="bg-blue-50 py-12">
        <div className="container mx-auto px-4 text-center text-gray-600"> 
          <p>Made by BuiHaiLong</p>
        </div>
      </footer>
    </>
  );
}
