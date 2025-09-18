import { api, APIError } from "encore.dev/api";
import { evaluationDB } from "./db";
import { classroomDB } from "../classroom/db";
import { classroom } from "~encore/clients";
import type { GetEvaluationResponse, EvaluationResult } from "./types";

interface GetEvaluationRequest {
  id: number;
}

// Retrieves a specific evaluation with all its details.
export const getEvaluation = api<GetEvaluationRequest, GetEvaluationResponse>(
  { expose: true, method: "GET", path: "/evaluation/:id" },
  async (req) => {
    const evaluation = await evaluationDB.queryRow<{
      id: number;
      assignment_id: number | null;
      student_id: number | null;
      created_at: Date;
      ai_response: string;
      image_urls: string[];
    }>`
      SELECT 
        e.id, 
        e.assignment_id,
        e.student_id,
        e.created_at, 
        e.ai_response, 
        e.image_urls
      FROM evaluations e
      WHERE e.id = ${req.id}
    `;

    if (!evaluation) {
      throw APIError.notFound("Evaluation not found");
    }

    const results = await evaluationDB.queryAll<{
      question: string;
      answer: string;
      score: number;
      justification: string;
      total_marks: number | null;
      marks_awarded: number | null;
    }>`
      SELECT question, answer, score, justification, total_marks, marks_awarded
      FROM evaluation_results
      WHERE evaluation_id = ${req.id}
      ORDER BY id
    `;

    // Get additional data from classroom service if available
    let studentName = "Unknown Student";
    let assignmentName = "Legacy Evaluation";
    let classroomName = "No Classroom";
    let curriculumMap: any | null = null;

    if (evaluation.assignment_id && evaluation.student_id) {
      try {
        // Get student info
        const student = await classroomDB.queryRow<{
          full_name: string;
          classroom_id: number;
        }>`
          SELECT full_name, classroom_id
          FROM students
          WHERE id = ${evaluation.student_id}
        `;

        if (student) {
          studentName = student.full_name;

          // Get assignment info
          const assignmentDetails = await classroom.getAssignmentDetails({ id: evaluation.assignment_id });
          assignmentName = assignmentDetails.name;
          curriculumMap = assignmentDetails.curriculumMap;

          // Get classroom info
          const classroomInfo = await classroomDB.queryRow<{
            name: string;
          }>`
            SELECT name
            FROM classrooms
            WHERE id = ${assignmentDetails.classroomId}
          `;

          if (classroomInfo) {
            classroomName = classroomInfo.name;
          }
        }
      } catch (error) {
        console.error("Error fetching evaluation details:", error);
        // Continue with default values
      }
    }

    return {
      evaluation: {
        id: evaluation.id,
        assignmentId: evaluation.assignment_id || 0,
        studentId: evaluation.student_id || 0,
        createdAt: evaluation.created_at,
        aiResponse: evaluation.ai_response,
        imageUrls: evaluation.image_urls,
        results: results.map(r => ({
          question: r.question,
          answer: r.answer,
          score: r.score,
          justification: r.justification,
          totalMarks: r.total_marks,
          marksAwarded: r.marks_awarded,
        })),
      },
      studentName,
      assignmentName,
      classroomName,
      curriculumMap,
    };
  }
);
