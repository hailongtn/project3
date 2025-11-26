-- Rename column specs to description in vehicle_models table
-- This script renames the 'specs' column to 'description' in the vehicle_models table

ALTER TABLE vehicle_models 
CHANGE COLUMN specs description TEXT;


















