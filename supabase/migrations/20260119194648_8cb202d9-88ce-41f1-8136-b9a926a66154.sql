-- Phase 1: Create Enums
CREATE TYPE public.subscription_tier AS ENUM ('free', 'tier1');
CREATE TYPE public.company_role AS ENUM ('owner', 'admin', 'member');

-- Phase 1: Create Companies Table
CREATE TABLE public.companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  external_id text UNIQUE,
  tier subscription_tier NOT NULL DEFAULT 'free',
  industry text,
  website text,
  logo_light_url text,
  logo_dark_url text,
  source text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;

-- Phase 1: Modify Profiles Table - Add company association
ALTER TABLE public.profiles 
  ADD COLUMN company_id uuid REFERENCES public.companies(id) ON DELETE SET NULL,
  ADD COLUMN company_role company_role DEFAULT 'member';

-- Phase 1: Create Company Settings Table
CREATE TABLE public.company_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  key text NOT NULL,
  value text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(company_id, key)
);

ALTER TABLE public.company_settings ENABLE ROW LEVEL SECURITY;

-- Phase 1: Create Impersonation Log Table
CREATE TABLE public.impersonation_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id uuid NOT NULL,
  target_user_id uuid NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  reason text
);

ALTER TABLE public.impersonation_log ENABLE ROW LEVEL SECURITY;

-- Phase 1: Add company_id to user_external_data for isolation
ALTER TABLE public.user_external_data ADD COLUMN company_id uuid REFERENCES public.companies(id);

-- Phase 1: Add updated_at triggers
CREATE TRIGGER update_companies_updated_at
  BEFORE UPDATE ON public.companies
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_company_settings_updated_at
  BEFORE UPDATE ON public.company_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Phase 2: Security Functions

-- Get User's Company ID
CREATE OR REPLACE FUNCTION public.get_user_company_id(_user_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT company_id FROM public.profiles WHERE user_id = _user_id
$$;

-- Check if user belongs to same company
CREATE OR REPLACE FUNCTION public.is_same_company(_user_id uuid, _company_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE user_id = _user_id AND company_id = _company_id
  )
$$;

-- Check Company Role
CREATE OR REPLACE FUNCTION public.has_company_role(_user_id uuid, _role company_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE user_id = _user_id AND company_role = _role
  )
$$;

-- Get Company Tier
CREATE OR REPLACE FUNCTION public.get_company_tier(_user_id uuid)
RETURNS subscription_tier
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT c.tier FROM public.companies c
  JOIN public.profiles p ON p.company_id = c.id
  WHERE p.user_id = _user_id
$$;

-- Phase 3: RLS Policies

-- Companies Table Policies
CREATE POLICY "Users can view own company" ON public.companies
  FOR SELECT USING (
    is_same_company(auth.uid(), id) OR has_role(auth.uid(), 'admin'::app_role)
  );

CREATE POLICY "Company owners can update company" ON public.companies
  FOR UPDATE USING (
    (is_same_company(auth.uid(), id) AND has_company_role(auth.uid(), 'owner'::company_role)) 
    OR has_role(auth.uid(), 'admin'::app_role)
  );

CREATE POLICY "Super admins can create companies" ON public.companies
  FOR INSERT WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Super admins can delete companies" ON public.companies
  FOR DELETE USING (has_role(auth.uid(), 'admin'::app_role));

-- Company Settings Policies
CREATE POLICY "Users can view company settings" ON public.company_settings
  FOR SELECT USING (
    is_same_company(auth.uid(), company_id) OR has_role(auth.uid(), 'admin'::app_role)
  );

CREATE POLICY "Company owners can insert settings" ON public.company_settings
  FOR INSERT WITH CHECK (
    (is_same_company(auth.uid(), company_id) AND has_company_role(auth.uid(), 'owner'::company_role))
    OR has_role(auth.uid(), 'admin'::app_role)
  );

CREATE POLICY "Company owners can update settings" ON public.company_settings
  FOR UPDATE USING (
    (is_same_company(auth.uid(), company_id) AND has_company_role(auth.uid(), 'owner'::company_role))
    OR has_role(auth.uid(), 'admin'::app_role)
  );

CREATE POLICY "Company owners can delete settings" ON public.company_settings
  FOR DELETE USING (
    (is_same_company(auth.uid(), company_id) AND has_company_role(auth.uid(), 'owner'::company_role))
    OR has_role(auth.uid(), 'admin'::app_role)
  );

-- Impersonation Log Policies (only super admins)
CREATE POLICY "Admins can view impersonation logs" ON public.impersonation_log
  FOR SELECT USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can insert impersonation logs" ON public.impersonation_log
  FOR INSERT WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update impersonation logs" ON public.impersonation_log
  FOR UPDATE USING (has_role(auth.uid(), 'admin'::app_role));

-- Update user_external_data policy to include company isolation
DROP POLICY IF EXISTS "Admins can view all user external data" ON public.user_external_data;
CREATE POLICY "Users and admins can view external data" ON public.user_external_data
  FOR SELECT USING (
    user_id = auth.uid() 
    OR is_same_company(auth.uid(), company_id)
    OR has_role(auth.uid(), 'admin'::app_role)
  );