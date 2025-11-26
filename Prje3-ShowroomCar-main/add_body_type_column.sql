-- Add body_type column to vehicle_models table
ALTER TABLE vehicle_models ADD COLUMN body_type VARCHAR(50) DEFAULT NULL;
CREATE INDEX idx_vehicle_models_body_type ON vehicle_models(body_type);

