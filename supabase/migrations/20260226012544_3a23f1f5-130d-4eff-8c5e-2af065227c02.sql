
ALTER TABLE public.company_documents 
  ADD COLUMN extracted_text TEXT NULL,
  ADD COLUMN extraction_status TEXT NOT NULL DEFAULT 'pending';
