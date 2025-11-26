-- =====================================================
-- ShowroomCar - Full Database Setup Script
-- Chạy file này để tạo database hoàn chỉnh
-- =====================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- Tạo database
DROP DATABASE IF EXISTS showroom;
CREATE DATABASE showroom CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE showroom;

-- =====================================================
-- 1) Identity & Access
-- =====================================================
CREATE TABLE roles (
  role_id INT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(50) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE users (
  user_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(100) NOT NULL UNIQUE,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE user_roles (
  user_id BIGINT NOT NULL,
  role_id INT NOT NULL,
  PRIMARY KEY (user_id, role_id),
  CONSTRAINT fk_user_roles_user FOREIGN KEY (user_id) REFERENCES users(user_id),
  CONSTRAINT fk_user_roles_role FOREIGN KEY (role_id) REFERENCES roles(role_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =====================================================
-- 2) Parties
-- =====================================================
CREATE TABLE customers (
  customer_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(50) UNIQUE,
  full_name VARCHAR(200) NOT NULL,
  phone VARCHAR(30),
  email VARCHAR(255),
  address TEXT,
  id_no VARCHAR(50),
  created_at DATETIME NOT NULL,
  updated_at DATETIME NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE suppliers (
  supplier_id INT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(50) NOT NULL UNIQUE,
  name VARCHAR(200) NOT NULL,
  phone VARCHAR(30),
  email VARCHAR(255),
  address TEXT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =====================================================
-- 3) Catalog & Inventory
-- =====================================================
CREATE TABLE brands (
  brand_id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  country VARCHAR(80)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE vehicle_models (
  model_id INT AUTO_INCREMENT PRIMARY KEY,
  model_no VARCHAR(50) NOT NULL UNIQUE,
  name VARCHAR(150) NOT NULL,
  brand_id INT NOT NULL,
  base_price DECIMAL(14,2) NOT NULL DEFAULT 0,
  fuel_type VARCHAR(20),
  transmission VARCHAR(10),
  body_type VARCHAR(50) NULL,
  seat_no INT,
  mileage INT DEFAULT 0,
  description TEXT,
  active TINYINT(1) NOT NULL DEFAULT 1,
  CONSTRAINT fk_vehicle_models_brand FOREIGN KEY (brand_id) REFERENCES brands(brand_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE warehouses (
  warehouse_id INT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(50) NOT NULL UNIQUE,
  name VARCHAR(150) NOT NULL,
  address TEXT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE supplier_models (
  supplier_id INT NOT NULL,
  model_id INT NOT NULL,
  PRIMARY KEY (supplier_id, model_id),
  CONSTRAINT fk_sm_supplier FOREIGN KEY (supplier_id) REFERENCES suppliers(supplier_id),
  CONSTRAINT fk_sm_model FOREIGN KEY (model_id) REFERENCES vehicle_models(model_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =====================================================
-- Vehicle Requests (Yêu cầu xe từ khách hàng)
-- =====================================================
CREATE TABLE vehicle_requests (
  request_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  customer_id BIGINT NOT NULL,
  model_id INT NOT NULL,
  preferred_color VARCHAR(50),
  notes TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
  vehicle_id BIGINT NULL,
  so_id BIGINT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  processed_at DATETIME NULL,
  CONSTRAINT fk_vr_customer FOREIGN KEY (customer_id) REFERENCES customers(customer_id),
  CONSTRAINT fk_vr_model FOREIGN KEY (model_id) REFERENCES vehicle_models(model_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE vehicles (
  vehicle_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  model_id INT NOT NULL,
  vin VARCHAR(64) NOT NULL UNIQUE,
  engine_no VARCHAR(64) NOT NULL UNIQUE,
  color VARCHAR(50),
  year INT,
  status VARCHAR(20) NOT NULL,
  current_warehouse_id INT,
  reserved_request_id BIGINT NULL,
  acquired_at DATETIME NULL,
  updated_at DATETIME NULL,
  INDEX ix_vehicles_status_wh (status, current_warehouse_id),
  INDEX ix_vehicles_model_color (model_id, color),
  CONSTRAINT fk_vehicles_model FOREIGN KEY (model_id) REFERENCES vehicle_models(model_id),
  CONSTRAINT fk_vehicles_wh FOREIGN KEY (current_warehouse_id) REFERENCES warehouses(warehouse_id),
  CONSTRAINT fk_vehicles_request FOREIGN KEY (reserved_request_id) REFERENCES vehicle_requests(request_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Add FK from vehicle_requests to vehicles
ALTER TABLE vehicle_requests ADD CONSTRAINT fk_vr_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(vehicle_id);

CREATE TABLE vehicle_images (
  image_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  vehicle_id BIGINT NOT NULL,
  url TEXT NOT NULL,
  kind VARCHAR(20),
  sort_order INT DEFAULT 0,
  created_at DATETIME NULL,
  CONSTRAINT fk_vehicle_images_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(vehicle_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE inventory_moves (
  move_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  vehicle_id BIGINT NOT NULL,
  from_warehouse_id INT NULL,
  to_warehouse_id INT NULL,
  reason VARCHAR(20) NOT NULL,
  moved_at DATETIME NULL,
  moved_by BIGINT NULL,
  CONSTRAINT fk_inventory_moves_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(vehicle_id),
  CONSTRAINT fk_inventory_moves_from_wh FOREIGN KEY (from_warehouse_id) REFERENCES warehouses(warehouse_id),
  CONSTRAINT fk_inventory_moves_to_wh FOREIGN KEY (to_warehouse_id) REFERENCES warehouses(warehouse_id),
  CONSTRAINT fk_inventory_moves_user FOREIGN KEY (moved_by) REFERENCES users(user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =====================================================
-- 4) Procurement (PO -> GR)
-- =====================================================
CREATE TABLE purchase_orders (
  po_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  po_no VARCHAR(50) NOT NULL UNIQUE,
  supplier_id INT NOT NULL,
  status VARCHAR(20) NOT NULL,
  order_date DATE NOT NULL,
  total_amount DECIMAL(14,2) NOT NULL DEFAULT 0,
  created_by BIGINT NULL,
  created_at DATETIME NULL,
  CONSTRAINT fk_po_supplier FOREIGN KEY (supplier_id) REFERENCES suppliers(supplier_id),
  CONSTRAINT fk_po_user FOREIGN KEY (created_by) REFERENCES users(user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE purchase_order_items (
  po_item_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  po_id BIGINT NOT NULL,
  model_id INT NOT NULL,
  qty INT NOT NULL,
  unit_price DECIMAL(14,2) NOT NULL,
  line_total DECIMAL(14,2) NULL,
  CONSTRAINT fk_poi_po FOREIGN KEY (po_id) REFERENCES purchase_orders(po_id),
  CONSTRAINT fk_poi_model FOREIGN KEY (model_id) REFERENCES vehicle_models(model_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE goods_receipts (
  gr_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  gr_no VARCHAR(50) NOT NULL UNIQUE,
  po_id BIGINT NULL,
  receipt_date DATE NOT NULL,
  warehouse_id INT NOT NULL,
  created_by BIGINT NULL,
  created_at DATETIME NULL,
  CONSTRAINT fk_gr_po FOREIGN KEY (po_id) REFERENCES purchase_orders(po_id),
  CONSTRAINT fk_gr_wh FOREIGN KEY (warehouse_id) REFERENCES warehouses(warehouse_id),
  CONSTRAINT fk_gr_user FOREIGN KEY (created_by) REFERENCES users(user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE goods_returns (
  grt_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  grt_no VARCHAR(50) NOT NULL,
  po_id BIGINT NULL,
  supplier_id INT NOT NULL,
  return_date DATE NOT NULL,
  created_at DATETIME NULL,
  INDEX fk_grt_po (po_id),
  INDEX fk_grt_supplier (supplier_id),
  CONSTRAINT fk_grt_po FOREIGN KEY (po_id) REFERENCES purchase_orders(po_id) ON DELETE SET NULL,
  CONSTRAINT fk_grt_supplier FOREIGN KEY (supplier_id) REFERENCES suppliers(supplier_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE goods_return_items (
  grt_item_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  grt_id BIGINT NOT NULL,
  vehicle_id BIGINT NOT NULL,
  reason VARCHAR(255) NULL,
  INDEX fk_grti_grt (grt_id),
  CONSTRAINT fk_grti_grt FOREIGN KEY (grt_id) REFERENCES goods_returns(grt_id),
  CONSTRAINT fk_grti_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(vehicle_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE goods_receipt_items (
  gr_item_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  gr_id BIGINT NOT NULL,
  vehicle_id BIGINT NOT NULL UNIQUE,
  landed_cost DECIMAL(14,2) DEFAULT 0,
  CONSTRAINT fk_gri_gr FOREIGN KEY (gr_id) REFERENCES goods_receipts(gr_id),
  CONSTRAINT fk_gri_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(vehicle_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =====================================================
-- 5) Sales (Quotation -> SO -> Service -> Invoice)
-- =====================================================
CREATE TABLE quotations (
  quote_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  quote_no VARCHAR(50) NOT NULL UNIQUE,
  customer_id BIGINT NOT NULL,
  quote_date DATE NOT NULL,
  status VARCHAR(20) NOT NULL,
  subtotal DECIMAL(14,2) NOT NULL DEFAULT 0,
  discount DECIMAL(14,2) NOT NULL DEFAULT 0,
  tax DECIMAL(14,2) NOT NULL DEFAULT 0,
  grand_total DECIMAL(14,2) NOT NULL DEFAULT 0,
  created_by BIGINT NULL,
  CONSTRAINT fk_quote_customer FOREIGN KEY (customer_id) REFERENCES customers(customer_id),
  CONSTRAINT fk_quote_user FOREIGN KEY (created_by) REFERENCES users(user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE quotation_items (
  quote_item_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  quote_id BIGINT NOT NULL,
  model_id INT NOT NULL,
  qty INT NOT NULL,
  unit_price DECIMAL(14,2) NOT NULL,
  line_total DECIMAL(14,2) NULL,
  CONSTRAINT fk_qi_quote FOREIGN KEY (quote_id) REFERENCES quotations(quote_id),
  CONSTRAINT fk_qi_model FOREIGN KEY (model_id) REFERENCES vehicle_models(model_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE sales_orders (
  so_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  so_no VARCHAR(50) NOT NULL UNIQUE,
  customer_id BIGINT NOT NULL,
  order_date DATE NOT NULL,
  status VARCHAR(20) NOT NULL,
  created_by BIGINT NULL,
  assigned_to BIGINT NULL,
  subtotal DECIMAL(14,2) NOT NULL DEFAULT 0,
  discount DECIMAL(14,2) NOT NULL DEFAULT 0,
  tax DECIMAL(14,2) NOT NULL DEFAULT 0,
  grand_total DECIMAL(14,2) NOT NULL DEFAULT 0,
  INDEX ix_so_cust_status_date (customer_id, status, order_date),
  CONSTRAINT fk_so_customer FOREIGN KEY (customer_id) REFERENCES customers(customer_id),
  CONSTRAINT fk_so_created_by FOREIGN KEY (created_by) REFERENCES users(user_id),
  CONSTRAINT fk_so_assigned_to FOREIGN KEY (assigned_to) REFERENCES users(user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Add FK from vehicle_requests to sales_orders
ALTER TABLE vehicle_requests ADD CONSTRAINT fk_vr_so FOREIGN KEY (so_id) REFERENCES sales_orders(so_id);

CREATE TABLE sales_order_items (
  so_item_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  so_id BIGINT NOT NULL,
  vehicle_id BIGINT NOT NULL UNIQUE,
  sell_price DECIMAL(14,2) NOT NULL,
  discount DECIMAL(14,2) DEFAULT 0,
  tax DECIMAL(14,2) DEFAULT 0,
  line_total DECIMAL(14,2) NULL,
  CONSTRAINT fk_soi_so FOREIGN KEY (so_id) REFERENCES sales_orders(so_id),
  CONSTRAINT fk_soi_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(vehicle_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE allotments (
  allot_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  so_id BIGINT NOT NULL,
  vehicle_id BIGINT NOT NULL UNIQUE,
  reserved_at DATETIME NULL,
  status VARCHAR(20) NOT NULL,
  CONSTRAINT fk_allot_so FOREIGN KEY (so_id) REFERENCES sales_orders(so_id),
  CONSTRAINT fk_allot_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(vehicle_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE service_orders (
  svc_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  svc_no VARCHAR(50) NOT NULL UNIQUE,
  vehicle_id BIGINT NOT NULL,
  so_id BIGINT NULL,
  scheduled_date DATE NULL,
  completed_date DATETIME NULL,
  status VARCHAR(20) NOT NULL,
  notes TEXT,
  completed_notes TEXT NULL,
  created_by BIGINT NULL,
  created_at DATETIME NULL,
  CONSTRAINT fk_svc_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(vehicle_id),
  CONSTRAINT fk_svc_so FOREIGN KEY (so_id) REFERENCES sales_orders(so_id),
  CONSTRAINT fk_svc_user FOREIGN KEY (created_by) REFERENCES users(user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =====================================================
-- 6) Registration & Documents
-- =====================================================
CREATE TABLE vehicle_registrations (
  reg_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  vehicle_id BIGINT NOT NULL UNIQUE,
  reg_no VARCHAR(50),
  reg_date DATE,
  owner_name VARCHAR(200),
  address TEXT,
  fields TEXT,
  CONSTRAINT fk_reg_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(vehicle_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE documents (
  doc_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  doc_no VARCHAR(50) NOT NULL UNIQUE,
  doc_type VARCHAR(20) NOT NULL,
  doc_date DATE NOT NULL,
  customer_id BIGINT NULL,
  related_id BIGINT NULL,
  related_table VARCHAR(50) NULL,
  storage_url TEXT NOT NULL,
  created_by BIGINT NULL,
  created_at DATETIME NULL,
  CONSTRAINT fk_doc_customer FOREIGN KEY (customer_id) REFERENCES customers(customer_id),
  CONSTRAINT fk_doc_user FOREIGN KEY (created_by) REFERENCES users(user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE document_links (
  link_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  doc_id BIGINT NOT NULL,
  entity_table VARCHAR(50) NOT NULL,
  entity_id BIGINT NOT NULL,
  CONSTRAINT fk_doclink_doc FOREIGN KEY (doc_id) REFERENCES documents(doc_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =====================================================
-- 7) Invoicing & Payments
-- =====================================================
CREATE TABLE invoices (
  invoice_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  invoice_no VARCHAR(50) NOT NULL UNIQUE,
  so_id BIGINT NULL,
  customer_id BIGINT NOT NULL,
  invoice_date DATE NOT NULL,
  status VARCHAR(20) NOT NULL,
  subtotal DECIMAL(14,2) NOT NULL DEFAULT 0,
  discount DECIMAL(14,2) NOT NULL DEFAULT 0,
  tax DECIMAL(14,2) NOT NULL DEFAULT 0,
  grand_total DECIMAL(14,2) NOT NULL DEFAULT 0,
  created_by BIGINT NULL,
  created_at DATETIME NULL,
  CONSTRAINT fk_inv_so FOREIGN KEY (so_id) REFERENCES sales_orders(so_id),
  CONSTRAINT fk_inv_customer FOREIGN KEY (customer_id) REFERENCES customers(customer_id),
  CONSTRAINT fk_inv_user FOREIGN KEY (created_by) REFERENCES users(user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE invoice_items (
  inv_item_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  invoice_id BIGINT NOT NULL,
  vehicle_id BIGINT NOT NULL,
  unit_price DECIMAL(14,2) NOT NULL,
  discount DECIMAL(14,2) DEFAULT 0,
  tax DECIMAL(14,2) DEFAULT 0,
  line_total DECIMAL(14,2) NULL,
  CONSTRAINT fk_invi_inv FOREIGN KEY (invoice_id) REFERENCES invoices(invoice_id),
  CONSTRAINT fk_invi_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(vehicle_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE payments (
  payment_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  receipt_no VARCHAR(50) NOT NULL UNIQUE,
  customer_id BIGINT NOT NULL,
  payment_date DATE NOT NULL,
  method VARCHAR(20) NOT NULL,
  amount DECIMAL(14,2) NOT NULL,
  notes TEXT,
  CONSTRAINT fk_pay_customer FOREIGN KEY (customer_id) REFERENCES customers(customer_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE payment_allocations (
  alloc_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  payment_id BIGINT NOT NULL,
  invoice_id BIGINT NOT NULL,
  amount_applied DECIMAL(14,2) NOT NULL,
  CONSTRAINT fk_alloc_pay FOREIGN KEY (payment_id) REFERENCES payments(payment_id),
  CONSTRAINT fk_alloc_invoice FOREIGN KEY (invoice_id) REFERENCES invoices(invoice_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =====================================================
-- 8) Waitlist
-- =====================================================
CREATE TABLE waitlists (
  waitlist_id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE waitlist_entries (
  entry_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  waitlist_id INT NOT NULL,
  customer_id BIGINT NOT NULL,
  model_id INT NOT NULL,
  preferred_color VARCHAR(50),
  requested_date DATE,
  status VARCHAR(20) NOT NULL,
  CONSTRAINT fk_wle_waitlist FOREIGN KEY (waitlist_id) REFERENCES waitlists(waitlist_id),
  CONSTRAINT fk_wle_customer FOREIGN KEY (customer_id) REFERENCES customers(customer_id),
  CONSTRAINT fk_wle_model FOREIGN KEY (model_id) REFERENCES vehicle_models(model_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =====================================================
-- 9) Audit
-- =====================================================
CREATE TABLE audit_logs (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  entity VARCHAR(50) NOT NULL,
  entity_id BIGINT NOT NULL,
  action VARCHAR(20) NOT NULL,
  changes TEXT,
  actor_user_id BIGINT NULL,
  created_at DATETIME NULL,
  CONSTRAINT fk_audit_user FOREIGN KEY (actor_user_id) REFERENCES users(user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

SET FOREIGN_KEY_CHECKS = 1;

-- =====================================================
-- SAMPLE DATA
-- =====================================================

-- Roles
INSERT INTO roles (code, name) VALUES 
('ADMIN', 'Administrator'),
('SALES', 'Sales Staff'),
('WAREHOUSE', 'Warehouse Staff');

-- Users (password: 123456)
INSERT INTO users (username, email, password_hash, active, created_at) VALUES 
('admin', 'admin@showroom.com', '$2a$11$rK7T0gU5tZqW5XdVJpY9KuQGqZzZM1234567890abcdefghij', 1, NOW()),
('sales1', 'sales1@showroom.com', '$2a$11$rK7T0gU5tZqW5XdVJpY9KuQGqZzZM1234567890abcdefghij', 1, NOW());

INSERT INTO user_roles (user_id, role_id) VALUES (1, 1), (2, 2);

-- Customers
INSERT INTO customers (code, full_name, phone, email, address, id_no, created_at) VALUES 
('CUST001', 'Nguyen Van A', '0901234567', 'nguyenvana@email.com', '123 Le Loi, Q1, HCM', '001234567890', NOW()),
('CUST002', 'Tran Thi B', '0912345678', 'tranthib@email.com', '456 Nguyen Hue, Q1, HCM', '001234567891', NOW()),
('CUST003', 'Le Van C', '0923456789', 'levanc@email.com', '789 Hai Ba Trung, Q3, HCM', '001234567892', NOW());

-- Suppliers
INSERT INTO suppliers (code, name, phone, email, address) VALUES 
('SUP001', 'Toyota Vietnam', '02838123456', 'contact@toyota.vn', 'KCN Long Binh, Bien Hoa, Dong Nai'),
('SUP002', 'Honda Vietnam', '02838234567', 'contact@honda.vn', 'KCN Vinh Phuc'),
('SUP003', 'Ford Vietnam', '02838345678', 'contact@ford.vn', 'KCN Hai Duong');

-- Brands
INSERT INTO brands (name, country) VALUES 
('Toyota', 'Japan'),
('Honda', 'Japan'),
('Ford', 'USA'),
('BMW', 'Germany'),
('Mercedes-Benz', 'Germany'),
('Hyundai', 'South Korea'),
('Kia', 'South Korea');

-- Vehicle Models
INSERT INTO vehicle_models (model_no, name, brand_id, base_price, fuel_type, transmission, body_type, seat_no, mileage, description, active) VALUES
-- Toyota
('CAMRY-25', 'Camry 2.5Q', 1, 1200000000, 'Petrol', 'AT', 'Sedan', 5, 0, 'Toyota Camry 2.5Q - Sedan cao cấp với động cơ 2.5L mạnh mẽ', 1),
('COROLLA-18', 'Corolla Cross 1.8V', 1, 850000000, 'Hybrid', 'CVT', 'SUV', 5, 0, 'Toyota Corolla Cross Hybrid - SUV tiết kiệm nhiên liệu', 1),
('FORTUNER-28', 'Fortuner 2.8 4x4', 1, 1450000000, 'Diesel', 'AT', 'SUV', 7, 0, 'Toyota Fortuner - SUV 7 chỗ mạnh mẽ', 1),
('VIOS-15', 'Vios 1.5G', 1, 550000000, 'Petrol', 'CVT', 'Sedan', 5, 0, 'Toyota Vios - Sedan phổ thông bán chạy nhất', 1),
-- Honda
('CIVIC-15', 'Civic RS 1.5 Turbo', 2, 900000000, 'Petrol', 'CVT', 'Sedan', 5, 0, 'Honda Civic RS - Sedan thể thao với động cơ Turbo', 1),
('CRV-15', 'CR-V 1.5L Turbo', 2, 1100000000, 'Petrol', 'CVT', 'SUV', 7, 0, 'Honda CR-V - SUV 7 chỗ cao cấp', 1),
('ACCORD-20', 'Accord 2.0 Turbo', 2, 1350000000, 'Petrol', 'CVT', 'Sedan', 5, 0, 'Honda Accord - Sedan hạng D cao cấp', 1),
-- Ford
('RANGER-20', 'Ranger Wildtrak 2.0', 3, 950000000, 'Diesel', 'AT', 'Pickup', 5, 0, 'Ford Ranger Wildtrak - Bán tải mạnh mẽ', 1),
('EVEREST-20', 'Everest Titanium 2.0', 3, 1450000000, 'Diesel', 'AT', 'SUV', 7, 0, 'Ford Everest - SUV 7 chỗ sang trọng', 1),
-- BMW
('BMW-320I', '320i Sport Line', 4, 1800000000, 'Petrol', 'AT', 'Sedan', 5, 0, 'BMW 320i - Sedan thể thao hạng sang', 1),
('BMW-X3', 'X3 xDrive30i', 4, 2500000000, 'Petrol', 'AT', 'SUV', 5, 0, 'BMW X3 - SUV hạng sang cỡ trung', 1),
-- Mercedes
('MERC-C200', 'C200 AMG', 5, 1950000000, 'Petrol', 'AT', 'Sedan', 5, 0, 'Mercedes C200 AMG - Sedan sang trọng', 1),
('MERC-GLC', 'GLC 300 4MATIC', 5, 2650000000, 'Petrol', 'AT', 'SUV', 5, 0, 'Mercedes GLC - SUV hạng sang', 1),
-- Hyundai
('TUCSON-20', 'Tucson 2.0 Premium', 6, 950000000, 'Petrol', 'AT', 'SUV', 5, 0, 'Hyundai Tucson - SUV hiện đại', 1),
('SANTAFE-22', 'Santa Fe 2.2D Premium', 6, 1350000000, 'Diesel', 'AT', 'SUV', 7, 0, 'Hyundai Santa Fe - SUV 7 chỗ cao cấp', 1),
-- Kia
('SORENTO-22', 'Sorento 2.2D Signature', 7, 1350000000, 'Diesel', 'AT', 'SUV', 7, 0, 'Kia Sorento - SUV 7 chỗ thiết kế đẹp', 1),
('K5-20', 'K5 2.0 GT-Line', 7, 950000000, 'Petrol', 'AT', 'Sedan', 5, 0, 'Kia K5 - Sedan thể thao hiện đại', 1);

-- Supplier Models (liên kết supplier với model họ cung cấp)
INSERT INTO supplier_models (supplier_id, model_id) VALUES
(1, 1), (1, 2), (1, 3), (1, 4),  -- Toyota Vietnam
(2, 5), (2, 6), (2, 7),          -- Honda Vietnam
(3, 8), (3, 9);                   -- Ford Vietnam

-- Warehouses
INSERT INTO warehouses (code, name, address) VALUES 
('WH01', 'Kho Quận 7', '123 Nguyễn Thị Thập, Q7, HCM'),
('WH02', 'Kho Thủ Đức', '456 Xa Lộ Hà Nội, Thủ Đức, HCM'),
('WH03', 'Showroom Quận 1', '789 Lê Lợi, Q1, HCM');

-- Vehicles
INSERT INTO vehicles (model_id, vin, engine_no, color, year, status, current_warehouse_id, acquired_at, updated_at) VALUES
-- Toyota Camry
(1, 'VIN2024CAMRY001', 'ENG2024CAMRY001', 'Đen', 2024, 'IN_STOCK', 1, NOW(), NOW()),
(1, 'VIN2024CAMRY002', 'ENG2024CAMRY002', 'Trắng', 2024, 'IN_STOCK', 1, NOW(), NOW()),
(1, 'VIN2024CAMRY003', 'ENG2024CAMRY003', 'Đỏ', 2024, 'IN_STOCK', 2, NOW(), NOW()),
-- Toyota Corolla Cross
(2, 'VIN2024COROLLA001', 'ENG2024COROLLA001', 'Trắng', 2024, 'IN_STOCK', 1, NOW(), NOW()),
(2, 'VIN2024COROLLA002', 'ENG2024COROLLA002', 'Xám', 2024, 'IN_STOCK', 2, NOW(), NOW()),
-- Toyota Fortuner
(3, 'VIN2024FORTUNER001', 'ENG2024FORTUNER001', 'Đen', 2024, 'IN_STOCK', 1, NOW(), NOW()),
(3, 'VIN2024FORTUNER002', 'ENG2024FORTUNER002', 'Trắng', 2024, 'IN_STOCK', 2, NOW(), NOW()),
-- Toyota Vios
(4, 'VIN2024VIOS001', 'ENG2024VIOS001', 'Đỏ', 2024, 'IN_STOCK', 3, NOW(), NOW()),
(4, 'VIN2024VIOS002', 'ENG2024VIOS002', 'Bạc', 2024, 'IN_STOCK', 3, NOW(), NOW()),
-- Honda Civic
(5, 'VIN2024CIVIC001', 'ENG2024CIVIC001', 'Đỏ', 2024, 'IN_STOCK', 1, NOW(), NOW()),
(5, 'VIN2024CIVIC002', 'ENG2024CIVIC002', 'Xám', 2024, 'IN_STOCK', 2, NOW(), NOW()),
-- Honda CR-V
(6, 'VIN2024CRV001', 'ENG2024CRV001', 'Đen', 2024, 'IN_STOCK', 1, NOW(), NOW()),
(6, 'VIN2024CRV002', 'ENG2024CRV002', 'Trắng', 2024, 'IN_STOCK', 2, NOW(), NOW()),
-- Ford Ranger
(8, 'VIN2024RANGER001', 'ENG2024RANGER001', 'Cam', 2024, 'IN_STOCK', 1, NOW(), NOW()),
(8, 'VIN2024RANGER002', 'ENG2024RANGER002', 'Xám', 2024, 'IN_STOCK', 2, NOW(), NOW()),
-- BMW 320i
(10, 'VIN2024BMW320001', 'ENG2024BMW320001', 'Trắng', 2024, 'IN_STOCK', 3, NOW(), NOW()),
-- Mercedes C200
(12, 'VIN2024MERCC200001', 'ENG2024MERCC200001', 'Đen', 2024, 'IN_STOCK', 3, NOW(), NOW()),
-- Hyundai Tucson
(14, 'VIN2024TUCSON001', 'ENG2024TUCSON001', 'Xanh', 2024, 'IN_STOCK', 1, NOW(), NOW()),
-- Kia Sorento
(16, 'VIN2024SORENTO001', 'ENG2024SORENTO001', 'Trắng', 2024, 'IN_STOCK', 2, NOW(), NOW());

-- Waitlists
INSERT INTO waitlists (name) VALUES 
('Danh sách chờ xe mới'),
('Danh sách VIP');

-- =====================================================
-- DONE - Database ready to use!
-- =====================================================

