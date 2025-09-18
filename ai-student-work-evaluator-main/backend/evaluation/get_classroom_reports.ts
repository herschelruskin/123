import { api } from "encore.dev/api";
import { evaluationDB } from "./db";
import { classroomDB } from "../classroom/db";

interface GetClassroomReportsRequest {
  classroomId: number;
}

interface AssignmentReport {
  assignmentId: number;
  assignmentName: string;
  studentCount: number;
  averageScore?: number;
  hasAggregation: boolean;
}

interface GetClassroomReportsResponse {
  classroom: {
    id: number;
    name: string;
    gradeLevel: number;
    subject: string;
  };
  assignments: AssignmentReport[];
}

// Retrieves all assignments with reports for a specific classroom.
export const getClassroomReports = api<GetClassroomReportsRequest, GetClassroomReportsResponse>(
  { expose: true, method: "GET", path: "/evaluation/classroom/:classroomId/reports" },
  async (req) => {
    // Get classroom details
    const classroom = await classroomDB.queryRow<{
      id: number;
      name: string;
      grade_level: number;
      subject: string;
    }>`
      SELECT id, name, grade_level, subject
      FROM classrooms
      WHERE id = ${req.classroomId}
    `;

    if (!classroom) {
      return {
        classroom: {
          id: req.classroomId,
          name: "Unknown Classroom",
          gradeLevel: 0,
          subject: "Unknown",
        },
        assignments: [],
      };
    }

    // Get all assignments for this classroom
    const allAssignments = await classroomDB.queryAll<{
      id: number;
      name: string;
      created_at: Date;
    }>`
      SELECT id, name, created_at
      FROM assignments
      WHERE classroom_id = ${req.classroomId}
      ORDER BY created_at DESC
    `;

    if (allAssignments.length === 0) {
      return {
        classroom: {
          id: classroom.id,
          name: classroom.name,
          gradeLevel: classroom.grade_level,
          subject: classroom.subject,
        },
        assignments: [],
      };
    }

    // Get evaluation statistics for assignments that have evaluations
    // First, get the percentage for each evaluation
    const evaluationPercentages = await evaluationDB.queryAll<{
      assignment_id: number;
      student_id: number;
      percentage: number | null;
    }>`
      SELECT 
        e.assignment_id,
        e.student_id,
        CASE 
          WHEN SUM(er.total_marks) > 0 
          THEN (SUM(er.marks_awarded) / SUM(er.total_marks)) * 100
          ELSE NULL
        END as percentage
      FROM evaluations e
      LEFT JOIN evaluation_results er ON e.id = er.evaluation_id
      WHERE e.assignment_id = ANY(${allAssignments.map(a => a.id)})
      GROUP BY e.assignment_id, e.student_id
    `;

    // Get aggregation status for assignments
    const aggregationStatus = await evaluationDB.queryAll<{
      assignment_id: number;
    }>`
      SELECT assignment_id
      FROM assignment_aggregations
      WHERE assignment_id = ANY(${allAssignments.map(a => a.id)})
    `;

    const aggregationMap = new Set(aggregationStatus.map(a => a.assignment_id));

    // Now calculate assignment-level statistics
    const assignmentStats = new Map<number, { studentCount: number; totalPercentage: number; validPercentageCount: number }>();

    evaluationPercentages.forEach(ep => {
      if (!assignmentStats.has(ep.assignment_id)) {
        assignmentStats.set(ep.assignment_id, {
          studentCount: 0,
          totalPercentage: 0,
          validPercentageCount: 0,
        });
      }

      const stats = assignmentStats.get(ep.assignment_id)!;
      stats.studentCount++;

      if (ep.percentage !== null) {
        stats.totalPercentage += ep.percentage;
        stats.validPercentageCount++;
      }
    });

    // Build assignment reports - only include assignments that have evaluations
    const assignments: AssignmentReport[] = [];
    
    for (const assignment of allAssignments) {
      const stats = assignmentStats.get(assignment.id);
      if (stats && stats.studentCount > 0) {
        const averageScore = stats.validPercentageCount > 0 
          ? stats.totalPercentage / stats.validPercentageCount 
          : undefined;

        assignments.push({
          assignmentId: assignment.id,
          assignmentName: assignment.name,
          studentCount: stats.studentCount,
          averageScore,
          hasAggregation: aggregationMap.has(assignment.id),
        });
      }
    }

    return {
      classroom: {
        id: classroom.id,
        name: classroom.name,
        gradeLevel: classroom.grade_level,
        subject: classroom.subject,
      },
      assignments,
    };
  }
);
