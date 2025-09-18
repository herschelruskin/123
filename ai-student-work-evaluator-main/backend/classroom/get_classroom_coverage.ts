import { api, APIError } from "encore.dev/api";
import { classroomDB } from "./db";
import { curriculum } from "~encore/clients";
import type { ClassroomCoverage, GetClassroomCoverageResponse } from "./types";

interface GetClassroomCoverageRequest {
  classroomId: number;
}

// Retrieves curriculum coverage for a specific classroom.
export const getClassroomCoverage = api<GetClassroomCoverageRequest, GetClassroomCoverageResponse>(
  { expose: true, method: "GET", path: "/classroom/:classroomId/coverage" },
  async (req) => {
    const classroom = await classroomDB.queryRow<{ grade_level: number; subject: string }>`
      SELECT grade_level, subject FROM classrooms WHERE id = ${req.classroomId}
    `;
    if (!classroom) {
      throw APIError.notFound("Classroom not found");
    }

    const coverageData = await classroomDB.queryAll<{ curriculum_expectation_code: string; coverage_count: number }>`
      SELECT curriculum_expectation_code, coverage_count
      FROM classroom_coverage
      WHERE classroom_id = ${req.classroomId}
    `;

    const coverageMap = new Map<string, number>();
    for (const row of coverageData) {
      coverageMap.set(row.curriculum_expectation_code, row.coverage_count);
    }

    let expectations: ClassroomCoverage[] = [];
    try {
      const matchingCurriculum = await curriculum.getByGradeAndSubject({
        gradeLevel: classroom.grade_level,
        subject: classroom.subject,
      });

      expectations = matchingCurriculum.expectations.map(exp => ({
        code: exp.code,
        description: exp.description,
        coverageCount: coverageMap.get(exp.code) || 0,
      }));
    } catch (error) {
      console.error(`Could not fetch curriculum for classroom ${req.classroomId}:`, error);
      // Return what we have from the coverage table if curriculum service fails
      expectations = Array.from(coverageMap.entries()).map(([code, count]) => ({
        code,
        description: "Curriculum description not available.",
        coverageCount: count,
      }));
    }

    return { expectations };
  }
);
