import { api, APIError } from "encore.dev/api";
import { curriculumDB } from "./db";
import type { GetCurriculumResponse } from "./types";

interface GetCurriculumRequest {
  id: number;
}

// Retrieves a specific curriculum by ID.
export const getCurriculum = api<GetCurriculumRequest, GetCurriculumResponse>(
  { expose: true, method: "GET", path: "/curriculum/:id" },
  async (req) => {
    const curriculum = await curriculumDB.queryRow<{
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
      WHERE id = ${req.id}
    `;

    if (!curriculum) {
      throw APIError.notFound("Curriculum not found");
    }

    let expectations = curriculum.expectations;
    if (typeof expectations === 'string') {
      try {
        expectations = JSON.parse(expectations);
      } catch (e) {
        console.error(`Failed to parse expectations for curriculum ${curriculum.id}:`, e);
        expectations = [];
      }
    }

    return {
      curriculum: {
        id: curriculum.id,
        name: curriculum.name,
        jurisdiction: curriculum.jurisdiction,
        gradeLevel: curriculum.grade_level,
        subject: curriculum.subject,
        expectations: Array.isArray(expectations) ? expectations : [],
        createdAt: curriculum.created_at,
      },
    };
  }
);
