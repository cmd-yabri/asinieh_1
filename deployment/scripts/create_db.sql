-- Creates the clinic role and database. Run as the postgres superuser.
-- ⚠ Change the password and mirror it in CLINIC_DB_PASSWORD on both PCs.
DO $$
BEGIN
   IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'clinic') THEN
      CREATE ROLE clinic LOGIN PASSWORD 'clinic';
   END IF;
END $$;

SELECT 'CREATE DATABASE clinic_erp OWNER clinic'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'clinic_erp')\gexec

GRANT ALL PRIVILEGES ON DATABASE clinic_erp TO clinic;
