-- Retries: a rejected answer can be corrected while the clock runs; the clock stops while the AI checks.
ALTER TABLE plays ADD COLUMN tries INTEGER DEFAULT 0;
ALTER TABLE plays ADD COLUMN paused_ms INTEGER DEFAULT 0;
