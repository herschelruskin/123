import { api, APIError } from "encore.dev/api";
import { classroomDB } from "./db";
import type { CreateClassroomRequest, Classroom } from "./types";
import { curriculum } from "~encore/clients";

// Creates a new classroom.
export const createClassroom = api<CreateClassroomRequest, Classroom>(
  { expose: true, method: "POST", path: "/classroom" },
  async (req) => {
    if (!req.name || req.name.trim() === "") {
      throw APIError.invalidArgument("Classroom name is required");
    }

    if (req.gradeLevel < 1 || req.gradeLevel > 12) {
      throw APIError.invalidArgument("Grade level must be between 1 and 12");
    }

    if (!req.subject || req.subject.trim() === "") {
      throw APIError.invalidArgument("Subject is required");
    }

    const classroomRow = await classroomDB.queryRow<{
      id: number;
      name: string;
      grade_level: number;
      subject: string;
      created_at: Date;
    }>`
      INSERT INTO classrooms (name, grade_level, subject)
      VALUES (${req.name.trim()}, ${req.gradeLevel}, ${req.subject.trim()})
      RETURNING id, name, grade_level, subject, created_at
    `;

    if (!classroomRow) {
      throw APIError.internal("Failed to create classroom");
    }

    const newClassroom = {
      id: classroomRow.id,
      name: classroomRow.name,
      gradeLevel: classroomRow.grade_level,
      subject: classroomRow.subject,
      createdAt: classroomRow.created_at,
    };

    // Pre-populate curriculum coverage
    try {
      const matchingCurriculum = await curriculum.getByGradeAndSubject({
        gradeLevel: newClassroom.gradeLevel,
        subject: newClassroom.subject,
      });

      if (matchingCurriculum && matchingCurriculum.expectations.length > 0) {
        await using tx = await classroomDB.begin();
        for (const expectation of matchingCurriculum.expectations) {
          await tx.exec`
            INSERT INTO classroom_coverage (classroom_id, curriculum_expectation_code)
            VALUES (${newClassroom.id}, ${expectation.code})
            ON CONFLICT (classroom_id, curriculum_expectation_code) DO NOTHING
          `;
        }
        await tx.commit();
        console.log(`Pre-populated ${matchingCurriculum.expectations.length} curriculum expectations for classroom ${newClassroom.id}`);
      }
    } catch (error) {
      // Log error but don't fail classroom creation if curriculum linking fails
      console.error(`Failed to link curriculum for classroom ${newClassroom.id}:`, error);
    }

    return newClassroom;
  }
);
