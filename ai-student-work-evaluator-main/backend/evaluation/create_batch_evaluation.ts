import { api, APIError } from "encore.dev/api";
import { evaluationDB } from "./db";
import { classroomDB } from "../classroom/db";
import { curriculumDB } from "../curriculum/db";
import { evaluateWithAI, generateMasterAggregation, smartFirstEvaluation } from "./ai_service";
import { assignmentAnalyzedTopic } from "./topics";
import type { CreateBatchEvaluationRequest, BatchEvaluationResponse } from "./types";

// Creates evaluations for multiple students for the same assignment.
export const createBatchEvaluation = api<CreateBatchEvaluationRequest, BatchEvaluationResponse>(
  { expose: true, method: "POST", path: "/evaluation/batch" },
  async (req) => {
    if (!req.studentEvaluations || req.studentEvaluations.length === 0) {
      throw APIError.invalidArgument("At least one student evaluation is required");
    }

    if (req.studentEvaluations.length > 50) {
      throw APIError.invalidArgument("Maximum 50 student evaluations allowed per batch");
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

    // Get classroom details for grade level and subject
    const classroom = await classroomDB.queryRow<{
      grade_level: number;
      subject: string;
      name: string;
    }>`
      SELECT grade_level, subject, name
      FROM classrooms
      WHERE id = ${assignment.classroom_id}
    `;

    if (!classroom) {
      throw APIError.notFound("Classroom not found");
    }

    // Verify all students exist and belong to the same classroom
    const studentIds = req.studentEvaluations.map(se => se.studentId);
    const students = await classroomDB.queryAll<{
      id: number;
      full_name: string;
      student_number: string | null;
    }>`
      SELECT id, full_name, student_number
      FROM students
      WHERE id = ANY(${studentIds}) AND classroom_id = ${assignment.classroom_id}
    `;

    if (students.length !== studentIds.length) {
      throw APIError.invalidArgument("One or more students not found or do not belong to the assignment's classroom");
    }

    const evaluations = [];
    const individualJsonData = [];
    let curriculumMapResult: any = null;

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

    // Process each student evaluation
    for (let i = 0; i < req.studentEvaluations.length; i++) {
      const studentEval = req.studentEvaluations[i];
      
      if ((!studentEval.imageUrls || studentEval.imageUrls.length === 0) && !studentEval.pdfUrl) {
        throw APIError.invalidArgument(`No work uploaded for student ${studentEval.studentId}`);
      }

      if (studentEval.imageUrls && studentEval.imageUrls.length > 10) {
        throw APIError.invalidArgument(`Maximum 10 images allowed for student ${studentEval.studentId}`);
      }

      let fullResponse: string;
      let results: any[];
      const studentWork = { imageUrls: studentEval.imageUrls, pdfUrl: studentEval.pdfUrl };

      // Use smart evaluation for the first student if curriculum analysis is needed
      if (needsSmartEvaluation && i === 0 && curriculumExpectations.length > 0) {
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
        // Use regular evaluation for subsequent students or if no curriculum available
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

      const urlsToStore = studentEval.pdfUrl ? [studentEval.pdfUrl] : studentEval.imageUrls!;

      // Save evaluation to database
      const evaluationRow = await evaluationDB.queryRow<{ id: number; created_at: Date }>`
        INSERT INTO evaluations (assignment_id, student_id, grade_level, subject, ai_response, image_urls)
        VALUES (${req.assignmentId}, ${studentEval.studentId}, ${classroom.grade_level}, ${classroom.subject}, ${fullResponse}, ${urlsToStore})
        RETURNING id, created_at
      `;

      if (!evaluationRow) {
        throw APIError.internal(`Failed to create evaluation for student ${studentEval.studentId}`);
      }

      // Save individual results
      for (const result of results) {
        await evaluationDB.exec`
          INSERT INTO evaluation_results (evaluation_id, question, answer, score, justification, total_marks, marks_awarded)
          VALUES (${evaluationRow.id}, ${result.question}, ${result.answer}, ${result.score}, ${result.justification}, ${result.totalMarks || null}, ${result.marksAwarded || null})
        `;
      }

      // Find student details
      const student = students.find(s => s.id === studentEval.studentId);
      
      // Calculate total scores for this student
      const totalEarned = results.reduce((sum, r) => sum + (r.marksAwarded || 0), 0);
      const totalPossible = results.reduce((sum, r) => sum + (r.totalMarks || 0), 0);
      const percentage = totalPossible > 0 ? (totalEarned / totalPossible) * 100 : 0;

      // Prepare individual JSON data for master aggregation
      const individualData = {
        studentName: student?.full_name || "Unknown Student",
        studentNumber: student?.student_number || null,
        totalMarksEarned: totalEarned,
        totalMarksPossible: totalPossible,
        finalScore: percentage,
        results: results,
        evaluationId: evaluationRow.id
      };

      individualJsonData.push(individualData);

      evaluations.push({
        id: evaluationRow.id,
        assignmentId: req.assignmentId,
        studentId: studentEval.studentId,
        createdAt: evaluationRow.created_at,
        aiResponse: fullResponse,
        imageUrls: urlsToStore,
        results,
      });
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

    // Generate master aggregation data using AI
    console.log("Generating master aggregation for assignment:", req.assignmentId);
    const masterAggregationData = await generateMasterAggregation(
      individualJsonData,
      assignment.name,
      classroom.name,
      classroom.grade_level,
      classroom.subject
    );

    // Save master aggregation data to database
    await evaluationDB.exec`
      INSERT INTO assignment_aggregations (assignment_id, aggregation_data, created_at)
      VALUES (${req.assignmentId}, ${JSON.stringify(masterAggregationData)}, NOW())
      ON CONFLICT (assignment_id) 
      DO UPDATE SET 
        aggregation_data = EXCLUDED.aggregation_data,
        created_at = EXCLUDED.created_at
    `;

    console.log("Master aggregation saved for assignment:", req.assignmentId);

    return { evaluations };
  }
);
