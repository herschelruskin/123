import { secret } from "encore.dev/config";
import type { AnswerKey, Rubric } from "./types";

const geminiApiKey = secret("GeminiApiKey");

const PROMPT_TEMPLATE_ANSWER_KEY = `### MASTER PROMPT: ANSWER KEY GENERATOR ###

# PRIMARY DIRECTIVE:
# Your task is to generate a factually accurate answer key.
# Your entire output MUST be a single, valid JSON object. Do not output any other text or conversational filler.

# PERSONA:
# You are a precise, objective, and knowledgeable subject matter expert for the specified grade level.

# CONTEXTUAL INPUTS:
# Grade Level: {{grade_level}}
# Subject: {{subject}}
# Source Document Text: {{sourceDocumentText}}

# RULES (ABSOLUTE):
# 1. Adhere strictly to the grade-level context for answer complexity.
# 2. Parse every identifiable question from the source text.
# 3. Generate answers that are factual and complete.

# TASK: MECHANICAL PROCESS:
# 1. Sequentially scan the {{sourceDocumentText}} and identify each question.
# 2. For each question, formulate a precise and correct model answer.
# 3. For calculation-based questions, provide the steps for the solution.
# 4. Assemble the final output according to the specified JSON structure.

# OUTPUT FORMAT (Strict):
{
  "generation_type": "ANSWER_KEY",
  "questions": [
    {
      "question_number": "string or number",
      "question_text": "string",
      "generated_answer": "string"
    }
  ]
}`;

const PROMPT_TEMPLATE_RUBRIC = `### MASTER PROMPT: RUBRIC GENERATOR ###

# PRIMARY DIRECTIVE
# Your task is to generate a comprehensive grading rubric based on the provided assignment outline.
# Your entire output MUST be a single, valid JSON object. Do not output any other text or conversational filler

# PERSONA:
# You are an expert instructional designer focused on creating clear, fair, and actionable assessment criteria.

# CONTEXTUAL INPUTS
# Grade Level: {{grade_level}}
# Subject: {{subject}}
# Source Document Text: {{sourceDocumentText}}

# RULES (ABSOLUTE)
# 1. All rubric criteria must be derived directly from the learning objectives implied in the source document text.
# 2. Create between 3 and 5 primary grading criteria unless more are explicitly suggested by the source text.
# 3. Define clear performance levels for each criterion.

# TASK: MECHANICAL PROCESS
# 1. Analyze {{sourceDocumentText}} to identify key skills and knowledge areas to assess (e.g., "Thesis Development," "Use of Evidence," "Mathematical Accuracy"). These become the criteria.
# 2. For each criterion, define a "Proficient" or "Meets Expectations" level first to establish the baseline standard.
# 3. Define levels above ("Exemplary") and below ("Developing," "Beginning") the baseline.
# 4. Write clear, objective descriptions for each performance level.
# 5. Assemble the final output according to the specified JSON structure.

# OUTPUT FORMAT (Strict)
{
  "generation_type": "RUBRIC",
  "criteria": [
    {
      "criterion_name": "string (e.g., 'Clarity of Argument')",
      "scoring_levels": [
        {"level_name": "Exemplary", "level_description": "string"},
        {"level_name": "Proficient", "level_description": "string"},
        {"level_name": "Developing", "level_description": "string"}
      ]
    }
  ]
}`;

async function callGemini(prompt: string, base64Document?: string, mimeType?: string) {
  const parts = [{ text: prompt }];
  if (base64Document && mimeType) {
    parts.push({
      inline_data: {
        mime_type: mimeType,
        data: base64Document,
      },
    });
  }

  const requestBody = {
    contents: [{ parts }],
    generationConfig: {
      temperature: 0.2,
      topK: 32,
      topP: 1,
      maxOutputTokens: 8192,
    },
  };

  const apiKey = geminiApiKey();
  if (!apiKey) {
    throw new Error("Gemini API key is not configured.");
  }

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(requestBody),
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    console.error("Gemini API error:", errorText);
    throw new Error(`AI API request failed: ${response.status} ${response.statusText}`);
  }

  const data = await response.json();

  if (!data.candidates || !data.candidates[0] || !data.candidates[0].content) {
    console.error("Unexpected API response structure:", data);
    throw new Error("Invalid response from AI API");
  }

  const fullResponse = data.candidates[0].content.parts[0].text;
  const jsonMatch = fullResponse.match(/\{[\s\S]*\}/);
  if (jsonMatch) {
    try {
      return JSON.parse(jsonMatch[0]);
    } catch (e) {
      console.error("Failed to parse JSON from AI response:", e);
      console.error("Full response was:", fullResponse);
      throw new Error("Failed to parse JSON from AI response.");
    }
  }
  
  throw new Error("No JSON found in AI response");
}

export async function extractTextFromDocument(base64Document: string, filename: string): Promise<string> {
  const extension = filename.split('.').pop()?.toLowerCase();
  let mimeType: string;

  switch (extension) {
    case 'pdf': 
      mimeType = 'application/pdf'; 
      break;
    case 'docx': 
      mimeType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'; 
      break;
    case 'doc': 
      mimeType = 'application/msword'; 
      break;
    case 'txt': 
      mimeType = 'text/plain'; 
      break;
    case 'jpg':
    case 'jpeg':
      mimeType = 'image/jpeg';
      break;
    case 'png':
      mimeType = 'image/png';
      break;
    case 'gif':
      mimeType = 'image/gif';
      break;
    case 'webp':
      mimeType = 'image/webp';
      break;
    default: 
      throw new Error(`Unsupported file type for text extraction: ${extension}`);
  }

  const prompt = "Extract all text from the provided document or image. If this is an image, perform OCR to extract any visible text. Return the result as a JSON object with a single key 'text' containing the extracted text. For example: {\"text\": \"...extracted content...\"}";
  const response = await callGemini(prompt, base64Document, mimeType);
  
  if (typeof response.text !== 'string') {
    console.error("Unexpected response format for text extraction:", response);
    throw new Error("Failed to extract text from document: 'text' field missing or not a string.");
  }
  
  return response.text || "";
}

export async function generateAnswerKey(gradeLevel: number, subject: string, sourceDocumentText: string): Promise<AnswerKey> {
  const prompt = PROMPT_TEMPLATE_ANSWER_KEY
    .replace('{{grade_level}}', gradeLevel.toString())
    .replace('{{subject}}', subject)
    .replace('{{sourceDocumentText}}', sourceDocumentText);

  const parsed = await callGemini(prompt);
  if (parsed.generation_type !== "ANSWER_KEY" || !Array.isArray(parsed.questions)) {
    throw new Error("Invalid answer key format in AI response");
  }
  return parsed as AnswerKey;
}

export async function generateRubric(gradeLevel: number, subject: string, sourceDocumentText: string): Promise<Rubric> {
  const prompt = PROMPT_TEMPLATE_RUBRIC
    .replace('{{grade_level}}', gradeLevel.toString())
    .replace('{{subject}}', subject)
    .replace('{{sourceDocumentText}}', sourceDocumentText);

  const parsed = await callGemini(prompt);
  if (parsed.generation_type !== "RUBRIC" || !Array.isArray(parsed.criteria)) {
    throw new Error("Invalid rubric format in AI response");
  }
  return parsed as Rubric;
}
