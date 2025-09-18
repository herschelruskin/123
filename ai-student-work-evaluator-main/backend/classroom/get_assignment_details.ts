import { api, APIError } from "encore.dev/api";
import { classroomDB } from "./db";
import type { GetAssignmentDetailsResponse } from "./types";

interface GetAssignmentDetailsRequest {
  id: number;
}

// Retrieves details for a specific assignment, including curriculum map.
export const getAssignmentDetails = api<GetAssignmentDetailsRequest, GetAssignmentDetailsResponse>(
  { method: "GET", path: "/assignment/:id/details" }, // internal
  async (req) => {
    const assignment = await classroomDB.queryRow<any>`
      SELECT * FROM assignments WHERE id = ${req.id}
    `;

    if (!assignment) {
      throw APIError.notFound("Assignment not found");
    }

    let curriculumMap = assignment.curriculum_map;
    if (curriculumMap && typeof curriculumMap === 'string') {
      try {
        curriculumMap = JSON.parse(curriculumMap);
      } catch (e) {
        console.error(`Failed to parse curriculum_map for assignment ${req.id}:`, e);
        curriculumMap = null;
      }
    }

    let documentContent = assignment.document_content;
    if (documentContent && typeof documentContent === 'string') {
      try {
        documentContent = JSON.parse(documentContent);
      } catch (e) {
        console.error(`Failed to parse document_content for assignment ${req.id}:`, e);
        documentContent = null;
      }
    }

    return {
      id: assignment.id,
      classroomId: assignment.classroom_id,
      name: assignment.name,
      description: assignment.description || undefined,
      documentUrl: assignment.document_url || undefined,
      documentType: (assignment.document_type as 'rubric' | 'answer_key') || undefined,
      createdAt: assignment.created_at,
      isCurriculumAnalyzed: assignment.is_curriculum_analyzed,
      curriculumMap: curriculumMap,
      documentContent: documentContent,
    };
  }
);
