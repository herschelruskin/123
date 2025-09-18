import { api, APIError } from "encore.dev/api";
import { evaluationDB } from "./db";
import { classroomDB } from "../classroom/db";
import { curriculumDB } from "../curriculum/db";
import { evaluateWithAI, smartFirstEvaluation } from "./ai_service";
import { assignmentAnalyzedTopic } from "./topics";
import type { CreateEvaluationRequest, Evaluation } from "./types";

// Creates a new evaluation for a specific student and assignment.
export const createEvaluation = api<CreateEvaluationRequest, Evaluation>(
  { expose: true, method: "POST", path: "/evaluation" },
  async (req) => {
    if ((!req.imageUrls || req.imageUrls.length === 0) && !req.pdfUrl) {
      throw APIError.invalidArgument("At least one image or a PDF is required");
    }

    if (req.imageUrls && req.imageUrls.length > 10) {
      throw APIError.invalidArgument("Maximum 10 images allowed");
    }

    // Verify assignment exists and get its details
    const assignment = await classroomDB.queryRow<{
      id: number;
      classroom_id: number;
      name: string;
      document_url: string | null;
      document_type: string | null;
      is_curriculum_analyzed: boolean;
      curriculum_map: any;
    }>`
      SELECT id, classroom_id, name, document_url, document_type, is_curriculum_analyzed, curriculum_map
      FROM assignments
      WHERE id = ${req.assignmentId}
    `;

    if (!assignment) {
      throw APIError.notFound("Assignment not found");
    }

    // Verify student exists and belongs to the same classroom
    const student = await classroomDB.queryRow<{
      id: number;
      classroom_id: number;
      full_name: string;
    }>`
      SELECT id, classroom_id, full_name
      FROM students
      WHERE id = ${req.studentId} AND classroom_id = ${assignment.classroom_id}
    `;

    if (!student) {
      throw APIError.notFound("Student not found or does not belong to the assignment's classroom");
    }

    // Get classroom details for grade level and subject
    const classroom = await classroomDB.queryRow<{
      grade_level: number;
      subject: string;
    }>`
      SELECT grade_level, subject
      FROM classrooms
      WHERE id = ${assignment.classroom_id}
    `;

    if (!classroom) {
      throw APIError.notFound("Classroom not found");
    }

    // Check if this is the first evaluation for this assignment (smart evaluation needed)
    const needsSmartEvaluation = !assignment.is_curriculum_analyzed;
    let curriculumExpectations: { code: string; description: string }[] = [];

    if (needsSmartEvaluation) {
      // Find matching curriculum for smart evaluation
      const curriculum = await curriculumDB.queryRow<{
        id: number;
        expectations: any;
      }>`
        SELECT id, expectations
        FROM curriculums
        WHERE grade_level = ${classroom.grade_level} AND subject = ${classroom.subject}
        ORDER BY created_at DESC
        LIMIT 1
      `;

      if (curriculum) {
        let expectations = curriculum.expectations;
        if (typeof expectations === 'string') {
          try {
            expectations = JSON.parse(expectations);
          } catch (e) {
            console.error(`Failed to parse expectations for curriculum ${curriculum.id}:`, e);
            expectations = [];
          }
        }
        if (Array.isArray(expectations)) {
            curriculumExpectations = expectations;
        }
      }
    }

    let fullResponse: string;
    let results: any[];
    let curriculumMapResult: any = null;
    const studentWork = { imageUrls: req.imageUrls, pdfUrl: req.pdfUrl };

    // Use smart evaluation for the first evaluation if curriculum analysis is needed
    if (needsSmartEvaluation && curriculumExpectations.length > 0) {
      console.log("Performing smart first evaluation with curriculum mapping");
      
      const smartResult = await smartFirstEvaluation(
        studentWork,
        classroom.grade_level,
        classroom.subject,
        curriculumExpectations,
        assignment.document_url || undefined,
        (assignment.document_type as 'rubric' | 'answer_key') || undefined
      );

      fullResponse = smartResult.evaluation.fullResponse;
      results = smartResult.evaluation.results;
      curriculumMapResult = smartResult.curriculumMap;

      console.log("Smart evaluation completed, curriculum map extracted");
    } else {
      // Use regular evaluation for subsequent evaluations or if no curriculum available
      const { fullResponse: regResponse, results: regResults } = await evaluateWithAI(
        studentWork,
        classroom.grade_level,
        classroom.subject,
        assignment.document_url || undefined,
        (assignment.document_type as 'rubric' | 'answer_key') || undefined
      );

      fullResponse = regResponse;
      results = regResults;
    }

    const urlsToStore = req.pdfUrl ? [req.pdfUrl] : req.imageUrls!;

    // Save evaluation to database
    const evaluationRow = await evaluationDB.queryRow<{ id: number; created_at: Date }>`
      INSERT INTO evaluations (assignment_id, student_id, grade_level, subject, ai_response, image_urls)
      VALUES (${req.assignmentId}, ${req.studentId}, ${classroom.grade_level}, ${classroom.subject}, ${fullResponse}, ${urlsToStore})
      RETURNING id, created_at
    `;

    if (!evaluationRow) {
      throw APIError.internal("Failed to create evaluation");
    }

    // Save individual results
    for (const result of results) {
      await evaluationDB.exec`
        INSERT INTO evaluation_results (evaluation_id, question, answer, score, justification, total_marks, marks_awarded)
        VALUES (${evaluationRow.id}, ${result.question}, ${result.answer}, ${result.score}, ${result.justification}, ${result.totalMarks || null}, ${result.marksAwarded || null})
      `;
    }

    // Update assignment with curriculum analysis results if this was the first evaluation
    if (needsSmartEvaluation && curriculumMapResult) {
      console.log("Updating assignment with curriculum map");
      
      await classroomDB.exec`
        UPDATE assignments 
        SET is_curriculum_analyzed = TRUE, curriculum_map = ${JSON.stringify(curriculumMapResult)}
        WHERE id = ${req.assignmentId}
      `;

      console.log("Assignment curriculum analysis completed");
      
      // Trigger background job to update coverage
      await assignmentAnalyzedTopic.publish({
        assignmentId: req.assignmentId,
        classroomId: assignment.classroom_id,
      });
    }

    return {
      id: evaluationRow.id,
      assignmentId: req.assignmentId,
      studentId: req.studentId,
      createdAt: evaluationRow.created_at,
      aiResponse: fullResponse,
      imageUrls: urlsToStore,
      results,
    };
  }
);
