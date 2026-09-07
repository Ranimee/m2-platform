DROP DATABASE IF EXISTS m2_platform;
CREATE DATABASE m2_platform CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE m2_platform;

CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('opex','ci_coordinator','controlling','plant_manager','pai','admin') NOT NULL,
  plant VARCHAR(80) DEFAULT NULL,
  department VARCHAR(80) DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE ideas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  cip_number VARCHAR(50) NOT NULL UNIQUE,
  title VARCHAR(255) NOT NULL,
  cip_leader_name VARCHAR(120) DEFAULT NULL,
  cip_leader_email VARCHAR(160) NOT NULL,
  cip_idm_number VARCHAR(80) DEFAULT NULL,
  plant VARCHAR(80) NOT NULL,
  area VARCHAR(100) DEFAULT NULL,
  department VARCHAR(100) DEFAULT NULL,
  segment VARCHAR(100) DEFAULT NULL,
  month VARCHAR(30) DEFAULT NULL,
  status ENUM('Pending','Validated','Rejected','IDM Submitted','Saving Calculation','Saving Validation','CIP Validation','PAI Conversion','Closed') NOT NULL DEFAULT 'Pending',
  rejection_reason TEXT DEFAULT NULL,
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
  created_by INT DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_ideas_user FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE status_history (
  id INT AUTO_INCREMENT PRIMARY KEY,
  idea_id INT NOT NULL,
  old_status VARCHAR(60) DEFAULT NULL,
  new_status VARCHAR(60) NOT NULL,
  action_by INT DEFAULT NULL,
  note TEXT DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_history_idea FOREIGN KEY (idea_id) REFERENCES ideas(id) ON DELETE CASCADE,
  CONSTRAINT fk_history_user FOREIGN KEY (action_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

SET @hash = '$2y$12$WR6ELEFP6GWJymbjo0MjfOegUFo1V9bV0fnaWLPdKPR3B/rqgXgvK';

INSERT INTO users (name, email, password_hash, role, plant, department) VALUES
('OpEx User', 'opex@leoni.local', @hash, 'opex', 'MH2', 'PAI'),
('CI Coordinator', 'ci@leoni.local', @hash, 'ci_coordinator', 'MH2', 'CI'),
('Controlling User', 'controlling@leoni.local', @hash, 'controlling', 'MH2', 'Controlling'),
('Plant Manager', 'plant.manager@leoni.local', @hash, 'plant_manager', 'MH2', 'Management'),
('PAI User', 'pai@leoni.local', @hash, 'pai', 'MH2', 'PAI'),
('Administrator', 'admin@leoni.local', @hash, 'admin', 'MH2', 'IT');

INSERT INTO ideas
(cip_number, title, cip_leader_name, cip_leader_email, cip_idm_number, plant, area, department, segment, month, status, saving_type, final_saving_amount, points, created_by)
VALUES
('749735', 'Changement des Splice étanche à Non étanche', 'Manel Cherif', 'opex@leoni.local', 'IDM-749735', 'MH2', 'INR FORD', 'PAI', 'Harness', 'July', 'Validated', NULL, NULL, NULL, 1),
('W-25-03027', 'Réparation Climatiseur', 'Mohamed Jlassi', 'opex@leoni.local', 'IDM-03027', 'VKF', 'VKF', 'PPE', 'Maintenance', 'December', 'Pending', NULL, NULL, NULL, 1),
('754926', 'Réduction de Consommation pour les éléments chauffant pour machine Mecalbi STCS EV0500 TS', 'Achref Amri', 'opex@leoni.local', 'IDM-754926', 'WTNMH', 'VKF', 'PPE', 'Energy', 'September', 'Saving Validation', 'gain', 5669.00, NULL, 1),
('W-25-02528', 'Centralisation des Machines Impression', 'Sahbi Ben Amor & Ridha Brahim', 'opex@leoni.local', 'IDM-02528', 'WPA', 'Cutting', 'Production', 'Printing', 'December', 'Saving Validation', 'saving', 6377.00, NULL, 1),
('W-25-01973', 'Optimisation QR code MH1 (Lancement des Auftrag)', 'Mahmoud Bouhel', 'opex@leoni.local', 'IDM-01973', 'MH1', 'DOORS', 'IT', 'Digital', 'September', 'Closed', 'saving', 5669.00, 85.04, 1);

INSERT INTO status_history (idea_id, old_status, new_status, action_by, note)
SELECT id, NULL, status, created_by, 'Seed data' FROM ideas;
