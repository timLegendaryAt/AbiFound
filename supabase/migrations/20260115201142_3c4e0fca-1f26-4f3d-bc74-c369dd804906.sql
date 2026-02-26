-- Add storage policy for admins to upload branding logos
CREATE POLICY "Admins can upload branding logos"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'avatars' 
  AND (storage.foldername(name))[1] = 'branding'
  AND has_role(auth.uid(), 'admin'::app_role)
);

-- Allow admins to update branding logos
CREATE POLICY "Admins can update branding logos"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'avatars' 
  AND (storage.foldername(name))[1] = 'branding'
  AND has_role(auth.uid(), 'admin'::app_role)
);

-- Allow admins to delete branding logos
CREATE POLICY "Admins can delete branding logos"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'avatars' 
  AND (storage.foldername(name))[1] = 'branding'
  AND has_role(auth.uid(), 'admin'::app_role)
);

-- Allow public read access to branding logos
CREATE POLICY "Public can view branding logos"
ON storage.objects FOR SELECT
TO public
USING (
  bucket_id = 'avatars' 
  AND (storage.foldername(name))[1] = 'branding'
);