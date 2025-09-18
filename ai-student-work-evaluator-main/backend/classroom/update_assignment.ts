import { api, APIError } from "encore.dev/api";
import { classroomDB } from "./db";
import type { Assignment } from "./types";

interface UpdateAssignmentRequest {
  id: number;
  name?: string;
  description?: string;
  documentUrl?: string;
  documentType?: 'rubric' | 'answer_key';
  documentContent?: any;
}

// Updates an existing assignment's information.
export const updateAssignment = api<UpdateAssignmentRequest, Assignment>(
  { expose: true, method: "PUT", path: "/classroom/assignment/:id" },
  async (req) => {
    // Verify assignment exists
    const existingAssignment = await classroomDB.queryRow<{
      id: number;
      classroom_id: number;
      name: string;
      description: string | null;
      document_url: string | null;
      document_type: string | null;
      document_content: any | null;
      created_at: Date;
    }>`
      SELECT id, classroom_id, name, description, document_url, document_type, document_content, created_at
      FROM assignments
      WHERE id = ${req.id}
    `;

    if (!existingAssignment) {
      throw APIError.notFound("Assignment not found");
    }

    // Validate name if provided
    if (req.name !== undefined && (!req.name || req.name.trim() === "")) {
      throw APIError.invalidArgument("Assignment name cannot be empty");
    }

    // Validate document type if document URL is provided
    if (req.documentUrl && !req.documentType) {
      throw APIError.invalidArgument("Document type is required when document URL is provided");
    }

    if (req.documentType && !['rubric', 'answer_key'].includes(req.documentType)) {
      throw APIError.invalidArgument("Document type must be 'rubric' or 'answer_key'");
    }

    // Build update query dynamically
    const updates: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (req.name !== undefined) {
      updates.push(`name = $${paramIndex++}`);
      values.push(req.name.trim());
    }

    if (req.description !== undefined) {
      updates.push(`description = $${paramIndex++}`);
      values.push(req.description || null);
    }

    if (req.documentUrl !== undefined) {
      updates.push(`document_url = $${paramIndex++}`);
      values.push(req.documentUrl || null);
    }

    if (req.documentType !== undefined) {
      updates.push(`document_type = $${paramIndex++}`);
      values.push(req.documentType || null);
    }

    if (req.documentContent !== undefined) {
      updates.push(`document_content = $${paramIndex++}`);
      values.push(req.documentContent ? JSON.stringify(req.documentContent) : null);
    }

    if (updates.length === 0) {
      // No updates provided, return existing assignment
      return {
        id: existingAssignment.id,
        classroomId: existingAssignment.classroom_id,
        name: existingAssignment.name,
        description: existingAssignment.description || undefined,
        documentUrl: existingAssignment.document_url || undefined,
        documentType: (existingAssignment.document_type as 'rubric' | 'answer_key') || undefined,
        documentContent: existingAssignment.document_content,
        createdAt: existingAssignment.created_at,
      };
    }

    const query = `
      UPDATE assignments 
      SET ${updates.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING id, classroom_id, name, description, document_url, document_type, document_content, created_at
    `;
    values.push(req.id);

    const updatedAssignment = await classroomDB.rawQueryRow<{
      id: number;
      classroom_id: number;
      name: string;
      description: string | null;
      document_url: string | null;
      document_type: string | null;
      document_content: any | null;
      created_at: Date;
    }>(query, ...values);

    if (!updatedAssignment) {
      throw APIError.internal("Failed to update assignment");
    }

    return {
      id: updatedAssignment.id,
      classroomId: updatedAssignment.classroom_id,
      name: updatedAssignment.name,
      description: updatedAssignment.description || undefined,
      documentUrl: updatedAssignment.document_url || undefined,
      documentType: (updatedAssignment.document_type as 'rubric' | 'answer_key') || undefined,
      documentContent: updatedAssignment.document_content,
      createdAt: updatedAssignment.created_at,
    };
  }
);
