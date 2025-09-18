import { api, APIError } from "encore.dev/api";
import { classroomDB } from "./db";
import type { ImportCsvResponse } from "./types";

interface ImportCsvRequest {
  classroomId: number;
  csvData: string; // base64 encoded CSV content
  filename: string;
}

// Imports students from a CSV file into a classroom.
export const importCsv = api<ImportCsvRequest, ImportCsvResponse>(
  { expose: true, method: "POST", path: "/classroom/:classroomId/import-csv" },
  async (req) => {
    // Verify classroom exists
    const classroom = await classroomDB.queryRow<{
      id: number;
      grade_level: number;
    }>`
      SELECT id, grade_level FROM classrooms WHERE id = ${req.classroomId}
    `;

    if (!classroom) {
      throw APIError.notFound("Classroom not found");
    }

    // Validate file extension
    if (!req.filename.toLowerCase().endsWith('.csv')) {
      throw APIError.invalidArgument("File type not supported: file must be a CSV");
    }

    // Decode CSV data
    let csvContent: string;
    try {
      csvContent = Buffer.from(req.csvData, 'base64').toString('utf-8');
    } catch (error) {
      throw APIError.invalidArgument("Invalid CSV file format");
    }

    // Parse CSV content
    const lines = csvContent.split('\n').map(line => line.trim()).filter(line => line.length > 0);
    
    if (lines.length < 2) {
      throw APIError.invalidArgument("CSV file must contain at least a header row and one data row");
    }

    // Skip header row and process data rows
    const dataRows = lines.slice(1);
    const studentsToCreate = [];
    const errors = [];
    let duplicatesSkipped = 0;

    // Get existing student numbers in this classroom
    const existingStudents = await classroomDB.queryAll<{
      student_number: string;
    }>`
      SELECT student_number 
      FROM students 
      WHERE classroom_id = ${req.classroomId} AND student_number IS NOT NULL
    `;
    
    const existingStudentNumbers = new Set(existingStudents.map(s => s.student_number));

    for (let i = 0; i < dataRows.length; i++) {
      const rowNumber = i + 2; // +2 because we skipped header and arrays are 0-indexed
      const row = dataRows[i];
      
      // Parse CSV row (simple comma-separated parsing)
      const columns = row.split(',').map(col => col.trim().replace(/^"(.*)"$/, '$1'));
      
      if (columns.length < 3) {
        errors.push(`Row ${rowNumber}: Missing required columns (expected: Student Number, First Name, Last Name)`);
        continue;
      }

      const [studentNumber, firstName, lastName] = columns;
      
      // Validate required fields
      if (!studentNumber || !firstName || !lastName) {
        errors.push(`Row ${rowNumber}: Missing required data (Student Number: "${studentNumber}", First Name: "${firstName}", Last Name: "${lastName}")`);
        continue;
      }

      // Check for duplicates
      if (existingStudentNumbers.has(studentNumber)) {
        duplicatesSkipped++;
        continue;
      }

      // Add to creation list
      studentsToCreate.push({
        studentNumber,
        fullName: `${firstName} ${lastName}`,
        rowNumber,
      });

      // Add to existing set to prevent duplicates within the same import
      existingStudentNumbers.add(studentNumber);
    }

    // Create students in database
    let studentsCreated = 0;
    for (const studentData of studentsToCreate) {
      try {
        await classroomDB.exec`
          INSERT INTO students (classroom_id, full_name, grade_level, student_number)
          VALUES (${req.classroomId}, ${studentData.fullName}, ${classroom.grade_level}, ${studentData.studentNumber})
        `;
        studentsCreated++;
      } catch (error) {
        errors.push(`Row ${studentData.rowNumber}: Failed to create student "${studentData.fullName}" - ${error}`);
      }
    }

    return {
      studentsCreated,
      duplicatesSkipped,
      errors,
      totalRowsProcessed: dataRows.length,
    };
  }
);
