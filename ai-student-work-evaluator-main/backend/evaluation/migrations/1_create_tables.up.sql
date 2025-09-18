CREATE TABLE evaluations (
  id BIGSERIAL PRIMARY KEY,
  grade_level INTEGER NOT NULL,
  subject TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  ai_response TEXT NOT NULL,
  image_urls TEXT[] NOT NULL
);

CREATE TABLE evaluation_results (
  id BIGSERIAL PRIMARY KEY,
  evaluation_id BIGINT NOT NULL REFERENCES evaluations(id) ON DELETE CASCADE,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  score INTEGER NOT NULL CHECK (score >= 0 AND score <= 10),
  justification TEXT NOT NULL
);
