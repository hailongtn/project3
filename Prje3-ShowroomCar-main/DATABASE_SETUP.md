# Database Setup Guide

## Option 1: Setup MySQL User (Recommended for Production)

### Step 1: Run SQL Script

Mở MySQL Command Line hoặc MySQL Workbench và chạy script `setup-database.sql`:

```bash
mysql -u root -p < setup-database.sql
```

Hoặc copy nội dung và chạy trong MySQL:

```sql
CREATE DATABASE IF NOT EXISTS showroom CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'showroom_user'@'localhost' IDENTIFIED BY '123456';
GRANT ALL PRIVILEGES ON showroom.* TO 'showroom_user'@'localhost';
FLUSH PRIVILEGES;
```

### Step 2: Verify Connection

Connection string trong `appsettings.json`:
```
server=localhost;database=showroom;user=showroom_user;password=123456;
```

## Option 2: Use Root User (Development Only)

Nếu bạn muốn dùng root user cho development (không khuyến khích cho production):

### Update `appsettings.Development.json`:

```json
{
  "ConnectionStrings": {
    "DefaultConnection": "server=localhost;database=showroom;user=root;password=YOUR_ROOT_PASSWORD;"
  }
}
```

**Lưu ý:** 
- Nếu root không có password, để trống: `password=;`
- Nếu root có password, thay `YOUR_ROOT_PASSWORD` bằng password thật

## Verify Database Connection

1. Đảm bảo MySQL đang chạy
2. Tạo database nếu chưa có:
   ```sql
   CREATE DATABASE IF NOT EXISTS showroom;
   ```
3. Restart backend application
4. Kiểm tra logs - không còn lỗi "Access denied"

## Troubleshooting

### Error: Access denied for user 'showroom_user'@'localhost'

**Giải pháp:**
1. Chạy script `setup-database.sql` với quyền root
2. Hoặc sử dụng root user trong `appsettings.Development.json`

### Error: Unknown database 'showroom'

**Giải pháp:**
```sql
CREATE DATABASE showroom CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

### Error: Can't connect to MySQL server

**Giải pháp:**
1. Kiểm tra MySQL service đang chạy
2. Kiểm tra port (mặc định 3306)
3. Kiểm tra firewall settings








