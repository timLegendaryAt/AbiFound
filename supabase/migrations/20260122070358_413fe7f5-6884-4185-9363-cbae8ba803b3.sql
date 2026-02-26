-- Create relationship type enum
CREATE TYPE relationship_type AS ENUM ('investor', 'firm', 'founder', 'vendor', 'other');

-- Create user_relationships table
CREATE TABLE public.user_relationships (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  name TEXT NOT NULL,
  type relationship_type NOT NULL DEFAULT 'other',
  email TEXT,
  phone TEXT,
  company TEXT,
  notes TEXT,
  website TEXT,
  avatar_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.user_relationships ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view own relationships"
ON public.user_relationships
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can create own relationships"
ON public.user_relationships
FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own relationships"
ON public.user_relationships
FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own relationships"
ON public.user_relationships
FOR DELETE
USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all relationships"
ON public.user_relationships
FOR SELECT
USING (has_role(auth.uid(), 'admin'));

-- Create trigger for updated_at
CREATE TRIGGER update_user_relationships_updated_at
BEFORE UPDATE ON public.user_relationships
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();