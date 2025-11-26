-- Update Sales Order status from DRAFT to WAITING
-- Run this script to update existing records in the database

UPDATE sales_orders
SET status = 'WAITING'
WHERE status = 'DRAFT';

