-- M2 Platform - fresh MariaDB 10.4+ installation
-- This creates the complete current schema and one initial Admin account.
-- It intentionally does not contain rows from the damaged database.

CREATE DATABASE IF NOT EXISTS m2_platform
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
USE m2_platform;

SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS cip_bank_transactions;
DROP TABLE IF EXISTS cip_bank_accounts;
DROP TABLE IF EXISTS dashboard_targets;
DROP TABLE IF EXISTS idea_saving_allocations;
DROP TABLE IF EXISTS idea_leaders;
DROP TABLE IF EXISTS cip_participants;
DROP TABLE IF EXISTS idea_supporting_files;
DROP TABLE IF EXISTS status_history;
DROP TABLE IF EXISTS ideas;
DROP TABLE IF EXISTS plant_segments;
DROP TABLE IF EXISTS plants;
DROP TABLE IF EXISTS users;

CREATE TABLE users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('opex','ci_coordinator','controlling','plant_manager','pai','admin') NOT NULL,
  plant VARCHAR(80) DEFAULT NULL,
  department VARCHAR(80) DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  account_status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'approved',
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_role_status (role, account_status),
  KEY idx_users_plant (plant)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE plants (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  plant_code VARCHAR(80) NOT NULL,
  plant_name VARCHAR(160) NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_plants_code (plant_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE plant_segments (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  plant_id INT UNSIGNED NOT NULL,
  segment_name VARCHAR(160) NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_plant_segments (plant_id, segment_name),
  CONSTRAINT fk_segments_plant
    FOREIGN KEY (plant_id) REFERENCES plants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE ideas (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  cip_number VARCHAR(50) NOT NULL,
  title VARCHAR(255) NOT NULL,
  cip_leader_name VARCHAR(120) DEFAULT NULL,
  cip_leader_email VARCHAR(160) NOT NULL,
  cip_idm_number VARCHAR(80) DEFAULT NULL,
  plant VARCHAR(80) NOT NULL,
  area VARCHAR(100) DEFAULT NULL,
  department VARCHAR(100) DEFAULT NULL,
  segment VARCHAR(100) DEFAULT NULL,
  month VARCHAR(30) DEFAULT NULL,
  idea_year SMALLINT UNSIGNED DEFAULT NULL,
  status VARCHAR(80) NOT NULL DEFAULT 'Pending',
  rejection_reason TEXT NULL,
  idm_sheet_path VARCHAR(255) DEFAULT NULL,
  presentation_path VARCHAR(255) DEFAULT NULL,
  kaizen_card_path VARCHAR(255) DEFAULT NULL,
  saving_sheet_path VARCHAR(255) DEFAULT NULL,
  supporting_evidence_path VARCHAR(255) DEFAULT NULL,
  final_saving_sheet_path VARCHAR(255) DEFAULT NULL,
  saving_type ENUM('gain','saving') DEFAULT NULL,
  final_saving_amount DECIMAL(14,2) DEFAULT NULL,
  points DECIMAL(14,2) DEFAULT NULL,
  email_sent TINYINT(1) NOT NULL DEFAULT 0,
  created_by INT UNSIGNED DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  controlling_gain_type VARCHAR(50) DEFAULT NULL,
  controlling_percent DECIMAL(8,2) DEFAULT NULL,
  plant_q1_domain_choice VARCHAR(20) DEFAULT NULL,
  plant_q1_percent DECIMAL(8,2) DEFAULT NULL,
  plant_q3_generalization_choice VARCHAR(20) DEFAULT NULL,
  plant_q3_percent DECIMAL(8,2) DEFAULT NULL,
  plant_q4_new_idea_choice VARCHAR(20) DEFAULT NULL,
  plant_q4_percent DECIMAL(8,2) DEFAULT NULL,
  total_note_percent DECIMAL(8,2) DEFAULT NULL,
  reward_amount_dt DECIMAL(14,2) DEFAULT NULL,
  reward_cap_dt DECIMAL(14,2) DEFAULT NULL,
  pai_points_sheet_path VARCHAR(255) DEFAULT NULL,
  ci_pending_comment TEXT NULL,
  payroll_comment TEXT NULL,
  final_saving_amount_tnd DECIMAL(14,2) DEFAULT NULL,
  validation_pdf_path VARCHAR(255) DEFAULT NULL,
  controlling_validator_name VARCHAR(120) DEFAULT NULL,
  plant_manager_validator_name VARCHAR(120) DEFAULT NULL,
  cip_leader_matricule VARCHAR(80) DEFAULT NULL,
  plant_validator_name VARCHAR(120) DEFAULT NULL,
  controlling_q1_domain_choice VARCHAR(20) DEFAULT NULL,
  controlling_q3_generalization_choice VARCHAR(20) DEFAULT NULL,
  controlling_q4_new_idea_choice VARCHAR(20) DEFAULT NULL,
  controlling_email_sent_at DATETIME DEFAULT NULL,
  idea_type ENUM('cip','innovation') NOT NULL DEFAULT 'cip',
  innovation_number VARCHAR(80) DEFAULT NULL,
  innovation_gain_tnd DECIMAL(14,2) DEFAULT NULL,
  innovation_prime_tnd DECIMAL(14,2) DEFAULT NULL,
  innovation_points DECIMAL(14,2) DEFAULT NULL,
  innovation_validated_at DATETIME DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_ideas_cip_number (cip_number),
  KEY idx_ideas_status (status),
  KEY idx_ideas_plant (plant),
  KEY idx_ideas_type (idea_type),
  KEY idx_ideas_year (idea_year),
  KEY idx_ideas_created_by (created_by),
  CONSTRAINT fk_ideas_user
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE status_history (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  idea_id INT UNSIGNED NOT NULL,
  old_status VARCHAR(80) DEFAULT NULL,
  new_status VARCHAR(80) NOT NULL,
  action_by INT UNSIGNED DEFAULT NULL,
  note TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_history_idea (idea_id),
  KEY idx_history_action_by (action_by),
  CONSTRAINT fk_history_idea
    FOREIGN KEY (idea_id) REFERENCES ideas(id) ON DELETE CASCADE,
  CONSTRAINT fk_history_user
    FOREIGN KEY (action_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE idea_supporting_files (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  idea_id INT UNSIGNED NOT NULL,
  file_path VARCHAR(255) NOT NULL,
  original_name VARCHAR(255) DEFAULT NULL,
  uploaded_by INT UNSIGNED DEFAULT NULL,
  uploaded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_supporting_idea (idea_id),
  KEY idx_supporting_user (uploaded_by),
  CONSTRAINT fk_supporting_idea
    FOREIGN KEY (idea_id) REFERENCES ideas(id) ON DELETE CASCADE,
  CONSTRAINT fk_supporting_user
    FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE cip_participants (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  idea_id INT UNSIGNED NOT NULL,
  participant_name VARCHAR(120) NOT NULL,
  participant_email VARCHAR(160) DEFAULT NULL,
  percentage DECIMAL(8,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_participants_idea (idea_id),
  CONSTRAINT fk_participants_idea
    FOREIGN KEY (idea_id) REFERENCES ideas(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE idea_leaders (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  idea_id INT UNSIGNED NOT NULL,
  leader_name VARCHAR(120) NOT NULL,
  leader_email VARCHAR(160) DEFAULT NULL,
  leader_department VARCHAR(100) DEFAULT NULL,
  share_percent DECIMAL(8,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  prime_amount_tnd DECIMAL(14,2) NOT NULL DEFAULT 0,
  points_earned DECIMAL(14,2) NOT NULL DEFAULT 0,
  leader_matricule VARCHAR(80) DEFAULT NULL,
  PRIMARY KEY (id),
  KEY idx_leaders_idea (idea_id),
  KEY idx_leaders_matricule (leader_matricule),
  CONSTRAINT fk_leaders_idea
    FOREIGN KEY (idea_id) REFERENCES ideas(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE idea_saving_allocations (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  idea_id INT UNSIGNED NOT NULL,
  allocation_type ENUM('plant','department') NOT NULL,
  plant VARCHAR(80) NOT NULL,
  department VARCHAR(100) DEFAULT NULL,
  allocation_percent DECIMAL(8,2) NOT NULL DEFAULT 0,
  saving_amount_euro DECIMAL(14,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_allocations_idea (idea_id),
  CONSTRAINT fk_allocations_idea
    FOREIGN KEY (idea_id) REFERENCES ideas(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE dashboard_targets (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  target_year SMALLINT UNSIGNED NOT NULL,
  target_type VARCHAR(80) NOT NULL,
  plant VARCHAR(80) DEFAULT NULL,
  target_name VARCHAR(160) NOT NULL,
  target_year_value DECIMAL(16,2) NOT NULL DEFAULT 0,
  stretch_year_value DECIMAL(16,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  segment VARCHAR(100) DEFAULT NULL,
  department VARCHAR(100) DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_dashboard_target (target_year, target_type, plant, target_name),
  KEY idx_targets_year (target_year),
  KEY idx_targets_type (target_type),
  KEY idx_targets_plant (plant)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE cip_bank_accounts (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  employee_name VARCHAR(120) NOT NULL,
  employee_email VARCHAR(160) DEFAULT NULL,
  plant VARCHAR(80) DEFAULT NULL,
  points_balance DECIMAL(16,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  employee_matricule VARCHAR(80) DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_bank_matricule (employee_matricule),
  KEY idx_bank_email (employee_email),
  KEY idx_bank_name_plant (employee_name, plant)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE cip_bank_transactions (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  account_id INT UNSIGNED NOT NULL,
  idea_id INT UNSIGNED DEFAULT NULL,
  transaction_type ENUM('earned','purchase','adjustment','opening_balance') NOT NULL,
  prime_amount_tnd DECIMAL(14,2) DEFAULT NULL,
  share_percent DECIMAL(8,2) DEFAULT NULL,
  points_amount DECIMAL(16,2) NOT NULL DEFAULT 0,
  purchase_details TEXT NULL,
  created_by INT UNSIGNED DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  purchase_bc_number VARCHAR(120) DEFAULT NULL,
  purchase_price_tnd DECIMAL(14,2) DEFAULT NULL,
  employee_matricule VARCHAR(80) DEFAULT NULL,
  innovation_number VARCHAR(80) DEFAULT NULL,
  saving_gain_type VARCHAR(50) DEFAULT NULL,
  expires_at DATE DEFAULT NULL,
  expired_at DATETIME DEFAULT NULL,
  remaining_points DECIMAL(16,2) DEFAULT NULL,
  innovation_gain_tnd DECIMAL(14,2) DEFAULT NULL,
  PRIMARY KEY (id),
  KEY idx_transactions_account (account_id),
  KEY idx_transactions_idea (idea_id),
  KEY idx_transactions_created_by (created_by),
  KEY idx_transactions_type (transaction_type),
  KEY idx_transactions_expires (expires_at),
  CONSTRAINT fk_transactions_account
    FOREIGN KEY (account_id) REFERENCES cip_bank_accounts(id) ON DELETE CASCADE,
  CONSTRAINT fk_transactions_idea
    FOREIGN KEY (idea_id) REFERENCES ideas(id) ON DELETE SET NULL,
  CONSTRAINT fk_transactions_user
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;

-- Initial Admin account. Temporary password: password123
SET @admin_hash = '$2y$12$WR6ELEFP6GWJymbjo0MjfOegUFo1V9bV0fnaWLPdKPR3B/rqgXgvK';

INSERT INTO users
  (name, email, password_hash, role, plant, department, account_status)
VALUES
  ('Administrator', 'admin@leoni.local', @admin_hash, 'admin', 'MH', 'IT', 'approved');

INSERT INTO plants (plant_code, plant_name) VALUES
  ('MH', 'MH'),
  ('RBA', 'RBA'),
  ('OEM', 'OEM'),
  ('MS', 'MS'),
  ('MN', 'MN'),
  ('JLR', 'JLR'),
  

INSERT INTO plant_segments (plant_id, segment_name)
SELECT id, 'MRA' FROM plants WHERE plant_code = 'MH'
UNION ALL SELECT id, 'FAH' FROM plants WHERE plant_code = 'MH'
UNION ALL SELECT id, 'Doors' FROM plants WHERE plant_code = 'MH'
UNION ALL SELECT id, 'INR AUDI' FROM plants WHERE plant_code = 'MH'
UNION ALL SELECT id, 'INR FORD' FROM plants WHERE plant_code = 'MH'
UNION ALL SELECT id, 'INR NEO-SEAT' FROM plants WHERE plant_code = 'MH'
UNION ALL SELECT id, 'CUTTING' FROM plants WHERE plant_code = 'MH'
UNION ALL SELECT id, 'WPA' FROM plants WHERE plant_code = 'MH';
