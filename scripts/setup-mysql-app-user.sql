-- Run as MySQL/MariaDB root once during setup.
-- Creates a least-privilege application user for snk_intranet.

CREATE DATABASE IF NOT EXISTS snk_intranet
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

-- Replace the password below before running in a new environment.
CREATE USER IF NOT EXISTS 'snk_app'@'localhost' IDENTIFIED BY 'CHANGE_THIS_DB_PASSWORD';

GRANT SELECT, INSERT, UPDATE, DELETE,
      CREATE, ALTER, INDEX, DROP, REFERENCES
  ON snk_intranet.*
  TO 'snk_app'@'localhost';

FLUSH PRIVILEGES;
