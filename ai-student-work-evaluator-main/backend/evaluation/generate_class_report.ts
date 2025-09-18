import { api, APIError } from "encore.dev/api";
import { evaluationDB } from "./db";
import { classroomDB } from "../classroom/db";
import type { MasterAggregationData } from "./ai_service";

interface GenerateClassReportRequest {
  assignmentId: number;
  includeClassAverage: boolean;
  includeIndividualMarks: boolean;
  includeDistribution: boolean;
  includeMisconceptions: boolean;
  format: 'pdf' | 'docx' | 'txt' | 'json';
}

interface GenerateClassReportResponse {
  reportData: string; // Base64 encoded report content
  filename: string;
  contentType: string;
}

// Generates a comprehensive class report for an assignment using master aggregation data.
export const generateClassReport = api<GenerateClassReportRequest, GenerateClassReportResponse>(
  { expose: true, method: "POST", path: "/evaluation/assignment/:assignmentId/class-report" },
  async (req) => {
    console.log("Generating class report for assignment:", req.assignmentId);
    console.log("Request parameters:", req);

    // Verify assignment exists and get its details
    const assignment = await classroomDB.queryRow<{
      id: number;
      name: string;
      classroom_id: number;
    }>`
      SELECT id, name, classroom_id
      FROM assignments
      WHERE id = ${req.assignmentId}
    `;

    if (!assignment) {
      console.error("Assignment not found:", req.assignmentId);
      throw APIError.notFound("Assignment not found");
    }

    console.log("Found assignment:", assignment);

    // Get classroom details
    const classroom = await classroomDB.queryRow<{
      name: string;
      grade_level: number;
      subject: string;
    }>`
      SELECT name, grade_level, subject
      FROM classrooms
      WHERE id = ${assignment.classroom_id}
    `;

    if (!classroom) {
      console.error("Classroom not found:", assignment.classroom_id);
      throw APIError.notFound("Classroom not found");
    }

    console.log("Found classroom:", classroom);

    // Get master aggregation data
    const aggregationRow = await evaluationDB.queryRow<{
      aggregation_data: any;
    }>`
      SELECT aggregation_data
      FROM assignment_aggregations
      WHERE assignment_id = ${req.assignmentId}
    `;

    if (!aggregationRow) {
      console.error("No aggregation data found for assignment:", req.assignmentId);
      throw APIError.notFound("No aggregation data found for this assignment. Please ensure the assignment has been evaluated using the batch process.");
    }

    console.log("Found aggregation data");

    const aggregation = aggregationRow.aggregation_data as MasterAggregationData;

    // Handle JSON format - return raw master aggregation data
    if (req.format === 'json') {
      const jsonContent = JSON.stringify(aggregation, null, 2);
      const base64Content = Buffer.from(jsonContent).toString('base64');
      const timestamp = new Date().toISOString().split('T')[0];
      const filename = `${assignment.name.replace(/[^a-zA-Z0-9]/g, '-')}-master-data-${timestamp}.json`;
      
      console.log("Returning JSON response with filename:", filename);

      return {
        reportData: base64Content,
        filename,
        contentType: 'application/json'
      };
    }

    // Generate report content using the master aggregation data
    let reportContent = `CLASS ASSESSMENT REPORT\n\n`;
    reportContent += `Assignment: ${aggregation.assignmentName}\n`;
    reportContent += `Classroom: ${aggregation.classroomName}\n`;
    reportContent += `Grade Level: ${aggregation.gradeLevel}\n`;
    reportContent += `Subject: ${aggregation.subject}\n`;
    reportContent += `Generated: ${new Date().toLocaleDateString()}\n`;
    reportContent += `Total Students Evaluated: ${aggregation.totalStudents}\n\n`;

    if (req.includeClassAverage) {
      reportContent += `CLASS AVERAGE PERFORMANCE\n`;
      reportContent += `${'='.repeat(30)}\n`;
      reportContent += `Average Score: ${aggregation.classAverage.toFixed(1)}%\n`;
      
      const totalEarned = aggregation.individualScores.reduce((sum, s) => sum + s.totalMarksEarned, 0);
      const totalPossible = aggregation.individualScores.reduce((sum, s) => sum + s.totalMarksPossible, 0);
      reportContent += `Total Class Marks: ${totalEarned.toFixed(1)}/${totalPossible.toFixed(1)}\n\n`;
    }

    if (req.includeIndividualMarks) {
      reportContent += `INDIVIDUAL STUDENT MARKS\n`;
      reportContent += `${'='.repeat(30)}\n`;
      
      // Sort students by name
      const sortedStudents = [...aggregation.individualScores].sort((a, b) => a.studentName.localeCompare(b.studentName));

      sortedStudents.forEach(student => {
        reportContent += `Student: ${student.studentName}\n`;
        reportContent += `Student Number: ${student.studentNumber || 'N/A'}\n`;
        reportContent += `Score: ${student.totalMarksEarned.toFixed(1)}/${student.totalMarksPossible.toFixed(1)} (${student.finalScore.toFixed(1)}%)\n\n`;
      });
    }

    if (req.includeDistribution) {
      reportContent += `PERFORMANCE DISTRIBUTION\n`;
      reportContent += `${'='.repeat(30)}\n`;
      aggregation.performanceDistribution.forEach(dist => {
        const bar = '█'.repeat(Math.max(1, Math.floor(dist.count / Math.max(1, aggregation.totalStudents) * 20)));
        reportContent += `${dist.range.padEnd(12)}: ${dist.count.toString().padStart(2)} students ${bar}\n`;
      });
      reportContent += '\n';
    }

    if (req.includeMisconceptions && aggregation.commonMisconceptions) {
      reportContent += `COMMON MISCONCEPTIONS & AREAS FOR IMPROVEMENT\n`;
      reportContent += `${'='.repeat(50)}\n`;
      reportContent += aggregation.commonMisconceptions;
      reportContent += '\n\n';
    }

    console.log("Generated report content, length:", reportContent.length);

    // For this implementation, we'll return plain text content
    // In a real application, you would generate actual PDF/DOCX files
    const base64Content = Buffer.from(reportContent).toString('base64');
    const timestamp = new Date().toISOString().split('T')[0];
    const filename = `${assignment.name.replace(/[^a-zA-Z0-9]/g, '-')}-class-report-${timestamp}.txt`;
    
    console.log("Returning response with filename:", filename);

    return {
      reportData: base64Content,
      filename,
      contentType: 'text/plain'
    };
  }
);
