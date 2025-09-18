-- Add curriculum analysis fields to assignments table
ALTER TABLE assignments 
ADD COLUMN is_curriculum_analyzed BOOLEAN NOT NULL DEFAULT FALSE,
ADD COLUMN curriculum_map JSONB;

-- Add index for curriculum analysis queries
CREATE INDEX idx_assignments_curriculum_analyzed ON assignments(is_curriculum_analyzed);
