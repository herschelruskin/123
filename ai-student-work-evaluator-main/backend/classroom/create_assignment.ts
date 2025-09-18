import { api, APIError } from "encore.dev/api";
import { classroomDB } from "./db";
import type { CreateAssignmentRequest, Assignment } from "./types";

// Creates a new assignment in a classroom.
export const createAssignment = api<CreateAssignmentRequest, Assignment>(
  { expose: true, method: "POST", path: "/classroom/assignment" },
  async (req) => {
    if (!req.name || req.name.trim() === "") {
      throw APIError.invalidArgument("Assignment name is required");
    }

    // Verify classroom exists
    const classroom = await classroomDB.queryRow<{ id: number }>`
      SELECT id FROM classrooms WHERE id = ${req.classroomId}
    `;
    if (!classroom) {
      throw APIError.notFound("Classroom not found");
    }

    // Validate that either a document is uploaded or content is generated
    if (!req.documentUrl) {
      throw APIError.invalidArgument("A document URL is required.");
    }
    if (!req.documentType || !['rubric', 'answer_key'].includes(req.documentType)) {
      throw APIError.invalidArgument("Document type must be 'rubric' or 'answer_key'");
    }

    const assignment = await classroomDB.queryRow<{
      id: number;
      classroom_id: number;
      name: string;
      description: string | null;
      document_url: string | null;
      document_type: string | null;
      document_content: any | null;
      created_at: Date;
    }>`
      INSERT INTO assignments (classroom_id, name, description, document_url, document_type, document_content)
      VALUES (${req.classroomId}, ${req.name.trim()}, ${req.description || null}, ${req.documentUrl}, ${req.documentType}, ${req.documentContent ? JSON.stringify(req.documentContent) : null})
      RETURNING id, classroom_id, name, description, document_url, document_type, document_content, created_at
    `;

    if (!assignment) {
      throw APIError.internal("Failed to create assignment");
    }

    let documentContent = assignment.document_content;
    if (documentContent && typeof documentContent === 'string') {
      try {
        documentContent = JSON.parse(documentContent);
      } catch (e) {
        console.error(`Failed to parse document_content for assignment ${assignment.id}:`, e);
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
      documentContent: documentContent,
      createdAt: assignment.created_at,
    };
  }
);
