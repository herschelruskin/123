import { api, APIError } from "encore.dev/api";
import { classroomDB } from "./db";

interface DeleteStudentRequest {
  id: number;
}

// Deletes a student from a classroom.
export const deleteStudent = api<DeleteStudentRequest, void>(
  { expose: true, method: "DELETE", path: "/classroom/student/:id" },
  async (req) => {
    const student = await classroomDB.queryRow<{ id: number }>`
      SELECT id FROM students WHERE id = ${req.id}
    `;

    if (!student) {
      throw APIError.notFound("Student not found");
    }

    await classroomDB.exec`
      DELETE FROM students WHERE id = ${req.id}
    `;
  }
);
