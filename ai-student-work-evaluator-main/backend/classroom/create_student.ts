import { api, APIError } from "encore.dev/api";
import { classroomDB } from "./db";
import type { CreateStudentRequest, Student } from "./types";

// Creates a new student in a classroom.
export const createStudent = api<CreateStudentRequest, Student>(
  { expose: true, method: "POST", path: "/classroom/student" },
  async (req) => {
    if (!req.fullName || req.fullName.trim() === "") {
      throw APIError.invalidArgument("Student full name is required");
    }

    // Verify classroom exists and get its grade level
    const classroom = await classroomDB.queryRow<{ id: number; grade_level: number }>`
      SELECT id, grade_level FROM classrooms WHERE id = ${req.classroomId}
    `;

    if (!classroom) {
      throw APIError.notFound("Classroom not found");
    }

    const student = await classroomDB.queryRow<{
      id: number;
      classroom_id: number;
      full_name: string;
      grade_level: number;
      student_number: string | null;
      created_at: Date;
    }>`
      INSERT INTO students (classroom_id, full_name, grade_level, student_number)
      VALUES (${req.classroomId}, ${req.fullName.trim()}, ${classroom.grade_level}, ${req.studentNumber || null})
      RETURNING id, classroom_id, full_name, grade_level, student_number, created_at
    `;

    if (!student) {
      throw APIError.internal("Failed to create student");
    }

    return {
      id: student.id,
      classroomId: student.classroom_id,
      fullName: student.full_name,
      gradeLevel: student.grade_level,
      studentNumber: student.student_number || undefined,
      createdAt: student.created_at,
    };
  }
);
