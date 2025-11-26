-- Move mileage from vehicles to vehicle_models
-- Step 1: Add mileage column to vehicle_models
ALTER TABLE vehicle_models ADD COLUMN mileage INT DEFAULT 0;

-- Step 2: Copy mileage from vehicles to vehicle_models (use average or first value per model)
-- This will set the default mileage for each model based on existing vehicles
UPDATE vehicle_models vm
SET mileage = (
    SELECT COALESCE(AVG(v.mileage), 0)
    FROM vehicles v
    WHERE v.model_id = vm.model_id
    AND v.mileage IS NOT NULL
    AND v.mileage > 0
)
WHERE EXISTS (
    SELECT 1 FROM vehicles v WHERE v.model_id = vm.model_id AND v.mileage IS NOT NULL
);

-- Step 3: Remove mileage column from vehicles
ALTER TABLE vehicles DROP COLUMN mileage;

