import { api, APIError } from "encore.dev/api";
import { classroomDB } from "./db";

interface DeleteClassroomRequest {
  id: number;
}

// Deletes a classroom and all its associated students and assignments.
export const deleteClassroom = api<DeleteClassroomRequest, void>(
  { expose: true, method: "DELETE", path: "/classroom/:id" },
  async (req) => {
    const classroom = await classroomDB.queryRow<{ id: number }>`
      SELECT id FROM classrooms WHERE id = ${req.id}
    `;

    if (!classroom) {
      throw APIError.notFound("Classroom not found");
    }

    // Delete classroom (CASCADE will handle students and assignments)
    await classroomDB.exec`
      DELETE FROM classrooms WHERE id = ${req.id}
    `;
  }
);
