
ALTER TABLE public.workload_areas
  ADD COLUMN is_private BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN created_by UUID REFERENCES auth.users(id);

-- Drop existing RLS policies
DROP POLICY IF EXISTS "Company members can view areas" ON public.workload_areas;
DROP POLICY IF EXISTS "Company members can create areas" ON public.workload_areas;
DROP POLICY IF EXISTS "Company members can update areas" ON public.workload_areas;
DROP POLICY IF EXISTS "Company members can delete areas" ON public.workload_areas;

-- New RLS: company members see shared areas; only creator sees private areas
CREATE POLICY "Users can view shared or own private areas"
  ON public.workload_areas FOR SELECT
  USING (
    is_same_company(auth.uid(), company_id)
    AND (is_private = false OR created_by = auth.uid())
  );

CREATE POLICY "Company members can create areas"
  ON public.workload_areas FOR INSERT
  WITH CHECK (is_same_company(auth.uid(), company_id));

CREATE POLICY "Company members can update areas"
  ON public.workload_areas FOR UPDATE
  USING (
    is_same_company(auth.uid(), company_id)
    AND (is_private = false OR created_by = auth.uid())
  );

CREATE POLICY "Company members can delete areas"
  ON public.workload_areas FOR DELETE
  USING (
    is_same_company(auth.uid(), company_id)
    AND (is_private = false OR created_by = auth.uid())
  );
