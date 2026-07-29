-- SeniorCare Connect core tables.
-- Idempotent: safe to run on a fresh or existing database.

CREATE TABLE IF NOT EXISTS medicines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  dosage text,
  purpose text,
  frequency text NOT NULL DEFAULT 'daily' CHECK (frequency IN ('daily','weekly')),
  reminder_time text,
  start_date date,
  end_date date,
  food_timing text CHECK (food_timing IS NULL OR food_timing IN ('before_food','after_food','with_food','anytime')),
  notes text,
  active boolean NOT NULL DEFAULT true,
  stock_quantity int NOT NULL DEFAULT 0,
  low_stock_threshold int NOT NULL DEFAULT 5,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE medicines ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_own_medicines" ON medicines;
CREATE POLICY "select_own_medicines" ON medicines FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_medicines" ON medicines;
CREATE POLICY "insert_own_medicines" ON medicines FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_medicines" ON medicines;
CREATE POLICY "update_own_medicines" ON medicines FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_medicines" ON medicines;
CREATE POLICY "delete_own_medicines" ON medicines FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS reminder_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  medicine_id uuid REFERENCES medicines(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'taken' CHECK (status IN ('taken','missed','upcoming','skipped')),
  taken_at timestamptz,
  scheduled_time timestamptz,
  snooze_count int NOT NULL DEFAULT 0,
  alert_sent boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE reminder_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_own_reminder_logs" ON reminder_logs;
CREATE POLICY "select_own_reminder_logs" ON reminder_logs FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_reminder_logs" ON reminder_logs;
CREATE POLICY "insert_own_reminder_logs" ON reminder_logs FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_reminder_logs" ON reminder_logs;
CREATE POLICY "update_own_reminder_logs" ON reminder_logs FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_reminder_logs" ON reminder_logs;
CREATE POLICY "delete_own_reminder_logs" ON reminder_logs FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS reminder_logs_user_id_created_at_idx ON reminder_logs (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS reminder_logs_medicine_id_created_at_idx ON reminder_logs (medicine_id, created_at DESC);

CREATE TABLE IF NOT EXISTS health_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text,
  date_of_birth date,
  age int,
  gender text,
  blood_group text,
  height text,
  weight text,
  allergies text[] DEFAULT '{}',
  medical_conditions text[] DEFAULT '{}',
  current_medications text[] DEFAULT '{}',
  disabilities text[] DEFAULT '{}',
  notes text,
  emergency_contact_name text,
  emergency_contact_relationship text,
  emergency_contact_phone text,
  doctor_name text,
  doctor_phone text,
  insurance_provider text,
  insurance_number text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id)
);
ALTER TABLE health_profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_own_health_profiles" ON health_profiles;
CREATE POLICY "select_own_health_profiles" ON health_profiles FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_health_profiles" ON health_profiles;
CREATE POLICY "insert_own_health_profiles" ON health_profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_health_profiles" ON health_profiles;
CREATE POLICY "update_own_health_profiles" ON health_profiles FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_health_profiles" ON health_profiles;
CREATE POLICY "delete_own_health_profiles" ON health_profiles FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS trusted_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  relationship text,
  phone text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE trusted_contacts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_own_trusted_contacts" ON trusted_contacts;
CREATE POLICY "select_own_trusted_contacts" ON trusted_contacts FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_trusted_contacts" ON trusted_contacts;
CREATE POLICY "insert_own_trusted_contacts" ON trusted_contacts FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_trusted_contacts" ON trusted_contacts;
CREATE POLICY "update_own_trusted_contacts" ON trusted_contacts FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_trusted_contacts" ON trusted_contacts;
CREATE POLICY "delete_own_trusted_contacts" ON trusted_contacts FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  type text NOT NULL DEFAULT 'info',
  title text,
  body text,
  read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_own_notifications" ON notifications;
CREATE POLICY "select_own_notifications" ON notifications FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_notifications" ON notifications;
CREATE POLICY "insert_own_notifications" ON notifications FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_notifications" ON notifications;
CREATE POLICY "update_own_notifications" ON notifications FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_notifications" ON notifications;
CREATE POLICY "delete_own_notifications" ON notifications FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  type text NOT NULL DEFAULT 'doctor' CHECK (type IN ('doctor','hospital','blood_test','vaccination','custom')),
  doctor text,
  location text,
  date_time timestamptz NOT NULL,
  notes text,
  reminder_minutes int NOT NULL DEFAULT 30,
  status text NOT NULL DEFAULT 'upcoming' CHECK (status IN ('upcoming','completed','cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_own_appointments" ON appointments;
CREATE POLICY "select_own_appointments" ON appointments FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_appointments" ON appointments;
CREATE POLICY "insert_own_appointments" ON appointments FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_appointments" ON appointments;
CREATE POLICY "update_own_appointments" ON appointments FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_appointments" ON appointments;
CREATE POLICY "delete_own_appointments" ON appointments FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS appointments_user_id_date_time_idx ON appointments (user_id, date_time DESC);

CREATE TABLE IF NOT EXISTS water_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  glasses int NOT NULL DEFAULT 0,
  target int NOT NULL DEFAULT 8,
  date date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, date)
);
ALTER TABLE water_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_own_water_logs" ON water_logs;
CREATE POLICY "select_own_water_logs" ON water_logs FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_water_logs" ON water_logs;
CREATE POLICY "insert_own_water_logs" ON water_logs FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_water_logs" ON water_logs;
CREATE POLICY "update_own_water_logs" ON water_logs FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_water_logs" ON water_logs;
CREATE POLICY "delete_own_water_logs" ON water_logs FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public_health_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text,
  blood_group text,
  emergency_contact_name text,
  emergency_contact_phone text,
  emergency_contact_relationship text,
  medical_conditions text[] DEFAULT '{}',
  allergies text[] DEFAULT '{}',
  current_medications text[] DEFAULT '{}',
  doctor_name text,
  doctor_phone text,
  emergency_instructions text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_user_id)
);
ALTER TABLE public_health_profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_read_public_health_profiles" ON public_health_profiles;
CREATE POLICY "anon_read_public_health_profiles" ON public_health_profiles FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "insert_own_public_health_profiles" ON public_health_profiles;
CREATE POLICY "insert_own_public_health_profiles" ON public_health_profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = owner_user_id);
DROP POLICY IF EXISTS "update_own_public_health_profiles" ON public_health_profiles;
CREATE POLICY "update_own_public_health_profiles" ON public_health_profiles FOR UPDATE TO authenticated USING (auth.uid() = owner_user_id) WITH CHECK (auth.uid() = owner_user_id);
DROP POLICY IF EXISTS "delete_own_public_health_profiles" ON public_health_profiles;
CREATE POLICY "delete_own_public_health_profiles" ON public_health_profiles FOR DELETE TO authenticated USING (auth.uid() = owner_user_id);
