import { api, APIError } from "encore.dev/api";
import { generateRubric, extractTextFromDocument } from "./ai_service";
import { documentsBucket } from "../classroom/storage";
import type { CreateGenerationRequest, CreateRubricResponse } from "./types";

// Generates a grading rubric for a given assignment outline using AI.
export const createRubric = api<CreateGenerationRequest, CreateRubricResponse>(
  { expose: true, method: "POST", path: "/generation/create-rubric" },
  async (req) => {
    if (!req.gradeLevel || req.gradeLevel < 1 || req.gradeLevel > 12) {
      throw APIError.invalidArgument("Grade level must be between 1 and 12");
    }
    if (!req.subject || req.subject.trim() === "") {
      throw APIError.invalidArgument("Subject is required");
    }
    if (!req.document || !req.filename) {
      throw APIError.invalidArgument("Source document is required");
    }

    try {
      // Upload source document to get a URL
      const documentBuffer = Buffer.from(req.document, "base64");
      const timestamp = Date.now();
      const objectName = `${timestamp}-source-${req.filename}`;
      await documentsBucket.upload(objectName, documentBuffer);
      const sourceDocumentUrl = documentsBucket.publicUrl(objectName);

      // Extract text from document
      const sourceDocumentText = await extractTextFromDocument(req.document, req.filename);
      if (!sourceDocumentText.trim()) {
        throw APIError.invalidArgument("Could not extract any text from the provided document.");
      }

      // Generate rubric
      const rubric = await generateRubric(
        req.gradeLevel,
        req.subject.trim(),
        sourceDocumentText
      );

      return {
        success: true,
        rubric,
        sourceDocumentUrl,
      };
    } catch (error) {
      console.error("Rubric generation error:", error);
      const message = error instanceof Error ? error.message : "An unknown error occurred.";
      throw APIError.internal(`Failed to generate rubric: ${message}`);
    }
  }
);
