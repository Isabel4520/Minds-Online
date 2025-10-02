-- AparcaNet Database Schema (single table approach)
-- MySQL 8.0+

CREATE DATABASE IF NOT EXISTS `parqueadero` CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
USE `parqueadero`;

-- Single table to store ACTIVE vehicles inside the parking.
-- When a vehicle leaves (factura generada), the row is DELETED.
CREATE TABLE IF NOT EXISTS `aparcanet` (
  `id`           INT          NOT NULL AUTO_INCREMENT,
  `full_name`    VARCHAR(120) NOT NULL,
  `document_id`  VARCHAR(32)  NOT NULL,
  `contact`      VARCHAR(40)  NULL,
  `plate`        VARCHAR(10)  NOT NULL,
  `type`         VARCHAR(20)  NOT NULL,
  `entry_time`   DATETIME     NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_plate` (`plate`),
  KEY `idx_entry_time` (`entry_time`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE utf8mb4_general_ci;
