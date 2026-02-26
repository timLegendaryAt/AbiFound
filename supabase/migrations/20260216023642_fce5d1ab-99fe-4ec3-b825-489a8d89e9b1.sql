CREATE TABLE public.automagic_render_cache (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cache_key TEXT NOT NULL UNIQUE,
  instruction JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.automagic_render_cache ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone authenticated can read cache"
  ON public.automagic_render_cache FOR SELECT
  TO authenticated USING (true);

CREATE POLICY "Anyone authenticated can insert cache"
  ON public.automagic_render_cache FOR INSERT
  TO authenticated WITH CHECK (true);

CREATE INDEX idx_render_cache_key ON public.automagic_render_cache (cache_key);