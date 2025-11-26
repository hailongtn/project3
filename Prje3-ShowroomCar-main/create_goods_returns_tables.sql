-- =====================================================
-- Create Goods Return Tables
-- Run this script to create goods_returns and goods_return_items tables
-- =====================================================

USE showroom;

-- Drop tables if exist (be careful in production!)
DROP TABLE IF EXISTS goods_return_items;
DROP TABLE IF EXISTS goods_returns;

-- Create goods_returns table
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

-- Create goods_return_items table
CREATE TABLE goods_return_items (
  grt_item_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  grt_id BIGINT NOT NULL,
  vehicle_id BIGINT NOT NULL,
  reason VARCHAR(255) NULL,
  INDEX fk_grti_grt (grt_id),
  CONSTRAINT fk_grti_grt FOREIGN KEY (grt_id) REFERENCES goods_returns(grt_id),
  CONSTRAINT fk_grti_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(vehicle_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Verify tables created
SELECT 'goods_returns table created successfully' AS status;
SELECT 'goods_return_items table created successfully' AS status;







