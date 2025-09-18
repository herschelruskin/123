import { api } from "encore.dev/api";
import { evaluationDB } from "./db";
import { classroomDB } from "../classroom/db";
import type { ListEvaluationsResponse } from "./types";

// Retrieves all evaluations, ordered by creation date (latest first).
export const listEvaluations = api<void, ListEvaluationsResponse>(
  { expose: true, method: "GET", path: "/evaluation" },
  async () => {
    const evaluations = await evaluationDB.queryAll<{
      id: number;
      assignment_id: number | null;
      student_id: number | null;
      created_at: Date;
      total_marks_earned: number | null;
      total_marks_possible: number | null;
    }>`
      SELECT 
        e.id, 
        e.assignment_id,
        e.student_id,
        e.created_at,
        SUM(er.marks_awarded) as total_marks_earned,
        SUM(er.total_marks) as total_marks_possible
      FROM evaluations e
      LEFT JOIN evaluation_results er ON e.id = er.evaluation_id
      GROUP BY e.id, e.assignment_id, e.student_id, e.created_at
      ORDER BY e.created_at DESC
    `;

    // Get additional data from classroom service for evaluations that have assignment/student IDs
    const evaluationsWithDetails = await Promise.all(
      evaluations.map(async (e) => {
        let studentName = "Unknown Student";
        let assignmentName = "Legacy Evaluation";
        let classroomName = "No Classroom";

        if (e.assignment_id && e.student_id) {
          try {
            // Get student info
            const student = await classroomDB.queryRow<{
              full_name: string;
              classroom_id: number;
            }>`
              SELECT full_name, classroom_id
              FROM students
              WHERE id = ${e.student_id}
            `;

            if (student) {
              studentName = student.full_name;

              // Get assignment info
              const assignment = await classroomDB.queryRow<{
                name: string;
                classroom_id: number;
              }>`
                SELECT name, classroom_id
                FROM assignments
                WHERE id = ${e.assignment_id}
              `;

              if (assignment) {
                assignmentName = assignment.name;

                // Get classroom info
                const classroom = await classroomDB.queryRow<{
                  name: string;
                }>`
                  SELECT name
                  FROM classrooms
                  WHERE id = ${assignment.classroom_id}
                `;

                if (classroom) {
                  classroomName = classroom.name;
                }
              }
            }
          } catch (error) {
            console.error("Error fetching evaluation details:", error);
            // Continue with default values
          }
        }

        return {
          id: e.id,
          assignmentId: e.assignment_id || 0,
          studentId: e.student_id || 0,
          studentName,
          assignmentName,
          classroomName,
          createdAt: e.created_at,
          totalMarksEarned: e.total_marks_earned,
          totalMarksPossible: e.total_marks_possible,
        };
      })
    );

    return {
      evaluations: evaluationsWithDetails,
    };
  }
);
