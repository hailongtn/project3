-- Migration: Create supplier_models table
-- This table links suppliers with vehicle models (many-to-many relationship)

CREATE TABLE IF NOT EXISTS supplier_models (
  supplier_model_id INT AUTO_INCREMENT PRIMARY KEY,
  supplier_id INT NOT NULL,
  model_id INT NOT NULL,
  created_at DATETIME NULL,
  UNIQUE KEY uk_supplier_model (supplier_id, model_id),
  INDEX fk_sm_supplier (supplier_id),
  INDEX fk_sm_model (model_id),
  CONSTRAINT fk_sm_supplier 
    FOREIGN KEY (supplier_id) REFERENCES suppliers(supplier_id) 
    ON DELETE CASCADE,
  CONSTRAINT fk_sm_model 
    FOREIGN KEY (model_id) REFERENCES vehicle_models(model_id) 
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

