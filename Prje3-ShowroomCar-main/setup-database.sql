-- Script để setup database và user cho ShowroomCar
-- Chạy script này với MySQL root user

-- Tạo database nếu chưa có
CREATE DATABASE IF NOT EXISTS showroom CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Xóa user cũ nếu muốn reset (optional)
DROP USER IF EXISTS 'showroom_user'@'localhost';

-- Tạo user mới với password
CREATE USER 'showroom_user'@'localhost' IDENTIFIED BY '123456';

-- Cấp quyền cho user
GRANT ALL PRIVILEGES ON showroom.* TO 'showroom_user'@'localhost';

-- Áp dụng quyền
FLUSH PRIVILEGES;

-- Kiểm tra
SELECT User, Host FROM mysql.user WHERE User = 'showroom_user';
SHOW GRANTS FOR 'showroom_user'@'localhost';








