export interface CurriculumExpectation {
  code: string;
  description: string;
}

export interface CreateCurriculumRequest {
  name: string;
  jurisdiction: string;
  gradeLevel: number;
  subject: string;
  document: string; // base64 encoded PDF
  filename: string;
}

export interface Curriculum {
  id: number;
  name: string;
  jurisdiction: string;
  gradeLevel: number;
  subject: string;
  expectations: CurriculumExpectation[];
  createdAt: Date;
}

export interface ListCurriculumsResponse {
  curriculums: Curriculum[];
}

export interface GetCurriculumResponse {
  curriculum: Curriculum;
}

export interface GetCurriculumByGradeSubjectRequest {
  gradeLevel: number;
  subject: string;
}
