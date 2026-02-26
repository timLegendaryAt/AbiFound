ALTER TABLE tier_definitions
  ADD COLUMN price_label text,
  ADD COLUMN pricing_features jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN cta_label text,
  ADD COLUMN is_highlighted boolean NOT NULL DEFAULT false;