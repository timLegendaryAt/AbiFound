-- 1. Add company_id column to workload_areas
ALTER TABLE public.workload_areas 
ADD COLUMN company_id uuid REFERENCES public.companies(id);

-- 2. Migrate existing data (set company_id from user's profile)
UPDATE public.workload_areas a
SET company_id = (
  SELECT p.company_id FROM public.profiles p 
  WHERE p.user_id = a.user_id
);

-- 3. Delete orphaned rows (users without a company)
DELETE FROM public.workload_areas WHERE company_id IS NULL;

-- 4. Drop old RLS policies BEFORE dropping user_id column
DROP POLICY IF EXISTS "Users can create own areas" ON public.workload_areas;
DROP POLICY IF EXISTS "Users can delete own areas" ON public.workload_areas;
DROP POLICY IF EXISTS "Users can update own areas" ON public.workload_areas;
DROP POLICY IF EXISTS "Users can view own areas" ON public.workload_areas;

-- 5. Drop user_id column (now safe to drop after policies removed)
ALTER TABLE public.workload_areas 
DROP COLUMN user_id;

-- 6. Make company_id NOT NULL after migration
ALTER TABLE public.workload_areas 
ALTER COLUMN company_id SET NOT NULL;

-- 7. Create new company-based RLS policies for workload_areas
CREATE POLICY "Company members can view areas"
  ON public.workload_areas FOR SELECT
  USING (is_same_company(auth.uid(), company_id));

CREATE POLICY "Company members can create areas"
  ON public.workload_areas FOR INSERT
  WITH CHECK (is_same_company(auth.uid(), company_id));

CREATE POLICY "Company members can update areas"
  ON public.workload_areas FOR UPDATE
  USING (is_same_company(auth.uid(), company_id));

CREATE POLICY "Company members can delete areas"
  ON public.workload_areas FOR DELETE
  USING (is_same_company(auth.uid(), company_id));

-- 8. Update helper function is_area_owner to check company membership
CREATE OR REPLACE FUNCTION public.is_area_owner(_user_id uuid, _area_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.workload_areas a
    JOIN public.profiles p ON p.company_id = a.company_id
    WHERE a.id = _area_id AND p.user_id = _user_id
  )
$$;