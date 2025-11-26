"use client";

import { useState, useEffect } from "react";
import { customersApi, salesOrdersApi, invoicesApi, reportsApi } from "@/lib/api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, ShoppingCart, DollarSign, TrendingUp } from "lucide-react";
import { Bar, Line } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from "chart.js";

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

export default function AdminDashboard() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    customers: { count: 0, change: 0 },
    orders: { count: 0, change: 0 },
    revenue: { total: 0, change: 0 },
    target: { current: 0, target: 0, percentage: 0 },
  });
  const [monthlyRevenue, setMonthlyRevenue] = useState([]);
  const [statisticsData, setStatisticsData] = useState([]);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);

      // Fetch all data in parallel
      const [customers, orders, invoices, revenue] = await Promise.all([
        customersApi.getAll().catch(() => []),
        salesOrdersApi.getAll().catch(() => []),
        invoicesApi.getAll().catch(() => []),
        reportsApi.getMonthlyRevenue().catch(() => []),
      ]);

      // Calculate customers count
      const customersCount = Array.isArray(customers) ? customers.length : 0;
      const prevCustomersCount = Math.floor(customersCount * 0.89); // Simulate previous period
      const customersChange = customersCount > 0 
        ? ((customersCount - prevCustomersCount) / prevCustomersCount) * 100 
        : 0;

      // Calculate orders count
      const ordersCount = Array.isArray(orders) ? orders.length : 0;
      const prevOrdersCount = Math.floor(ordersCount * 1.1); // Simulate previous period
      const ordersChange = prevOrdersCount > 0
        ? ((ordersCount - prevOrdersCount) / prevOrdersCount) * 100
        : 0;

      // Calculate revenue
      const revenueTotal = Array.isArray(invoices)
        ? invoices.reduce((sum, inv) => {
            const total = inv.GrandTotal ?? inv.grandTotal ?? 0;
            return sum + (typeof total === "number" ? total : 0);
          }, 0)
        : 0;

      // Calculate monthly revenue for charts
      const revenueData = Array.isArray(revenue) ? revenue : [];
      setMonthlyRevenue(revenueData);
      setStatisticsData(revenueData);

      // Calculate target (assume target is 20% higher than current revenue)
      const targetAmount = revenueTotal * 1.2;
      const targetPercentage = targetAmount > 0 ? (revenueTotal / targetAmount) * 100 : 0;

      // Calculate today's revenue (simulate)
      const todayRevenue = revenueTotal * 0.1; // 10% of total as today's revenue

      setStats({
        customers: {
          count: customersCount,
          change: customersChange,
        },
        orders: {
          count: ordersCount,
          change: ordersChange,
        },
        revenue: {
          total: revenueTotal,
          change: 10, // Simulate 10% increase
        },
        target: {
          current: revenueTotal,
          target: targetAmount,
          percentage: targetPercentage,
          today: todayRevenue,
        },
      });
    } catch (error) {
      console.error("Failed to fetch dashboard data:", error);
    } finally {
      setLoading(false);
    }
  };

  // Prepare monthly sales chart data
  const monthlySalesData = {
    labels: [
      "Jan", "Feb", "Mar", "Apr", "May", "Jun",
      "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
    ],
    datasets: [
      {
        label: "Sales",
        data: (() => {
          const data = new Array(12).fill(0);
          monthlyRevenue.forEach((item) => {
            const period = item.Period || item.period || "";
            const match = period.match(/(\d{4})-(\d{2})/);
            if (match) {
              const month = parseInt(match[2]) - 1; // 0-indexed
              const total = item.Total ?? item.total ?? 0;
              data[month] = typeof total === "number" ? total / 1000000 : 0; // Convert to millions
            }
          });
          return data;
        })(),
        backgroundColor: "rgba(59, 130, 246, 0.5)",
        borderColor: "rgba(59, 130, 246, 1)",
        borderWidth: 1,
      },
    ],
  };

  // Prepare statistics chart data
  const statisticsChartData = {
    labels: monthlySalesData.labels,
    datasets: [
      {
        label: "Revenue",
        data: monthlySalesData.datasets[0].data,
        borderColor: "rgba(59, 130, 246, 1)",
        backgroundColor: "rgba(59, 130, 246, 0.1)",
        fill: true,
        tension: 0.4,
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false,
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        grid: {
          color: "rgba(0, 0, 0, 0.05)",
        },
      },
      x: {
        grid: {
          display: false,
        },
      },
    },
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat("vi-VN", {
      style: "currency",
      currency: "VND",
      minimumFractionDigits: 0,
    }).format(value);
  };

  const formatCompact = (value) => {
    if (value >= 1000000) {
      return `${(value / 1000000).toFixed(1)}M`;
    }
    if (value >= 1000) {
      return `${(value / 1000).toFixed(1)}K`;
    }
    return value.toString();
  };

  if (loading) {
    return (
      <div className="p-8">
        <div className="flex items-center justify-center h-64">
          <p className="text-gray-500">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Customers Card */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Customers</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCompact(stats.customers.count)}</div>
            <p className="text-xs text-muted-foreground mt-1">
              <span className={stats.customers.change >= 0 ? "text-green-600" : "text-red-600"}>
                {stats.customers.change >= 0 ? "↑" : "↓"} {Math.abs(stats.customers.change).toFixed(2)}%
              </span>
              {" "}from last month
            </p>
          </CardContent>
        </Card>

        {/* Orders Card */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Orders</CardTitle>
            <ShoppingCart className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCompact(stats.orders.count)}</div>
            <p className="text-xs text-muted-foreground mt-1">
              <span className={stats.orders.change >= 0 ? "text-green-600" : "text-red-600"}>
                {stats.orders.change >= 0 ? "↑" : "↓"} {Math.abs(stats.orders.change).toFixed(2)}%
              </span>
              {" "}from last month
            </p>
          </CardContent>
        </Card>

        {/* Sales Card */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Sales</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCompact(stats.revenue.total)}</div>
            <p className="text-xs text-muted-foreground mt-1">
              <span className="text-green-600">
                ↑ {stats.revenue.change}%
              </span>
              {" "}from last month
            </p>
          </CardContent>
        </Card>

        {/* Revenue Card */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Revenue</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCompact(stats.revenue.total)}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Total revenue this month
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Monthly Sales Chart */}
        <Card>
          <CardHeader>
            <CardTitle>Monthly Sales</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              <Bar data={monthlySalesData} options={chartOptions} />
            </div>
          </CardContent>
        </Card>

        {/* Monthly Target Card */}
        <Card>
          <CardHeader>
            <CardTitle>Monthly Target</CardTitle>
            <CardDescription>Target you've set for each month</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Progress Circle */}
            <div className="flex flex-col items-center justify-center">
              <div className="relative w-48 h-48">
                <svg className="transform -rotate-90 w-48 h-48">
                  <circle
                    cx="96"
                    cy="96"
                    r="80"
                    stroke="currentColor"
                    strokeWidth="16"
                    fill="transparent"
                    className="text-gray-200"
                  />
                  <circle
                    cx="96"
                    cy="96"
                    r="80"
                    stroke="currentColor"
                    strokeWidth="16"
                    fill="transparent"
                    strokeDasharray={`${2 * Math.PI * 80}`}
                    strokeDashoffset={`${2 * Math.PI * 80 * (1 - Math.min(stats.target.percentage, 100) / 100)}`}
                    className="text-blue-600 transition-all duration-500"
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-3xl font-bold">{Math.min(stats.target.percentage, 100).toFixed(2)}%</span>
                  <span className="text-sm text-green-600 font-medium">+10%</span>
                </div>
              </div>
            </div>

            {/* Message */}
            <div className="text-center text-sm text-muted-foreground">
              <p>
                You earn {formatCurrency(stats.target.today)} today, it's higher than last month. Keep up your good work!
              </p>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-4 text-center">
              <div>
                <p className="text-xs text-muted-foreground">Target</p>
                <p className="text-sm font-semibold">{formatCompact(stats.target.target)}</p>
                <p className="text-xs text-red-600">↓</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Revenue</p>
                <p className="text-sm font-semibold">{formatCompact(stats.target.current)}</p>
                <p className="text-xs text-green-600">↑</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Today</p>
                <p className="text-sm font-semibold">{formatCompact(stats.target.today)}</p>
                <p className="text-xs text-green-600">↑</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Statistics Chart */}
      <Card>
        <CardHeader>
          <CardTitle>Statistics</CardTitle>
          <CardDescription>Target you've set for each month</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2 mb-4">
            <button className="px-4 py-2 bg-blue-600 text-white rounded-md text-sm font-medium">
              Monthly
            </button>
            <button className="px-4 py-2 bg-gray-100 text-gray-700 rounded-md text-sm font-medium hover:bg-gray-200">
              Quarterly
            </button>
            <button className="px-4 py-2 bg-gray-100 text-gray-700 rounded-md text-sm font-medium hover:bg-gray-200">
              Annually
            </button>
          </div>
          <div className="h-[300px]">
            <Line data={statisticsChartData} options={chartOptions} />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
