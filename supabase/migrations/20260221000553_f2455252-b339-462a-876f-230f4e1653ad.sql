
-- Add image_url column to updates table
ALTER TABLE public.updates ADD COLUMN image_url text;

-- Create update-images storage bucket
INSERT INTO storage.buckets (id, name, public) VALUES ('update-images', 'update-images', true);

-- Public read access
CREATE POLICY "Public read access for update images"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'update-images');

-- Authenticated users can upload
CREATE POLICY "Authenticated users can upload update images"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'update-images' AND auth.role() = 'authenticated');

-- Users can delete own uploads
CREATE POLICY "Users can delete own update images"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'update-images' AND auth.uid()::text = (storage.foldername(name))[1]);
