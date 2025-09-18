import { api } from "encore.dev/api";
import { curriculumDB } from "./db";
import type { ListCurriculumsResponse } from "./types";

// Retrieves all curriculums, ordered by creation date (latest first).
export const listCurriculums = api<void, ListCurriculumsResponse>(
  { expose: true, method: "GET", path: "/curriculum" },
  async () => {
    const curriculums = await curriculumDB.queryAll<{
      id: number;
      name: string;
      jurisdiction: string;
      grade_level: number;
      subject: string;
      expectations: any;
      created_at: Date;
    }>`
      SELECT id, name, jurisdiction, grade_level, subject, expectations, created_at
      FROM curriculums
      ORDER BY created_at DESC
    `;

    return {
      curriculums: curriculums.map(c => {
        let expectations = c.expectations;
        if (typeof expectations === 'string') {
          try {
            expectations = JSON.parse(expectations);
          } catch (e) {
            console.error(`Failed to parse expectations for curriculum ${c.id}:`, e);
            expectations = [];
          }
        }
        return {
          id: c.id,
          name: c.name,
          jurisdiction: c.jurisdiction,
          gradeLevel: c.grade_level,
          subject: c.subject,
          expectations: Array.isArray(expectations) ? expectations : [],
          createdAt: c.created_at,
        };
      }),
    };
  }
);
