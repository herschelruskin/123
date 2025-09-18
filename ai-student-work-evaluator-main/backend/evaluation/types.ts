export interface CreateEvaluationRequest {
  assignmentId: number;
  studentId: number;
  imageUrls?: string[];
  pdfUrl?: string;
}

export interface CreateBatchEvaluationRequest {
  assignmentId: number;
  studentEvaluations: {
    studentId: number;
    imageUrls?: string[];
    pdfUrl?: string;
  }[];
}

export interface EvaluationResult {
  question: string;
  answer: string;
  score: number;
  justification: string;
  totalMarks?: number;
  marksAwarded?: number;
}

export interface Evaluation {
  id: number;
  assignmentId: number;
  studentId: number;
  createdAt: Date;
  aiResponse: string;
  imageUrls: string[];
  results: EvaluationResult[];
}

export interface ListEvaluationsResponse {
  evaluations: {
    id: number;
    assignmentId: number;
    studentId: number;
    studentName: string;
    assignmentName: string;
    classroomName: string;
    createdAt: Date;
    totalMarksEarned?: number;
    totalMarksPossible?: number;
  }[];
}

export interface GetEvaluationResponse {
  evaluation: Evaluation;
  studentName: string;
  assignmentName: string;
  classroomName: string;
  curriculumMap?: any | null;
}

export interface UploadImageResponse {
  url: string;
}

export interface BatchEvaluationResponse {
  evaluations: Evaluation[];
}
