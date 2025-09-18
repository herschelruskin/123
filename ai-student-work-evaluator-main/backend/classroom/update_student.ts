import { api, APIError } from "encore.dev/api";
import { classroomDB } from "./db";
import type { Student } from "./types";

interface UpdateStudentRequest {
  id: number;
  fullName?: string;
  studentNumber?: string;
}

// Updates an existing student's information.
export const updateStudent = api<UpdateStudentRequest, Student>(
  { expose: true, method: "PUT", path: "/classroom/student/:id" },
  async (req) => {
    // Verify student exists
    const existingStudent = await classroomDB.queryRow<{
      id: number;
      classroom_id: number;
      full_name: string;
      grade_level: number;
      student_number: string | null;
      created_at: Date;
    }>`
      SELECT id, classroom_id, full_name, grade_level, student_number, created_at
      FROM students
      WHERE id = ${req.id}
    `;

    if (!existingStudent) {
      throw APIError.notFound("Student not found");
    }

    // Validate full name if provided
    if (req.fullName !== undefined && (!req.fullName || req.fullName.trim() === "")) {
      throw APIError.invalidArgument("Student full name cannot be empty");
    }

    // Build update query dynamically
    const updates: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (req.fullName !== undefined) {
      updates.push(`full_name = $${paramIndex++}`);
      values.push(req.fullName.trim());
    }

    if (req.studentNumber !== undefined) {
      updates.push(`student_number = $${paramIndex++}`);
      values.push(req.studentNumber || null);
    }

    if (updates.length === 0) {
      // No updates provided, return existing student
      return {
        id: existingStudent.id,
        classroomId: existingStudent.classroom_id,
        fullName: existingStudent.full_name,
        gradeLevel: existingStudent.grade_level,
        studentNumber: existingStudent.student_number || undefined,
        createdAt: existingStudent.created_at,
      };
    }

    const query = `
      UPDATE students 
      SET ${updates.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING id, classroom_id, full_name, grade_level, student_number, created_at
    `;
    values.push(req.id);

    const updatedStudent = await classroomDB.rawQueryRow<{
      id: number;
      classroom_id: number;
      full_name: string;
      grade_level: number;
      student_number: string | null;
      created_at: Date;
    }>(query, ...values);

    if (!updatedStudent) {
      throw APIError.internal("Failed to update student");
    }

    return {
      id: updatedStudent.id,
      classroomId: updatedStudent.classroom_id,
      fullName: updatedStudent.full_name,
      gradeLevel: updatedStudent.grade_level,
      studentNumber: updatedStudent.student_number || undefined,
      createdAt: updatedStudent.created_at,
    };
  }
);
