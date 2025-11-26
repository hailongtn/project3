import AdminLayoutClient from "./layout-client";

export default function AdminLayout({ children }) {
  // Delegate all auth logic to client component (token-based auth)
  return <AdminLayoutClient>{children}</AdminLayoutClient>;
}
