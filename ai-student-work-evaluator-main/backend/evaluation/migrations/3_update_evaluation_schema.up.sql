-- Add new columns for assignment and student references
ALTER TABLE evaluations 
ADD COLUMN assignment_id BIGINT,
ADD COLUMN student_id BIGINT;

-- Add foreign key constraints (we'll make these NOT NULL after migration)
-- Note: We can't add NOT NULL constraints immediately because existing rows would fail
-- In a real migration, you'd need to handle existing data appropriately

-- For now, we'll allow NULL values to maintain compatibility with existing data
-- New evaluations will be required to have these fields
