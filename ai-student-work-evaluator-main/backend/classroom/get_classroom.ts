import { api, APIError } from "encore.dev/api";
import { classroomDB } from "./db";
import type { GetClassroomResponse } from "./types";

interface GetClassroomRequest {
  id: number;
}

// Retrieves a specific classroom with its students and assignments.
export const getClassroom = api<GetClassroomRequest, GetClassroomResponse>(
  { expose: true, method: "GET", path: "/classroom/:id" },
  async (req) => {
    const classroom = await classroomDB.queryRow<{
      id: number;
      name: string;
      grade_level: number;
      subject: string;
      created_at: Date;
    }>`
      SELECT id, name, grade_level, subject, created_at
      FROM classrooms
      WHERE id = ${req.id}
    `;

    if (!classroom) {
      throw APIError.notFound("Classroom not found");
    }

    const students = await classroomDB.queryAll<{
      id: number;
      classroom_id: number;
      full_name: string;
      grade_level: number;
      student_number: string | null;
      created_at: Date;
    }>`
      SELECT id, classroom_id, full_name, grade_level, student_number, created_at
      FROM students
      WHERE classroom_id = ${req.id}
      ORDER BY full_name
    `;

    const assignments = await classroomDB.queryAll<{
      id: number;
      classroom_id: number;
      name: string;
      description: string | null;
      document_url: string | null;
      document_type: string | null;
      document_content: any | null;
      created_at: Date;
    }>`
      SELECT id, classroom_id, name, description, document_url, document_type, document_content, created_at
      FROM assignments
      WHERE classroom_id = ${req.id}
      ORDER BY created_at DESC
    `;

    return {
      classroom: {
        id: classroom.id,
        name: classroom.name,
        gradeLevel: classroom.grade_level,
        subject: classroom.subject,
        createdAt: classroom.created_at,
      },
      students: students.map(s => ({
        id: s.id,
        classroomId: s.classroom_id,
        fullName: s.full_name,
        gradeLevel: s.grade_level,
        studentNumber: s.student_number || undefined,
        createdAt: s.created_at,
      })),
      assignments: assignments.map(a => {
        let documentContent = a.document_content;
        if (documentContent && typeof documentContent === 'string') {
          try {
            documentContent = JSON.parse(documentContent);
          } catch (e) {
            console.error(`Failed to parse document_content for assignment ${a.id}:`, e);
            documentContent = null;
          }
        }
        return {
          id: a.id,
          classroomId: a.classroom_id,
          name: a.name,
          description: a.description || undefined,
          documentUrl: a.document_url || undefined,
          documentType: (a.document_type as 'rubric' | 'answer_key') || undefined,
          documentContent: documentContent,
          createdAt: a.created_at,
        };
      }),
    };
  }
);
