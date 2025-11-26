import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/contexts/AuthContext";
import RootLayoutClient from "./layout-client";
import { Toaster } from "@/components/ui/sonner";

const inter = Inter({subsets : ["latin"]});

export const metadata: Metadata = {
  title: "Showroom",
  description: "Find your dream Car",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${inter.className}`}>
        <AuthProvider>
          <RootLayoutClient>
            {children}
          </RootLayoutClient>
          <Toaster />
        </AuthProvider>
      </body>
    </html>
  );
}
