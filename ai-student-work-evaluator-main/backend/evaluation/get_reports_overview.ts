import { api } from "encore.dev/api";
import { evaluationDB } from "./db";
import { classroomDB } from "../classroom/db";

interface ClassroomOverview {
  classroomId: number;
  classroomName: string;
  gradeLevel: number;
  subject: string;
  assignmentCount: number;
  totalEvaluations: number;
}

interface GetReportsOverviewResponse {
  classrooms: ClassroomOverview[];
}

// Retrieves an overview of all classrooms with evaluation reports.
export const getReportsOverview = api<void, GetReportsOverviewResponse>(
  { expose: true, method: "GET", path: "/evaluation/reports/overview" },
  async () => {
    // First get all classrooms from the classroom database
    const allClassrooms = await classroomDB.queryAll<{
      id: number;
      name: string;
      grade_level: number;
      subject: string;
    }>`
      SELECT id, name, grade_level, subject
      FROM classrooms
      ORDER BY name
    `;

    // Get evaluation statistics for classrooms that have evaluations
    const evaluationStats = await evaluationDB.queryAll<{
      assignment_id: number;
      evaluation_count: number;
    }>`
      SELECT 
        assignment_id,
        COUNT(*) as evaluation_count
      FROM evaluations
      WHERE assignment_id IS NOT NULL
      GROUP BY assignment_id
    `;

    // Create a map of assignment_id to evaluation count
    const evaluationStatsMap = new Map<number, number>();
    evaluationStats.forEach(stat => {
      evaluationStatsMap.set(stat.assignment_id, stat.evaluation_count);
    });

    // For each classroom, get assignment count and total evaluations
    const classroomOverviews: ClassroomOverview[] = [];
    
    for (const classroom of allClassrooms) {
      // Get assignments for this classroom
      const assignments = await classroomDB.queryAll<{
        id: number;
      }>`
        SELECT id
        FROM assignments
        WHERE classroom_id = ${classroom.id}
      `;

      // Calculate total evaluations for this classroom
      let totalEvaluations = 0;
      let assignmentsWithEvaluations = 0;

      for (const assignment of assignments) {
        const evalCount = evaluationStatsMap.get(assignment.id) || 0;
        totalEvaluations += evalCount;
        if (evalCount > 0) {
          assignmentsWithEvaluations++;
        }
      }

      classroomOverviews.push({
        classroomId: classroom.id,
        classroomName: classroom.name,
        gradeLevel: classroom.grade_level,
        subject: classroom.subject,
        assignmentCount: assignmentsWithEvaluations,
        totalEvaluations,
      });
    }

    return {
      classrooms: classroomOverviews,
    };
  }
);
