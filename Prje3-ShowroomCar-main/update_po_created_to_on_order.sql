-- Script to update VehicleRequest status from PO_CREATED to ON_ORDER
-- Run this script to update existing data in the database

UPDATE vehicle_requests
SET status = 'ON_ORDER'
WHERE status = 'PO_CREATED';

-- Verify the update
SELECT 
    status,
    COUNT(*) as count
FROM vehicle_requests
GROUP BY status
ORDER BY status;

