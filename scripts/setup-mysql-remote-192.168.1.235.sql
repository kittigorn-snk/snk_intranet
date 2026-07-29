-- Run as MySQL/MariaDB ADMIN on 192.168.1.235
-- Prefer: node scripts/migrate-db-to-remote.mjs (injects password securely).
-- Or replace CHANGE_THIS_DB_PASSWORD below, then:
--   mysql -h 192.168.1.235 -P 3306 -u root -p --skip-ssl < scripts/setup-mysql-remote-192.168.1.235.sql

CREATE DATABASE IF NOT EXISTS snk_intranet
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE USER IF NOT EXISTS 'snk_app'@'%' IDENTIFIED BY 'CHANGE_THIS_DB_PASSWORD';
ALTER USER 'snk_app'@'%' IDENTIFIED BY 'CHANGE_THIS_DB_PASSWORD';

GRANT SELECT, INSERT, UPDATE, DELETE,
      CREATE, ALTER, INDEX, DROP, REFERENCES
  ON snk_intranet.*
  TO 'snk_app'@'%';

FLUSH PRIVILEGES;
