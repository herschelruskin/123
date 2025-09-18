import { api, APIError } from "encore.dev/api";
import { evaluationDB } from "./db";
import { classroomDB } from "../classroom/db";

interface GetAssignmentReportsRequest {
  assignmentId: number;
}

interface StudentReport {
  evaluationId: number;
  studentId: number;
  studentName: string;
  totalMarksEarned?: number;
  totalMarksPossible?: number;
  percentage?: number;
  createdAt: Date;
}

interface GetAssignmentReportsResponse {
  assignment: {
    id: number;
    name: string;
    classroomId: number;
    classroomName: string;
  };
  students: StudentReport[];
  hasAggregation: boolean;
}

// Retrieves all student reports for a specific assignment.
export const getAssignmentReports = api<GetAssignmentReportsRequest, GetAssignmentReportsResponse>(
  { expose: true, method: "GET", path: "/evaluation/assignment/:assignmentId/reports" },
  async (req) => {
    console.log("Getting assignment reports for assignment ID:", req.assignmentId);
    
    // Get assignment details from classroom database first
    const assignment = await classroomDB.queryRow<{
      id: number;
      name: string;
      classroom_id: number;
    }>`
      SELECT id, name, classroom_id
      FROM assignments
      WHERE id = ${req.assignmentId}
    `;

    if (!assignment) {
      throw APIError.notFound("Assignment not found");
    }

    // Get classroom name
    const classroom = await classroomDB.queryRow<{
      name: string;
    }>`
      SELECT name
      FROM classrooms
      WHERE id = ${assignment.classroom_id}
    `;

    // Check if aggregation data exists for this assignment
    const aggregationExists = await evaluationDB.queryRow<{
      assignment_id: number;
    }>`
      SELECT assignment_id
      FROM assignment_aggregations
      WHERE assignment_id = ${req.assignmentId}
    `;

    // Get all evaluations for this assignment
    const allEvaluations = await evaluationDB.queryAll<{
      evaluation_id: number;
      student_id: number;
      created_at: Date;
    }>`
      SELECT 
        e.id as evaluation_id,
        e.student_id,
        e.created_at
      FROM evaluations e
      WHERE e.assignment_id = ${req.assignmentId}
      ORDER BY e.created_at DESC
    `;

    console.log("Found", allEvaluations.length, "total evaluations");

    // Get the evaluation results for all evaluations to calculate totals
    const evaluationIds = allEvaluations.map(e => e.evaluation_id);
    let evaluationResults: {
      evaluation_id: number;
      marks_awarded: number | null;
      total_marks: number | null;
    }[] = [];

    if (evaluationIds.length > 0) {
      evaluationResults = await evaluationDB.queryAll<{
        evaluation_id: number;
        marks_awarded: number | null;
        total_marks: number | null;
      }>`
        SELECT 
          evaluation_id,
          marks_awarded,
          total_marks
        FROM evaluation_results
        WHERE evaluation_id = ANY(${evaluationIds})
      `;
    }

    // Group results by evaluation_id and calculate totals
    const evaluationTotals = new Map<number, { totalEarned: number; totalPossible: number }>();
    
    evaluationResults.forEach(result => {
      if (!evaluationTotals.has(result.evaluation_id)) {
        evaluationTotals.set(result.evaluation_id, { totalEarned: 0, totalPossible: 0 });
      }
      
      const totals = evaluationTotals.get(result.evaluation_id)!;
      totals.totalEarned += result.marks_awarded || 0;
      totals.totalPossible += result.total_marks || 0;
    });

    // Get student names from classroom database
    const studentIds = [...new Set(allEvaluations.map(e => e.student_id))];
    let students: { id: number; full_name: string; }[] = [];
    
    if (studentIds.length > 0) {
      students = await classroomDB.queryAll<{
        id: number;
        full_name: string;
      }>`
        SELECT id, full_name
        FROM students
        WHERE id = ANY(${studentIds})
      `;
    }

    // Create a map of student_id to student_name
    const studentNameMap = new Map<number, string>();
    students.forEach(student => {
      studentNameMap.set(student.id, student.full_name);
    });

    // Build the response with all evaluations
    const studentReports: StudentReport[] = allEvaluations.map(evaluation => {
      const totals = evaluationTotals.get(evaluation.evaluation_id);
      let percentage: number | undefined;
      
      if (totals && totals.totalPossible > 0) {
        percentage = Math.round((totals.totalEarned / totals.totalPossible) * 100);
      }

      return {
        evaluationId: evaluation.evaluation_id,
        studentId: evaluation.student_id,
        studentName: studentNameMap.get(evaluation.student_id) || "Unknown Student",
        totalMarksEarned: totals?.totalEarned,
        totalMarksPossible: totals?.totalPossible,
        percentage,
        createdAt: evaluation.created_at,
      };
    });

    console.log("Returning", studentReports.length, "student reports");

    return {
      assignment: {
        id: assignment.id,
        name: assignment.name,
        classroomId: assignment.classroom_id,
        classroomName: classroom?.name || "Unknown Classroom",
      },
      students: studentReports,
      hasAggregation: !!aggregationExists,
    };
  }
);
