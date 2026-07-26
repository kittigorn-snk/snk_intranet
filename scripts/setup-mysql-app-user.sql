-- Run as MySQL/MariaDB root once during setup.
-- Creates a least-privilege application user for snk_intranet.

CREATE DATABASE IF NOT EXISTS snk_intranet
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

-- Replace the password below before running (must match DATABASE_URL in .env).
-- Tip: in DATABASE_URL, encode # as %23 (example: pass#1 → pass%231).
CREATE USER IF NOT EXISTS 'snk_app'@'localhost' IDENTIFIED BY 'CHANGE_THIS_DB_PASSWORD';
-- CREATE USER IF NOT EXISTS does not update an existing password — always ALTER:
ALTER USER 'snk_app'@'localhost' IDENTIFIED BY 'CHANGE_THIS_DB_PASSWORD';

GRANT SELECT, INSERT, UPDATE, DELETE,
      CREATE, ALTER, INDEX, DROP, REFERENCES
  ON snk_intranet.*
  TO 'snk_app'@'localhost';

FLUSH PRIVILEGES;

-- IMPORTANT: If the MariaDB/MySQL server defaults client charset to tis620
-- (common on Thai Windows installs), Prisma will fail reading Thai text with:
--   Conversion failed: Couldn't convert data to UTF-8
-- Prefer setting in my.ini / my.cnf:
--   [client]
--   default-character-set=utf8mb4
--   [mysqld]
--   character-set-server=utf8mb4
--   collation-server=utf8mb4_unicode_ci
-- The app also runs SET NAMES utf8mb4 on each query as a safeguard.
