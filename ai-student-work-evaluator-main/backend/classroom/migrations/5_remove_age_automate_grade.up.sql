-- Remove the age column from students table
ALTER TABLE students DROP COLUMN age;

-- Update all existing students to have the grade level of their classroom
UPDATE students 
SET grade_level = (
  SELECT grade_level 
  FROM classrooms 
  WHERE classrooms.id = students.classroom_id
);

-- Make grade_level NOT NULL since it will always be inherited from classroom
ALTER TABLE students ALTER COLUMN grade_level SET NOT NULL;
