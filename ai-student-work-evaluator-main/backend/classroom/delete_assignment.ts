import { api, APIError } from "encore.dev/api";
import { classroomDB } from "./db";

interface DeleteAssignmentRequest {
  id: number;
}

// Deletes an assignment from a classroom.
export const deleteAssignment = api<DeleteAssignmentRequest, void>(
  { expose: true, method: "DELETE", path: "/classroom/assignment/:id" },
  async (req) => {
    const assignment = await classroomDB.queryRow<{ id: number }>`
      SELECT id FROM assignments WHERE id = ${req.id}
    `;

    if (!assignment) {
      throw APIError.notFound("Assignment not found");
    }

    await classroomDB.exec`
      DELETE FROM assignments WHERE id = ${req.id}
    `;
  }
);
