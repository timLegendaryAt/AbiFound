-- Allow public (unauthenticated) users to read company logos for form previews
CREATE POLICY "Anyone can view company logos"
ON public.companies
FOR SELECT
USING (true);