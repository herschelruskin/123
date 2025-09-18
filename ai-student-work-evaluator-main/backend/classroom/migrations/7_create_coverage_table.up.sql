CREATE TABLE classroom_coverage (
  id BIGSERIAL PRIMARY KEY,
  classroom_id BIGINT NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
  curriculum_expectation_code TEXT NOT NULL,
  coverage_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(classroom_id, curriculum_expectation_code)
);

CREATE INDEX idx_classroom_coverage_classroom_id ON classroom_coverage(classroom_id);
