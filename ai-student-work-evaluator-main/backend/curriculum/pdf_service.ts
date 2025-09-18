import { secret } from "encore.dev/config";
import type { CurriculumExpectation } from "./types";

const geminiApiKey = secret("GeminiApiKey");

export async function extractPdfTextAndStructure(base64Document: string): Promise<CurriculumExpectation[]> {
  const prompt = `You are an expert curriculum document processor. Your task is to extract and structure curriculum expectations from an educational document.

Please analyze the provided PDF document and extract all curriculum expectations. Return a JSON response with the following structure:

{
  "expectations": [
    {
      "code": "B1.2",
      "description": "demonstrate an understanding of the different types of relationships between and among biotic and abiotic elements in an ecosystem"
    }
  ]
}

Instructions:
1. Extract ALL curriculum expectations from the document
2. Each expectation should have a unique code (e.g., "B1.2", "A3.1", etc.)
3. Include the full description text for each expectation
4. If expectations are grouped under broader categories, include both the category code and specific expectation codes
5. Maintain the exact wording from the source document
6. If no clear code structure exists, create logical codes based on the document's organization
7. Return ONLY the JSON object, no additional text

The document contains curriculum expectations that need to be systematically extracted and organized.`;

  const requestBody = {
    contents: [
      {
        parts: [
          { text: prompt },
          {
            inline_data: {
              mime_type: "application/pdf",
              data: base64Document
            }
          }
        ]
      }
    ],
    generationConfig: {
      temperature: 0.1,
      topK: 32,
      topP: 1,
      maxOutputTokens: 8192,
    }
  };

  const apiKey = geminiApiKey();
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    console.error("Gemini API error:", errorText);
    throw new Error(`AI API request failed: ${response.status} ${response.statusText} - ${errorText}`);
  }

  const data = await response.json();
  
  if (!data.candidates || !data.candidates[0] || !data.candidates[0].content) {
    console.error("Unexpected API response structure:", data);
    throw new Error("Invalid response from AI API");
  }

  const fullResponse = data.candidates[0].content.parts[0].text;

  // Try to extract JSON from the response
  try {
    const jsonMatch = fullResponse.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      
      if (parsed.expectations && Array.isArray(parsed.expectations)) {
        return parsed.expectations as CurriculumExpectation[];
      } else {
        throw new Error("Invalid expectations format in AI response");
      }
    } else {
      throw new Error("No JSON found in AI response");
    }
  } catch (error) {
    console.error("Failed to parse AI response as JSON:", error);
    console.error("Full response:", fullResponse);
    throw new Error("Failed to extract curriculum expectations from document");
  }
}
