import { secret } from "encore.dev/config";

const geminiApiKey = secret("GeminiApiKey");

export interface AIEvaluationResult {
  question: string;
  answer: string;
  score: number;
  justification: string;
  totalMarks?: number;
  marksAwarded?: number;
}

export interface CurriculumMapping {
  curriculumExpectations: {
    code: string;
    description: string;
    questions: string[];
    coverage: 'full' | 'partial' | 'minimal';
  }[];
}

export interface SmartFirstEvaluationResult {
  evaluation: {
    fullResponse: string;
    results: AIEvaluationResult[];
  };
  curriculumMap: CurriculumMapping;
}

export interface MasterAggregationData {
  classAverage: number;
  individualScores: {
    studentName: string;
    studentNumber: string | null;
    finalScore: number;
    totalMarksEarned: number;
    totalMarksPossible: number;
  }[];
  commonMisconceptions: string;
  performanceDistribution: {
    range: string;
    count: number;
  }[];
  totalStudents: number;
  assignmentName: string;
  classroomName: string;
  gradeLevel: number;
  subject: string;
}

export async function evaluateWithAI(
  studentWork: { imageUrls?: string[]; pdfUrl?: string },
  gradeLevel: number,
  subject: string,
  documentUrl?: string,
  documentType?: 'rubric' | 'answer_key'
): Promise<{ fullResponse: string; results: AIEvaluationResult[] }> {
  let basePrompt = `You are an expert teacher with a comprehensive understanding of subject matter and pedagogical principles. Your task is to perform a detailed assessment of educational content, which includes questions and their corresponding answers.

The student work is for Grade Level: ${gradeLevel}, Subject: ${subject}`;

  let workSourcePrompt = "";
  if (studentWork.imageUrls && studentWork.imageUrls.length > 0) {
    workSourcePrompt = "\n\nThe student work is provided as a series of images. Analyze the provided images to identify all distinct question-answer pairs.";
  } else if (studentWork.pdfUrl) {
    workSourcePrompt = "\n\nThe student work is provided as a PDF document. Analyze the provided document to identify all distinct question-answer pairs.";
  }

  // Add document-specific instructions
  if (documentUrl && documentType) {
    if (documentType === 'answer_key') {
      basePrompt += `

CRITICAL INSTRUCTION: An Answer Key has been provided for this assignment. You MUST first read and analyze the answer key document thoroughly. Use the provided answers as the PRIMARY BASIS for assessing the correctness and validity of each question-answer pairing on the student's work. The answer key takes precedence over your general knowledge when evaluating student responses.`;
    } else if (documentType === 'rubric') {
      basePrompt += `

CRITICAL INSTRUCTION: A Rubric has been provided for this assignment. You MUST first read and comprehend the rubric document thoroughly. Use the specific criteria, standards, and scoring guides outlined in the rubric to assess the quality and content of the student's work. The rubric's criteria take precedence over general assessment methods.`;
    }
  }

  const prompt = basePrompt + workSourcePrompt + `

1. Content Identification: Carefully analyze the provided content to identify all distinct question-answer pairs. For each pair, precisely extract the full text of the question and the full text of the corresponding answer, ensuring that no information is missed or misinterpreted.

2. Mark Identification: For each question, scan for an assigned mark value by looking for:
   - A number followed by the word "marks" at the end of the question text (e.g., "Solve this equation. 5 marks")
   - A bracketed value on the right-hand side of the question, formatted as (/X), where X is the total number of marks (e.g., "What is photosynthesis? (/3)")
   - A number followed by "mark" (singular) at the end of the question text (e.g., "Define gravity. 1 mark")
   - Numbers in brackets like [5] or (5) that appear at the end of questions
   - Any numerical value that appears to indicate the point value or weight of a question

3. Grading System:
   - First, evaluate each answer on a standard 0-10 quality scale based on correctness and completeness using this rubric:
     * 10 (Perfect): Completely correct, precise, addresses every aspect
     * 9 (Excellent): Correct and complete, may lack minor detail
     * 7-8 (Good): Largely correct but may contain minor inaccuracies
     * 5-6 (Fair): Partially correct with significant errors or omissions
     * 3-4 (Poor): Mostly incorrect with few correct elements
     * 1-2 (Very Poor): Almost entirely incorrect or off-topic
     * 0 (Completely Incorrect): Complete fabrication or contradiction

   - If a mark value is identified for a question:
     * Calculate the actual marks awarded using: (Quality Rating out of 10 / 10) * Total Possible Marks
     * Example: If answer receives quality rating 6/10 for a 4-mark question, marks awarded = (6/10) * 4 = 2.4 marks
   
   - If no mark value is identified, use only the 0-10 quality rating system. In this case, set totalMarks to the score value and marksAwarded to the score value as well.

4. Final Report: Present your assessment in JSON format:
{
  "evaluations": [
    {
      "question": "The exact text of the question",
      "answer": "The exact text of the corresponding answer",
      "score": 0-10,
      "justification": "Brief justification for the quality rating",
      "totalMarks": number (if marks were identified use those, if no marks were identified then use the score value),
      "marksAwarded": number (calculated marks if totalMarks exists, or the score value if no marks were identified)
    }
  ]
}

IMPORTANT: 
- The "score" field should always be the 0-10 quality rating
- The "totalMarks" field should contain the maximum possible marks for the question if found, OR the score value if no marks were found
- The "marksAwarded" field should contain the calculated marks based on the quality rating and total possible marks, OR the score value if no marks were found
- ALWAYS provide both totalMarks and marksAwarded values for every question, never leave them null

Please analyze all the content and provide your complete assessment.`;

  // Prepare student work data
  let studentWorkData: any[] = [];
  if (studentWork.imageUrls && studentWork.imageUrls.length > 0) {
    studentWorkData = await Promise.all(
      studentWork.imageUrls.map(async (url) => {
        try {
          const response = await fetch(url);
          if (!response.ok) throw new Error(`Failed to fetch image: ${response.statusText}`);
          const arrayBuffer = await response.arrayBuffer();
          const base64 = Buffer.from(arrayBuffer).toString('base64');
          return { inline_data: { mime_type: "image/jpeg", data: base64 } };
        } catch (error) {
          console.error(`Error fetching image ${url}:`, error);
          throw error;
        }
      })
    );
  } else if (studentWork.pdfUrl) {
    try {
      const response = await fetch(studentWork.pdfUrl);
      if (!response.ok) throw new Error(`Failed to fetch student work PDF: ${response.statusText}`);
      const arrayBuffer = await response.arrayBuffer();
      const base64 = Buffer.from(arrayBuffer).toString('base64');
      studentWorkData = [{ inline_data: { mime_type: "application/pdf", data: base64 } }];
    } catch (error) {
      console.error(`Error fetching student work PDF ${studentWork.pdfUrl}:`, error);
      throw error;
    }
  }

  // Prepare rubric/answer key document data
  let documentData = null;
  if (documentUrl) {
    try {
      const response = await fetch(documentUrl);
      if (!response.ok) {
        throw new Error(`Failed to fetch document: ${response.statusText}`);
      }
      const arrayBuffer = await response.arrayBuffer();
      const base64 = Buffer.from(arrayBuffer).toString('base64');
      
      let mimeType = "application/octet-stream";
      const extension = documentUrl.split('.').pop()?.toLowerCase() || '';
      
      switch (extension) {
        case 'pdf':
          mimeType = "application/pdf";
          break;
        case 'doc':
          mimeType = "application/msword";
          break;
        case 'docx':
          mimeType = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
          break;
        case 'txt':
          mimeType = "text/plain";
          break;
        case 'jpg':
        case 'jpeg':
          mimeType = "image/jpeg";
          break;
        case 'png':
          mimeType = "image/png";
          break;
        case 'gif':
          mimeType = "image/gif";
          break;
        case 'webp':
          mimeType = "image/webp";
          break;
      }
      
      documentData = { inline_data: { mime_type: mimeType, data: base64 } };
    } catch (error) {
      console.error(`Error fetching document ${documentUrl}:`, error);
    }
  }

  const parts = [
    { text: prompt },
    ...(documentData ? [documentData] : []),
    ...studentWorkData
  ];

  const requestBody = {
    contents: [{ parts }],
    generationConfig: {
      temperature: 0.1,
      topK: 32,
      topP: 1,
      maxOutputTokens: 4096,
    }
  };

  const apiKey = geminiApiKey();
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
    throw new Error(`AI API request failed: ${response.status} ${response.statusText} - ${errorText}`);
  }

  const data = await response.json();
  
  if (!data.candidates || !data.candidates[0] || !data.candidates[0].content) {
    console.error("Unexpected API response structure:", data);
    throw new Error("Invalid response from AI API");
  }

  const fullResponse = data.candidates[0].content.parts[0].text;

  let results: AIEvaluationResult[] = [];
  try {
    const jsonMatch = fullResponse.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      results = parsed.evaluations || [];
      
      results = results.map(result => ({
        ...result,
        totalMarks: result.totalMarks ?? result.score,
        marksAwarded: result.marksAwarded ?? result.score,
      }));
    }
  } catch (error) {
    console.error("Failed to parse AI response as JSON:", error);
  }

  return { fullResponse, results };
}

export async function smartFirstEvaluation(
  studentWork: { imageUrls?: string[]; pdfUrl?: string },
  gradeLevel: number,
  subject: string,
  curriculumExpectations: { code: string; description: string }[],
  documentUrl?: string,
  documentType?: 'rubric' | 'answer_key'
): Promise<SmartFirstEvaluationResult> {
  let basePrompt = `You are an expert teacher and curriculum analyst...`;

  let workSourcePrompt = "";
  if (studentWork.imageUrls && studentWork.imageUrls.length > 0) {
    workSourcePrompt = "\n\nThe student work is provided as a series of images.";
  } else if (studentWork.pdfUrl) {
    workSourcePrompt = "\n\nThe student work is provided as a PDF document.";
  }

  if (documentUrl && documentType) {
    if (documentType === 'answer_key') {
      basePrompt += `

CRITICAL INSTRUCTION: An Answer Key has been provided for this assignment. You MUST first read and analyze the answer key document thoroughly. Use the provided answers as the PRIMARY BASIS for assessing the correctness and validity of each question-answer pairing on the student's work. The answer key takes precedence over your general knowledge when evaluating student responses.`;
    } else if (documentType === 'rubric') {
      basePrompt += `

CRITICAL INSTRUCTION: A Rubric has been provided for this assignment. You MUST first read and comprehend the rubric document thoroughly. Use the specific criteria, standards, and scoring guides outlined in the rubric to assess the quality and content of the student's work. The rubric's criteria take precedence over general assessment methods.`;
    }
  }

  const curriculumText = curriculumExpectations.map(exp => `${exp.code}: ${exp.description}`).join('\n');

  const prompt = basePrompt + workSourcePrompt + `

CURRICULUM EXPECTATIONS TO MAP AGAINST:
${curriculumText}

JOB 1 - STUDENT EVALUATION:
1. Content Identification: Carefully analyze the provided content to identify all distinct question-answer pairs. For each pair, precisely extract the full text of the question and the full text of the corresponding answer.

2. Mark Identification: For each question, scan for an assigned mark value by looking for:
   - A number followed by the word "marks" at the end of the question text (e.g., "Solve this equation. 5 marks")
   - A bracketed value on the right-hand side of the question, formatted as (/X), where X is the total number of marks (e.g., "What is photosynthesis? (/3)")
   - A number followed by "mark" (singular) at the end of the question text (e.g., "Define gravity. 1 mark")
   - Numbers in brackets like [5] or (5) that appear at the end of questions
   - Any numerical value that appears to indicate the point value or weight of a question

3. Grading System:
   - First, evaluate each answer on a standard 0-10 quality scale based on correctness and completeness using this rubric:
     * 10 (Perfect): Completely correct, precise, addresses every aspect
     * 9 (Excellent): Correct and complete, may lack minor detail
     * 7-8 (Good): Largely correct but may contain minor inaccuracies
     * 5-6 (Fair): Partially correct with significant errors or omissions
     * 3-4 (Poor): Mostly incorrect with few correct elements
     * 1-2 (Very Poor): Almost entirely incorrect or off-topic
     * 0 (Completely Incorrect): Complete fabrication or contradiction

   - If a mark value is identified for a question:
     * Calculate the actual marks awarded using: (Quality Rating out of 10 / 10) * Total Possible Marks
     * Example: If answer receives quality rating 6/10 for a 4-mark question, marks awarded = (6/10) * 4 = 2.4 marks
   
   - If no mark value is identified, use only the 0-10 quality rating system. In this case, set totalMarks to the score value and marksAwarded to the score value as well.

JOB 2 - CURRICULUM MAPPING:
1. Question Analysis: For each question identified in the student work, analyze what curriculum expectation(s) it addresses
2. Coverage Assessment: Determine if each curriculum expectation is covered 'full', 'partial', or 'minimal' based on the questions
3. Question Grouping: Group questions under their relevant curriculum expectations

4. Final Report: Present your dual analysis in JSON format:
{
  "evaluation": {
    "evaluations": [
      {
        "question": "The exact text of the question",
        "answer": "The exact text of the corresponding answer",
        "score": 0-10,
        "justification": "Brief justification for the quality rating",
        "totalMarks": number,
        "marksAwarded": number
      }
    ]
  },
  "curriculumMap": {
    "curriculumExpectations": [
      {
        "code": "B1.2",
        "description": "curriculum expectation description",
        "questions": ["List of questions that address this expectation"],
        "coverage": "full|partial|minimal"
      }
    ]
  }
}

IMPORTANT: 
- The evaluation section should contain the standard student grading
- The curriculumMap section should contain the assignment-curriculum mapping
- Include ALL curriculum expectations, even if no questions address them (use empty questions array and 'minimal' coverage)
- ALWAYS provide both totalMarks and marksAwarded values for every question in the evaluation

Please analyze the content and provide your complete dual assessment.`;

  // Prepare student work data
  let studentWorkData: any[] = [];
  if (studentWork.imageUrls && studentWork.imageUrls.length > 0) {
    studentWorkData = await Promise.all(
      studentWork.imageUrls.map(async (url) => {
        try {
          const response = await fetch(url);
          if (!response.ok) throw new Error(`Failed to fetch image: ${response.statusText}`);
          const arrayBuffer = await response.arrayBuffer();
          const base64 = Buffer.from(arrayBuffer).toString('base64');
          return { inline_data: { mime_type: "image/jpeg", data: base64 } };
        } catch (error) {
          console.error(`Error fetching image ${url}:`, error);
          throw error;
        }
      })
    );
  } else if (studentWork.pdfUrl) {
    try {
      const response = await fetch(studentWork.pdfUrl);
      if (!response.ok) throw new Error(`Failed to fetch student work PDF: ${response.statusText}`);
      const arrayBuffer = await response.arrayBuffer();
      const base64 = Buffer.from(arrayBuffer).toString('base64');
      studentWorkData = [{ inline_data: { mime_type: "application/pdf", data: base64 } }];
    } catch (error) {
      console.error(`Error fetching student work PDF ${studentWork.pdfUrl}:`, error);
      throw error;
    }
  }

  // Prepare rubric/answer key document data
  let documentData = null;
  if (documentUrl) {
    try {
      const response = await fetch(documentUrl);
      if (!response.ok) throw new Error(`Failed to fetch document: ${response.statusText}`);
      const arrayBuffer = await response.arrayBuffer();
      const base64 = Buffer.from(arrayBuffer).toString('base64');
      
      let mimeType = "application/octet-stream";
      const extension = documentUrl.split('.').pop()?.toLowerCase() || '';
      
      switch (extension) {
        case 'pdf':
          mimeType = "application/pdf";
          break;
        case 'doc':
          mimeType = "application/msword";
          break;
        case 'docx':
          mimeType = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
          break;
        case 'txt':
          mimeType = "text/plain";
          break;
        case 'jpg':
        case 'jpeg':
          mimeType = "image/jpeg";
          break;
        case 'png':
          mimeType = "image/png";
          break;
        case 'gif':
          mimeType = "image/gif";
          break;
        case 'webp':
          mimeType = "image/webp";
          break;
      }
      
      documentData = { inline_data: { mime_type: mimeType, data: base64 } };
    } catch (error) {
      console.error(`Error fetching document ${documentUrl}:`, error);
    }
  }

  const parts = [
    { text: prompt },
    ...(documentData ? [documentData] : []),
    ...studentWorkData
  ];

  const requestBody = {
    contents: [{ parts }],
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
      headers: { "Content-Type": "application/json" },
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

  try {
    const jsonMatch = fullResponse.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      
      let evaluationResults: AIEvaluationResult[] = [];
      if (parsed.evaluation && parsed.evaluation.evaluations) {
        evaluationResults = parsed.evaluation.evaluations.map((result: any) => ({
          ...result,
          totalMarks: result.totalMarks ?? result.score,
          marksAwarded: result.marksAwarded ?? result.score,
        }));
      }

      let curriculumMap: CurriculumMapping = { curriculumExpectations: [] };
      if (parsed.curriculumMap && parsed.curriculumMap.curriculumExpectations) {
        curriculumMap = parsed.curriculumMap;
      }

      return {
        evaluation: { fullResponse, results: evaluationResults },
        curriculumMap
      };
    } else {
      throw new Error("No JSON found in AI response");
    }
  } catch (error) {
    console.error("Failed to parse smart evaluation AI response as JSON:", error);
    console.error("Full response:", fullResponse);
    
    return {
      evaluation: { fullResponse, results: [] },
      curriculumMap: { curriculumExpectations: [] }
    };
  }
}

export async function generateMasterAggregation(
  individualJsonData: any[],
  assignmentName: string,
  classroomName: string,
  gradeLevel: number,
  subject: string
): Promise<MasterAggregationData> {
  const prompt = `You are a data analysis agent. You will be given a collection of JSON objects, where each object represents an individual student's evaluation report. Your task is to parse all of these objects and generate a single, master JSON file that summarizes the entire class's performance.

Assignment: ${assignmentName}
Classroom: ${classroomName}
Grade Level: ${gradeLevel}
Subject: ${subject}

The individual student data is provided below. Analyze this data and return a JSON response with the following structure:

{
  "classAverage": number (calculated as a percentage),
  "individualScores": [
    {
      "studentName": "string",
      "studentNumber": "string or null",
      "finalScore": number (percentage),
      "totalMarksEarned": number,
      "totalMarksPossible": number
    }
  ],
  "commonMisconceptions": "string (brief text summary of the most frequent errors and lowest-scoring questions)",
  "performanceDistribution": [
    {
      "range": "90-100%",
      "count": number
    },
    {
      "range": "80-89%", 
      "count": number
    },
    {
      "range": "70-79%",
      "count": number
    },
    {
      "range": "60-69%",
      "count": number
    },
    {
      "range": "50-59%",
      "count": number
    },
    {
      "range": "Below 50%",
      "count": number
    }
  ],
  "totalStudents": number,
  "assignmentName": "${assignmentName}",
  "classroomName": "${classroomName}",
  "gradeLevel": ${gradeLevel},
  "subject": "${subject}"
}

IMPORTANT INSTRUCTIONS:
1. Calculate the class average as the mean of all individual student percentages
2. Include all students in the individualScores array
3. For commonMisconceptions, analyze the results arrays to identify patterns in low-scoring questions and common justifications for poor performance
4. Count students in each performance range for the distribution
5. Ensure all numerical values are properly calculated
6. Return ONLY the JSON object, no additional text

Individual Student Data:
${JSON.stringify(individualJsonData, null, 2)}`;

  const requestBody = {
    contents: [
      {
        parts: [{ text: prompt }]
      }
    ],
    generationConfig: {
      temperature: 0.1,
      topK: 32,
      topP: 1,
      maxOutputTokens: 4096,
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
    console.error("Gemini API error for master aggregation:", errorText);
    throw new Error(`AI API request failed: ${response.status} ${response.statusText} - ${errorText}`);
  }

  const data = await response.json();
  
  if (!data.candidates || !data.candidates[0] || !data.candidates[0].content) {
    console.error("Unexpected API response structure:", data);
    throw new Error("Invalid response from AI API");
  }

  const fullResponse = data.candidates[0].content.parts[0].text;

  try {
    const jsonMatch = fullResponse.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      return parsed as MasterAggregationData;
    } else {
      throw new Error("No JSON found in AI response");
    }
  } catch (error) {
    console.error("Failed to parse master aggregation AI response as JSON:", error);
    console.error("Full response:", fullResponse);
    
    const totalStudents = individualJsonData.length;
    const classAverage = totalStudents > 0 
      ? individualJsonData.reduce((sum, student) => sum + student.finalScore, 0) / totalStudents 
      : 0;

    const performanceDistribution = [
      { range: "90-100%", count: individualJsonData.filter(s => s.finalScore >= 90).length },
      { range: "80-89%", count: individualJsonData.filter(s => s.finalScore >= 80 && s.finalScore < 90).length },
      { range: "70-79%", count: individualJsonData.filter(s => s.finalScore >= 70 && s.finalScore < 80).length },
      { range: "60-69%", count: individualJsonData.filter(s => s.finalScore >= 60 && s.finalScore < 70).length },
      { range: "50-59%", count: individualJsonData.filter(s => s.finalScore >= 50 && s.finalScore < 60).length },
      { range: "Below 50%", count: individualJsonData.filter(s => s.finalScore < 50).length },
    ];

    return {
      classAverage,
      individualScores: individualJsonData.map(student => ({
        studentName: student.studentName,
        studentNumber: student.studentNumber,
        finalScore: student.finalScore,
        totalMarksEarned: student.totalMarksEarned,
        totalMarksPossible: student.totalMarksPossible,
      })),
      commonMisconceptions: "Unable to generate detailed analysis due to AI parsing error. Manual review recommended.",
      performanceDistribution,
      totalStudents,
      assignmentName,
      classroomName,
      gradeLevel,
      subject,
    };
  }
}
