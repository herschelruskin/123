CREATE TABLE assignment_aggregations (
  id BIGSERIAL PRIMARY KEY,
  assignment_id BIGINT NOT NULL UNIQUE,
  aggregation_data JSONB NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add index for faster lookups
CREATE INDEX idx_assignment_aggregations_assignment_id ON assignment_aggregations(assignment_id);
