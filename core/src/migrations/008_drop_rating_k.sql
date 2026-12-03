-- The rating is now a performance rating (no Elo K); drop the per-change K.
ALTER TABLE attempt_rating_changes DROP COLUMN k;
