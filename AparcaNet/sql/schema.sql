-- Schema for Parqueadero (MySQL)
CREATE DATABASE IF NOT EXISTS parqueadero CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
USE parqueadero;

CREATE TABLE IF NOT EXISTS owners (
  document_id VARCHAR(32) PRIMARY KEY,
  full_name   VARCHAR(120) NOT NULL,
  contact     VARCHAR(40)  NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS vehicles (
  plate              VARCHAR(10) PRIMARY KEY,
  type               VARCHAR(20) NOT NULL,
  owner_document_id  VARCHAR(32) NOT NULL,
  CONSTRAINT fk_vehicle_owner FOREIGN KEY (owner_document_id) REFERENCES owners(document_id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS parking_sessions (
  id           VARCHAR(64) PRIMARY KEY,
  plate        VARCHAR(10) NOT NULL,
  entry_time   DATETIME NOT NULL,
  exit_time    DATETIME NULL,
  total_hours  INT NULL,
  total_amount INT NULL,
  CONSTRAINT fk_session_vehicle FOREIGN KEY (plate) REFERENCES vehicles(plate) ON UPDATE CASCADE ON DELETE RESTRICT,
  INDEX idx_active (plate, exit_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
