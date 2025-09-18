CREATE TABLE curriculums (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  jurisdiction TEXT NOT NULL,
  grade_level INTEGER NOT NULL CHECK (grade_level >= 1 AND grade_level <= 12),
  subject TEXT NOT NULL,
  expectations JSONB NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_curriculums_grade_subject ON curriculums(grade_level, subject);
CREATE INDEX idx_curriculums_jurisdiction ON curriculums(jurisdiction);
