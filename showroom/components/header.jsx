"use client";
import React from "react";
import { Button } from "./ui/button";
import { Heart, User, LogOut, ArrowLeft } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "next/navigation";

const Header = ({ isAdminPage = false }) => {
  const { user, logout, isAuthenticated } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const handleLogout = async () => {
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
    <header className="fixed top-0 w-full bg-white/80 backdrop-blur-md z-50 border-b">
      <nav className="mx-auto px-4 py-4 flex items-center justify-between">
        <div className="flex items-center gap-8">
          {/* Logo */}
          <Link href={isAdminPage ? "/admin" : "/"} className="flex items-center">
            <Image
              src="/logo-black.png"
              alt="Showroom Logo"
              width={180}
              height={50}
              className="h-12 w-auto object-contain"
            />
            {isAdminPage && (
              <span className="ml-2 text-xs font-light text-gray-500">admin</span>
            )}
          </Link>

          {/* Navigation Links - chỉ hiển thị khi không phải admin page */}
          {!isAdminPage && (
            <div className="hidden md:flex items-center gap-6">
              <Link
                href="/"
                className={`text-sm font-medium transition-colors hover:text-blue-600 ${
                  pathname === "/" ? "text-blue-600" : "text-gray-700"
                }`}
              >
                Home
              </Link>
              <Link
                href="/cars"
                className={`text-sm font-medium transition-colors hover:text-blue-600 ${
                  pathname === "/cars" ? "text-blue-600" : "text-gray-700"
                }`}
              >
                Model
              </Link>
            </div>
          )}
        </div>

        {/* Các nút chức năng */}
        <div className="flex items-center space-x-4">
          {isAdminPage ? (
            isAuthenticated ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="flex items-center justify-center w-10 h-10 rounded-full bg-blue-100 hover:bg-blue-200 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2">
                    <User className="h-5 w-5 text-blue-600" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel>
                    <div className="flex flex-col space-y-1">
                      <p className="text-sm font-medium leading-none">
                        {user?.username || 'Admin User'}
                      </p>
                      {user?.roles && user.roles.length > 0 && (
                        <p className="text-xs leading-none text-muted-foreground">
                          {user.roles.join(', ')}
                        </p>
                      )}
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href="/" className="flex items-center gap-2 w-full cursor-pointer">
                      <ArrowLeft className="h-4 w-4" />
                      <span>Back to App</span>
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem 
                    onClick={handleLogout}
                    variant="destructive"
                    className="cursor-pointer"
                  >
                    <LogOut className="h-4 w-4 mr-2" />
                    <span>Logout</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Link href="/">
                <Button variant="outline" className="flex items-center gap-2">
                  <ArrowLeft size={18} />
                  <span>Back to App</span>
                </Button>
              </Link>
            )
          ) : (
            <>
              <Link href="/saved-cars">
                <Button variant="ghost" className="flex items-center gap-2">
                  <Heart size={18} />
                  <span className="hidden md:inline">Saved Cars</span>
                </Button>
              </Link>
              <Link href="/login">
                <Button variant="ghost" className="flex items-center gap-2">
                  <User size={18} />
                  <span className="hidden md:inline">Login</span>
                </Button>
              </Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
};

export default Header;
