"use client";

import { useState, useEffect } from "react";
import { usersApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { Shield, User, Search, X } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

export default function AdminSettings() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const data = await usersApi.getAll();
      const usersList = Array.isArray(data) ? data : [];
      setUsers(usersList);
    } catch (error) {
      console.error("Failed to fetch users:", error);
      toast.error("Error", {
        description: error.message || "Failed to fetch users",
      });
      setUsers([]);
    } finally {
      setLoading(false);
    }
  };

  const getField = (obj, pascalKey, camelKey) => {
    if (!obj) return null;
    return obj[pascalKey] ?? obj[camelKey] ?? null;
  };

  const getUserRoles = (user) => {
    const roles = getField(user, "Roles", "roles") || [];
    return Array.isArray(roles) ? roles : [];
  };

  const hasRole = (user, roleCode) => {
    const roles = getUserRoles(user);
    return roles.some((r) => {
      const code = getField(r, "Code", "code");
      return code === roleCode || code === roleCode.toUpperCase();
    });
  };

  const handleUpdateRole = async (userId, roleCode, addRole) => {
    try {
      const user = users.find((u) => getField(u, "UserId", "userId") === userId);
      if (!user) return;

      const currentRoles = getUserRoles(user);
      let newRoles = [...currentRoles];

      if (addRole) {
        // Add role if not exists
        if (!hasRole(user, roleCode)) {
          const roleToAdd = roleCode === "ADMIN" ? "ADMIN" : "EMPLOYEE";
          newRoles.push({ Code: roleToAdd, Name: roleToAdd === "ADMIN" ? "Administrator" : "Employee" });
        }
      } else {
        // Remove role
        newRoles = newRoles.filter((r) => {
          const code = getField(r, "Code", "code");
          return code !== roleCode && code !== roleCode.toUpperCase();
        });
      }

      // Extract role codes
      const roleCodes = newRoles.map((r) => getField(r, "Code", "code")).filter(Boolean);

      await usersApi.updateRoles(userId, roleCodes);
      
      toast.success("Success", {
        description: `Role ${addRole ? "added" : "removed"} successfully`,
      });

      // Refresh users list
      await fetchUsers();
    } catch (error) {
      console.error("Failed to update role:", error);
      toast.error("Error", {
        description: error.message || "Failed to update role",
      });
    }
  };

  const handleDeleteUser = async (userId) => {
    if (!confirm("Are you sure you want to delete this user? This action cannot be undone.")) {
      return;
    }

    try {
      await usersApi.delete(userId);
      toast.success("Success", {
        description: "User deleted successfully",
      });
      await fetchUsers();
    } catch (error) {
      console.error("Failed to delete user:", error);
      toast.error("Error", {
        description: error.message || "Failed to delete user",
      });
    }
  };

  const handleToggleActive = async (userId, currentActive) => {
    try {
      await usersApi.updateActive(userId, !currentActive);
      toast.success("Success", {
        description: `User ${!currentActive ? "activated" : "deactivated"} successfully`,
      });
      await fetchUsers();
    } catch (error) {
      console.error("Failed to update user status:", error);
      toast.error("Error", {
        description: error.message || "Failed to update user status",
      });
    }
  };

  // Filter users based on search query
  const filteredUsers = users.filter((user) => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    const username = (getField(user, "Username", "username") || "").toLowerCase();
    const email = (getField(user, "Email", "email") || "").toLowerCase();
    return username.includes(query) || email.includes(query);
  });

  // Get current user ID - try multiple possible fields
  const currentUserId = currentUser?.userId || 
                       currentUser?.UserId || 
                       currentUser?.user_id || 
                       currentUser?.User_id ||
                       (currentUser && typeof currentUser === 'object' && 'userId' in currentUser ? currentUser.userId : null) ||
                       null;

  return (
    <div className="px-8 pt-8 pb-12">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Settings</h1>
        <p className="text-gray-600 mt-2">Manage system settings and user permissions</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Admin Users</CardTitle>
          <CardDescription>
            Manage users with admin privileges. Set roles (ADMIN or EMPLOYEE) and remove users.
          </CardDescription>
        </CardHeader>
        <CardContent>
              <div className="space-y-4">
                {/* Search Bar */}
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    placeholder="Search users..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10"
                  />
                </div>

                {/* Users Table */}
                {loading ? (
                  <div className="text-center py-8 text-gray-500">Loading users...</div>
                ) : filteredUsers.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">No users found</div>
                ) : (
                  <div className="border rounded-lg overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>User</TableHead>
                          <TableHead>Email</TableHead>
                          <TableHead>Role</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredUsers.map((user) => {
                          const userId = getField(user, "UserId", "userId");
                          const username = getField(user, "Username", "username") || "N/A";
                          const email = getField(user, "Email", "email") || "N/A";
                          const active = getField(user, "Active", "active") !== false;
                          const isAdmin = hasRole(user, "ADMIN");
                          const isEmployee = hasRole(user, "EMPLOYEE");
                          // Compare as strings to handle both number and string IDs
                          const isCurrentUser = userId != null && currentUserId != null && 
                                               String(userId) === String(currentUserId);

                          return (
                            <TableRow key={userId || `user-${username}`}>
                              <TableCell>
                                <div className="flex items-center gap-3">
                                  <div className="h-8 w-8 rounded-full bg-gray-200 flex items-center justify-center text-sm font-medium text-gray-600">
                                    {username.charAt(0).toUpperCase()}
                                  </div>
                                  <span className="font-medium">{username}</span>
                                </div>
                              </TableCell>
                              <TableCell className="text-gray-600">{email}</TableCell>
                              <TableCell>
                                <div className="flex items-center gap-2">
                                  {isAdmin ? (
                                    <span className="px-2 py-1 text-xs font-medium rounded-full bg-green-100 text-green-800">
                                      ADMIN
                                    </span>
                                  ) : isEmployee ? (
                                    <span className="px-2 py-1 text-xs font-medium rounded-full bg-blue-100 text-blue-800">
                                      EMPLOYEE
                                    </span>
                                  ) : (
                                    <span className="px-2 py-1 text-xs font-medium rounded-full bg-gray-100 text-gray-800">
                                      USER
                                    </span>
                                  )}
                                </div>
                              </TableCell>
                              <TableCell>
                                <span
                                  className={`px-2 py-1 text-xs font-medium rounded-full ${
                                    active
                                      ? "bg-green-100 text-green-800"
                                      : "bg-red-100 text-red-800"
                                  }`}
                                >
                                  {active ? "Active" : "Inactive"}
                                </span>
                              </TableCell>
                              <TableCell className="text-right">
                                <div className="flex items-center justify-end gap-2">
                                  {!isAdmin && (
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      onClick={() => handleUpdateRole(userId, "ADMIN", true)}
                                      className="h-8"
                                    >
                                      <Shield className="h-3 w-3 mr-1" />
                                      Make Admin
                                    </Button>
                                  )}
                                  {isAdmin && !isCurrentUser && (
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      onClick={() => handleUpdateRole(userId, "ADMIN", false)}
                                      className="h-8 text-red-600 hover:text-red-700 hover:bg-red-50"
                                    >
                                      <X className="h-3 w-3 mr-1" />
                                      Remove Admin
                                    </Button>
                                  )}
                                  {!isEmployee && !isAdmin && (
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      onClick={() => handleUpdateRole(userId, "EMPLOYEE", true)}
                                      className="h-8"
                                    >
                                      <User className="h-3 w-3 mr-1" />
                                      Make Employee
                                    </Button>
                                  )}
                                  {isEmployee && !isAdmin && (
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      onClick={() => handleUpdateRole(userId, "EMPLOYEE", false)}
                                      className="h-8"
                                    >
                                      <X className="h-3 w-3 mr-1" />
                                      Remove Employee
                                    </Button>
                                  )}
                                  {!isCurrentUser && (
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => handleDeleteUser(userId)}
                                      className="h-8 text-red-600 hover:text-red-700 hover:bg-red-50"
                                    >
                                      <X className="h-3 w-3" />
                                    </Button>
                                  )}
                                </div>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </div>
        </CardContent>
      </Card>
    </div>
  );
}
