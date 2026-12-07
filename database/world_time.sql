-- WORLD TIME · Base de datos para XAMPP (MySQL / MariaDB)
-- Cómo importarla: abre http://localhost/phpmyadmin → pestaña "Importar" → elige este archivo → Continuar.

CREATE DATABASE IF NOT EXISTS world_time CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE world_time;

-- Usuarios (la contraseña NUNCA se guarda: solo su hash generado con password_hash)
CREATE TABLE IF NOT EXISTS users (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(40)  NOT NULL,
  email         VARCHAR(120) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_login    TIMESTAMP    NULL DEFAULT NULL
) ENGINE=InnoDB;

-- Datos de cada usuario (favoritas, alarmas, logros, ajustes…) guardados como JSON
CREATE TABLE IF NOT EXISTS user_data (
  user_id    INT UNSIGNED NOT NULL,
  k          VARCHAR(40)  NOT NULL,
  v          MEDIUMTEXT   NOT NULL,
  updated_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, k),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Puntajes del Desafío horario (para el ranking mundial)
CREATE TABLE IF NOT EXISTS scores (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id    INT UNSIGNED NOT NULL,
  points     INT UNSIGNED NOT NULL,
  correct    TINYINT UNSIGNED NOT NULL,
  created_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX (points),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
