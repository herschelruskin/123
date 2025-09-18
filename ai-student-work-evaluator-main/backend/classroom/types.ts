export interface CreateClassroomRequest {
  name: string;
  gradeLevel: number;
  subject: string;
}

export interface Classroom {
  id: number;
  name: string;
  gradeLevel: number;
  subject: string;
  createdAt: Date;
}

export interface CreateStudentRequest {
  classroomId: number;
  fullName: string;
  studentNumber?: string;
}

export interface Student {
  id: number;
  classroomId: number;
  fullName: string;
  gradeLevel: number;
  studentNumber?: string;
  createdAt: Date;
}

export interface CreateAssignmentRequest {
  classroomId: number;
  name: string;
  description?: string;
  documentUrl: string;
  documentType: 'rubric' | 'answer_key';
  documentContent?: any;
}

export interface Assignment {
  id: number;
  classroomId: number;
  name: string;
  description?: string;
  documentUrl?: string;
  documentType?: 'rubric' | 'answer_key';
  documentContent?: any;
  createdAt: Date;
}

export interface ListClassroomsResponse {
  classrooms: Classroom[];
}

export interface GetClassroomResponse {
  classroom: Classroom;
  students: Student[];
  assignments: Assignment[];
}

export interface UploadDocumentResponse {
  url: string;
}

export interface ImportCsvResponse {
  studentsCreated: number;
  duplicatesSkipped: number;

  errors: string[];
  totalRowsProcessed: number;
}

export interface ClassroomCoverage {
  code: string;
  description: string;
  coverageCount: number;
}

export interface GetClassroomCoverageResponse {
  expectations: ClassroomCoverage[];
}

export interface GetAssignmentDetailsResponse extends Assignment {
  isCurriculumAnalyzed: boolean;
  curriculumMap: any | null;
}
