-- Add IsFeatured column to vehicles table
ALTER TABLE vehicles ADD COLUMN is_featured TINYINT(1) DEFAULT 0;

-- Add index for better query performance
CREATE INDEX idx_vehicles_is_featured ON vehicles(is_featured);

