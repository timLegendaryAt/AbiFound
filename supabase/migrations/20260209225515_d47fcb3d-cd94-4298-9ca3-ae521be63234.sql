
ALTER TABLE automagic_committed_designs
  ADD COLUMN preset text NOT NULL DEFAULT '1';

ALTER TABLE automagic_committed_designs
  DROP CONSTRAINT automagic_committed_designs_field_key_domain_key;

ALTER TABLE automagic_committed_designs
  ADD CONSTRAINT automagic_committed_designs_field_key_domain_preset_key
  UNIQUE (field_key, domain, preset);
