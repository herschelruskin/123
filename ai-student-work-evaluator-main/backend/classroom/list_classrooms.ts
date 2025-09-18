import { api } from "encore.dev/api";
import { classroomDB } from "./db";
import type { ListClassroomsResponse } from "./types";

// Retrieves all classrooms, ordered by creation date (latest first).
export const listClassrooms = api<void, ListClassroomsResponse>(
  { expose: true, method: "GET", path: "/classroom" },
  async () => {
    const classrooms = await classroomDB.queryAll<{
      id: number;
      name: string;
      grade_level: number;
      subject: string;
      created_at: Date;
    }>`
      SELECT id, name, grade_level, subject, created_at
      FROM classrooms
      ORDER BY created_at DESC
    `;

    return {
      classrooms: classrooms.map(c => ({
        id: c.id,
        name: c.name,
        gradeLevel: c.grade_level,
        subject: c.subject,
        createdAt: c.created_at,
      })),
    };
  }
);
