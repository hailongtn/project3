"use client";

import { useState, useEffect } from "react";
import { customersApi, salesOrdersApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { toast } from "sonner";
import { Plus, Search, Edit, Trash2, X, AlertTriangle, Eye, ShoppingCart } from "lucide-react";
import CustomerDialog from "./_components/customer-dialog";
import Breadcrumb from "@/components/breadcrumb";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export default function CustomersPage() {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [showDialog, setShowDialog] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [customerToDelete, setCustomerToDelete] = useState(null);
  const [showSalesOrdersDialog, setShowSalesOrdersDialog] = useState(false);
  const [selectedCustomerForOrders, setSelectedCustomerForOrders] = useState(null);
  const [salesOrders, setSalesOrders] = useState([]);
  const [loadingSalesOrders, setLoadingSalesOrders] = useState(false);

  useEffect(() => {
    fetchCustomers();
  }, []);

  const fetchCustomers = async () => {
    try {
      setLoading(true);
      const data = await customersApi.getAll();
      setCustomers(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Failed to fetch customers:", error);
      toast.error("Error", {
        description: error.message || "Failed to fetch customers",
      });
      setCustomers([]);
    } finally {
      setLoading(false);
    }
  };

  const getField = (obj, pascalKey, camelKey) => {
    if (!obj) return null;
    return obj[pascalKey] ?? obj[camelKey] ?? null;
  };

  const handleAdd = () => {
    setSelectedCustomer(null);
    setShowDialog(true);
  };

  const handleEdit = (customer) => {
    setSelectedCustomer(customer);
    setShowDialog(true);
  };

  const handleDeleteClick = (customer) => {
    setCustomerToDelete(customer);
    setShowDeleteDialog(true);
  };

  const handleDeleteConfirm = async () => {
    if (!customerToDelete) return;

    const customerId = customerToDelete.CustomerId ?? customerToDelete.customerId;

    try {
      await customersApi.delete(customerId);
      toast.success("Success", {
        description: "Customer deleted successfully",
      });
      setShowDeleteDialog(false);
      setCustomerToDelete(null);
      fetchCustomers();
    } catch (error) {
      toast.error("Error", {
        description: error.message || "Failed to delete customer",
      });
    }
  };

  const handleDialogClose = (shouldRefresh) => {
    setShowDialog(false);
    setSelectedCustomer(null);
    if (shouldRefresh) {
      fetchCustomers();
    }
  };

  const handleViewSalesOrders = async (customer) => {
    setSelectedCustomerForOrders(customer);
    setShowSalesOrdersDialog(true);
    setLoadingSalesOrders(true);

    try {
      const customerId = customer.CustomerId ?? customer.customerId;
      const allSalesOrders = await salesOrdersApi.getAll();
      const ordersArray = Array.isArray(allSalesOrders) ? allSalesOrders : [];
      const customerOrders = ordersArray.filter(
        (so) => {
          const soCustomerId = so.CustomerId ?? so.customerId;
          return soCustomerId?.toString() === customerId.toString();
        }
      );
      setSalesOrders(customerOrders);
    } catch (error) {
      console.error("Failed to fetch sales orders:", error);
      toast.error("Error", {
        description: error.message || "Failed to load sales orders",
      });
      setSalesOrders([]);
    } finally {
      setLoadingSalesOrders(false);
    }
  };

  const formatDate = (dateValue) => {
    if (!dateValue) return "N/A";
    try {
      if (typeof dateValue === "string") {
        const date = new Date(dateValue);
        if (!isNaN(date.getTime())) {
          return date.toLocaleDateString("vi-VN");
        }
      }
      return "N/A";
    } catch (error) {
      return "N/A";
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat("vi-VN", {
      style: "currency",
      currency: "VND",
    }).format(amount || 0);
  };

  const getStatusColor = (status) => {
    const colors = {
      PENDING: "bg-yellow-100 text-yellow-800",
      CONFIRMED: "bg-blue-100 text-blue-800",
      COMPLETED: "bg-green-100 text-green-800",
      CANCELLED: "bg-red-100 text-red-800",
    };
    return colors[status] || "bg-gray-100 text-gray-800";
  };

  const filteredCustomers = customers.filter((customer) => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase();
    const fullName = (getField(customer, "FullName", "fullName") || "").toLowerCase();
    const phone = (getField(customer, "Phone", "phone") || "").toLowerCase();
    const email = (getField(customer, "Email", "email") || "").toLowerCase();
    const address = (getField(customer, "Address", "address") || "").toLowerCase();
    
    return (
      fullName.includes(query) ||
      phone.includes(query) ||
      email.includes(query) ||
      address.includes(query)
    );
  });

  if (loading) {
    return (
      <div className="px-8 pt-8 pb-12">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="px-8 pt-8 pb-12">
      <Breadcrumb />
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Customers</h1>
          <p className="text-gray-600 mt-2">Manage customer information</p>
        </div>
        <Button onClick={handleAdd}>
          <Plus className="h-4 w-4 mr-2" />
          Add Customer
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Customers List</CardTitle>
          <CardDescription>
            View and manage all customers in the system
          </CardDescription>
        </CardHeader>
        <CardContent>
          {/* Search Bar */}
          <div className="mb-4 flex items-center gap-2">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Search by name, phone, email, or address..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
              {searchQuery && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="absolute right-1 top-1/2 transform -translate-y-1/2 h-6 w-6 p-0"
                  onClick={() => setSearchQuery("")}
                >
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>

          {/* Customers Table */}
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Customer ID</TableHead>
                  <TableHead>Full Name</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Address</TableHead>
                  <TableHead>Sales Orders</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredCustomers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-gray-500">
                      {searchQuery ? "No customers found matching your search" : "No customers found"}
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredCustomers.map((customer) => {
                    const customerId = getField(customer, "CustomerId", "customerId");
                    const fullName = getField(customer, "FullName", "fullName") || "N/A";
                    const phone = getField(customer, "Phone", "phone") || "N/A";
                    const email = getField(customer, "Email", "email") || "N/A";
                    const address = getField(customer, "Address", "address") || "N/A";

                    return (
                      <TableRow key={customerId}>
                        <TableCell className="font-medium">{customerId}</TableCell>
                        <TableCell>{fullName}</TableCell>
                        <TableCell>{phone}</TableCell>
                        <TableCell>{email}</TableCell>
                        <TableCell className="max-w-xs truncate" title={address}>
                          {address}
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleViewSalesOrders(customer)}
                            className="flex items-center gap-1"
                          >
                            <Eye className="h-4 w-4" />
                            View Orders
                          </Button>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleEdit(customer)}
                            >
                              <Edit className="h-4 w-4 mr-1" />
                              Edit
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleDeleteClick(customer)}
                              className="text-red-600 hover:text-red-700 hover:bg-red-50"
                            >
                              <Trash2 className="h-4 w-4 mr-1" />
                              Delete
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>

          {/* Summary */}
          {filteredCustomers.length > 0 && (
            <div className="mt-4 text-sm text-gray-600">
              Showing {filteredCustomers.length} of {customers.length} customer(s)
            </div>
          )}
        </CardContent>
      </Card>

      {/* Customer Dialog */}
      <CustomerDialog
        open={showDialog}
        onClose={handleDialogClose}
        customer={selectedCustomer}
      />

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-red-100">
                <AlertTriangle className="h-5 w-5 text-red-600" />
              </div>
              <div>
                <AlertDialogTitle>Delete Customer</AlertDialogTitle>
                <AlertDialogDescription className="mt-2">
                  Are you sure you want to delete{" "}
                  <span className="font-semibold text-gray-900">
                    {customerToDelete
                      ? (customerToDelete.FullName ?? customerToDelete.fullName ?? "this customer")
                      : "this customer"}
                  </span>
                  ? This action cannot be undone.
                </AlertDialogDescription>
              </div>
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setCustomerToDelete(null)}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              className="bg-red-600 hover:bg-red-700 focus:ring-red-600"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Sales Orders Dialog */}
      <Dialog open={showSalesOrdersDialog} onOpenChange={setShowSalesOrdersDialog}>
        <DialogContent className="w-[99vw] max-w-[99vw] h-[95vh] max-h-[95vh] flex flex-col p-6">
          <DialogHeader className="flex-shrink-0">
            <DialogTitle className="flex items-center gap-2">
              <ShoppingCart className="h-5 w-5" />
              Sales Orders - {selectedCustomerForOrders ? (selectedCustomerForOrders.FullName ?? selectedCustomerForOrders.fullName ?? "Customer") : "Customer"}
            </DialogTitle>
            <DialogDescription>
              View all sales orders for this customer
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto min-h-0">
            {loadingSalesOrders ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              </div>
            ) : salesOrders.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                No sales orders found for this customer
              </div>
            ) : (
              <div className="space-y-4">
                <div className="border rounded-lg">
                  <div className="overflow-x-auto">
                    <Table className="w-full">
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-[15%]">SO No</TableHead>
                          <TableHead className="w-[15%]">Order Date</TableHead>
                          <TableHead className="w-[15%]">Status</TableHead>
                          <TableHead className="w-[15%]">Items</TableHead>
                          <TableHead className="text-right w-[20%]">Grand Total</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {salesOrders.map((order) => {
                          const soNo = getField(order, "SoNo", "soNo") || "N/A";
                          const orderDate = getField(order, "OrderDate", "orderDate");
                          const status = getField(order, "Status", "status") || "N/A";
                          const items = getField(order, "Items", "items") || [];
                          const grandTotal = getField(order, "GrandTotal", "grandTotal") || 0;

                          return (
                            <TableRow key={getField(order, "SoId", "soId")}>
                              <TableCell className="font-medium">{soNo}</TableCell>
                              <TableCell>{formatDate(orderDate)}</TableCell>
                              <TableCell>
                                <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(status)}`}>
                                  {status}
                                </span>
                              </TableCell>
                              <TableCell>
                                {Array.isArray(items) ? items.length : 0} item(s)
                              </TableCell>
                              <TableCell className="text-right font-semibold">
                                {formatCurrency(grandTotal)}
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                </div>

                <div className="pt-4 border-t flex-shrink-0">
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-600">
                      Total Orders: <span className="font-semibold">{salesOrders.length}</span>
                    </span>
                    <span className="text-sm text-gray-600">
                      Total Amount: <span className="font-semibold text-blue-600">
                        {formatCurrency(salesOrders.reduce((sum, order) => {
                          const total = getField(order, "GrandTotal", "grandTotal") || 0;
                          return sum + total;
                        }, 0))}
                      </span>
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
