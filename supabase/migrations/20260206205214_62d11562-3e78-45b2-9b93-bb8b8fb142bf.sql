ALTER TABLE canvas_datapoint_settings
  DROP CONSTRAINT canvas_datapoint_settings_domain_key;

ALTER TABLE canvas_datapoint_settings
  ADD CONSTRAINT canvas_datapoint_settings_domain_field_key_key
  UNIQUE (domain, field_key);