-- Add mileage column to vehicles table
ALTER TABLE vehicles ADD COLUMN mileage INT DEFAULT 0;
CREATE INDEX idx_vehicles_mileage ON vehicles(mileage);

