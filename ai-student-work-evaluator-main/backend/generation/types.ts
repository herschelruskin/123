export interface CreateGenerationRequest {
  gradeLevel: number;
  subject: string;
  document: string; // base64 encoded document
  filename: string;
}

export interface AnswerKeyQuestion {
  question_number: string;
  question_text: string;
  generated_answer: string;
}

export interface AnswerKey {
  generation_type: "ANSWER_KEY";
  questions: AnswerKeyQuestion[];
}

export interface RubricScoringLevel {
  level_name: string;
  level_description: string;
}

export interface RubricCriterion {
  criterion_name: string;
  scoring_levels: RubricScoringLevel[];
}

export interface Rubric {
  generation_type: "RUBRIC";
  criteria: RubricCriterion[];
}

export interface CreateAnswerKeyResponse {
  success: boolean;
  answerKey: AnswerKey;
  sourceDocumentUrl: string;
}

export interface CreateRubricResponse {
  success: boolean;
  rubric: Rubric;
  sourceDocumentUrl: string;
}
