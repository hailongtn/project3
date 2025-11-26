-- =====================================================
-- Clear Data: Vehicles, PO, GR, SO
-- Xóa dữ liệu từ các bảng: Vehicles, Purchase Orders, Goods Receipts, Service Orders
-- =====================================================

USE showroom;

-- Tắt kiểm tra foreign key tạm thời
SET FOREIGN_KEY_CHECKS = 0;

-- 1. Xóa Goods Return Items (nếu bảng tồn tại)


-- 2. Xóa Goods Returns (nếu bảng tồn tại)

-- 3. Xóa Service Orders (SO)
DELETE FROM service_orders;

-- 4. Xóa Goods Receipt Items
DELETE FROM goods_receipt_items;

-- 5. Xóa Goods Receipts (GR)
DELETE FROM goods_receipts;

-- 6. Xóa Purchase Order Items
DELETE FROM purchase_order_items;

-- 7. Xóa Purchase Orders (PO)
DELETE FROM purchase_orders;

-- 8. Xóa dữ liệu liên quan đến Vehicles
DELETE FROM vehicle_images;
DELETE FROM inventory_moves;

-- 9. Xóa Vehicles (cuối cùng vì nhiều bảng khác reference)
DELETE FROM vehicles;

-- Bật lại kiểm tra foreign key
SET FOREIGN_KEY_CHECKS = 1;

-- Reset AUTO_INCREMENT
ALTER TABLE vehicles AUTO_INCREMENT = 1;
ALTER TABLE purchase_orders AUTO_INCREMENT = 1;
ALTER TABLE purchase_order_items AUTO_INCREMENT = 1;
ALTER TABLE goods_receipts AUTO_INCREMENT = 1;
ALTER TABLE goods_receipt_items AUTO_INCREMENT = 1;
ALTER TABLE service_orders AUTO_INCREMENT = 1;
ALTER TABLE vehicle_images AUTO_INCREMENT = 1;
ALTER TABLE inventory_moves AUTO_INCREMENT = 1;

-- Xác nhận
SELECT 'Data cleared successfully!' AS status;
SELECT 'Vehicles, PO, GR, SO data has been deleted' AS message;

