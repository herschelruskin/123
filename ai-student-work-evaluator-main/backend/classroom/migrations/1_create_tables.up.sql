CREATE TABLE classrooms (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  grade_level INTEGER NOT NULL CHECK (grade_level >= 1 AND grade_level <= 12),
  subject TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE students (
  id BIGSERIAL PRIMARY KEY,
  classroom_id BIGINT NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  age INTEGER,
  grade_level INTEGER,
  student_number TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE assignments (
  id BIGSERIAL PRIMARY KEY,
  classroom_id BIGINT NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  document_url TEXT,
  document_type TEXT CHECK (document_type IN ('rubric', 'answer_key')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
