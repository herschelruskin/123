import { api, APIError } from "encore.dev/api";
import { curriculumDB } from "./db";
import { extractPdfTextAndStructure } from "./pdf_service";
import type { CreateCurriculumRequest, Curriculum } from "./types";

// Uploads and processes a curriculum document for administrator use.
export const uploadCurriculum = api<CreateCurriculumRequest, Curriculum>(
  { expose: true, method: "POST", path: "/curriculum/upload" },
  async (req) => {
    if (!req.name || req.name.trim() === "") {
      throw APIError.invalidArgument("Curriculum name is required");
    }

    if (!req.jurisdiction || req.jurisdiction.trim() === "") {
      throw APIError.invalidArgument("Jurisdiction is required");
    }

    if (req.gradeLevel < 1 || req.gradeLevel > 12) {
      throw APIError.invalidArgument("Grade level must be between 1 and 12");
    }

    if (!req.subject || req.subject.trim() === "") {
      throw APIError.invalidArgument("Subject is required");
    }

    if (!req.document) {
      throw APIError.invalidArgument("Document is required");
    }

    if (!req.filename.toLowerCase().endsWith('.pdf')) {
      throw APIError.invalidArgument("Document must be a PDF file");
    }

    // Extract and structure PDF content
    const expectations = await extractPdfTextAndStructure(req.document);

    if (expectations.length === 0) {
      throw APIError.invalidArgument("No curriculum expectations could be extracted from the document");
    }

    // Save curriculum to database
    const curriculum = await curriculumDB.queryRow<{
      id: number;
      name: string;
      jurisdiction: string;
      grade_level: number;
      subject: string;
      expectations: any;
      created_at: Date;
    }>`
      INSERT INTO curriculums (name, jurisdiction, grade_level, subject, expectations)
      VALUES (${req.name.trim()}, ${req.jurisdiction.trim()}, ${req.gradeLevel}, ${req.subject.trim()}, ${JSON.stringify(expectations)})
      RETURNING id, name, jurisdiction, grade_level, subject, expectations, created_at
    `;

    if (!curriculum) {
      throw APIError.internal("Failed to create curriculum");
    }

    let expectationsResult = curriculum.expectations;
    if (typeof expectationsResult === 'string') {
      try {
        expectationsResult = JSON.parse(expectationsResult);
      } catch (e) {
        console.error(`Failed to parse expectations for curriculum ${curriculum.id}:`, e);
        expectationsResult = [];
      }
    }

    return {
      id: curriculum.id,
      name: curriculum.name,
      jurisdiction: curriculum.jurisdiction,
      gradeLevel: curriculum.grade_level,
      subject: curriculum.subject,
      expectations: Array.isArray(expectationsResult) ? expectationsResult : [],
      createdAt: curriculum.created_at,
    };
  }
);
