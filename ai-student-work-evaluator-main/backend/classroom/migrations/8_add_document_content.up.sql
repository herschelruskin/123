-- Add a column to store generated rubric or answer key content
ALTER TABLE assignments ADD COLUMN document_content JSONB;
