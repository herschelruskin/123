import { api, APIError } from "encore.dev/api";
import { curriculumDB } from "./db";
import type { Curriculum, GetCurriculumByGradeSubjectRequest } from "./types";

// Retrieves the latest curriculum for a specific grade and subject.
export const getByGradeAndSubject = api<GetCurriculumByGradeSubjectRequest, Curriculum>(
  { method: "POST", path: "/curriculum/by-grade-subject" }, // internal by default
  async (req) => {
    const curriculum = await curriculumDB.queryRow<any>`
      SELECT id, name, jurisdiction, grade_level, subject, expectations, created_at
      FROM curriculums
      WHERE grade_level = ${req.gradeLevel} AND subject = ${req.subject}
      ORDER BY created_at DESC
      LIMIT 1
    `;

    if (!curriculum) {
      throw APIError.notFound("No curriculum found for the specified grade and subject");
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
      id: curriculum.id,
      name: curriculum.name,
      jurisdiction: curriculum.jurisdiction,
      gradeLevel: curriculum.grade_level,
      subject: curriculum.subject,
      expectations: Array.isArray(expectations) ? expectations : [],
      createdAt: curriculum.created_at,
    };
  }
);
