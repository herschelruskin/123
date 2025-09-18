import { Subscription } from "encore.dev/pubsub";
import { assignmentAnalyzedTopic } from "../evaluation/topics";
import { classroomDB } from "./db";
import type { CurriculumMapping } from "../evaluation/ai_service";

// Subscribes to assignment analysis events to update curriculum coverage.
export const updateCoverage = new Subscription(assignmentAnalyzedTopic, "update-coverage", {
  handler: async (event) => {
    console.log(`Received assignment analyzed event for assignment ${event.assignmentId}`);

    const assignment = await classroomDB.queryRow<{ curriculum_map: any }>`
      SELECT curriculum_map FROM assignments WHERE id = ${event.assignmentId}
    `;

    if (!assignment || !assignment.curriculum_map) {
      console.error(`Assignment ${event.assignmentId} not found or has no curriculum map.`);
      return;
    }

    let curriculumMapData = assignment.curriculum_map;
    if (typeof curriculumMapData === 'string') {
      try {
        curriculumMapData = JSON.parse(curriculumMapData);
      } catch (e) {
        console.error(`Failed to parse curriculum_map for assignment ${event.assignmentId}:`, e);
        return;
      }
    }

    const curriculumMap = curriculumMapData as CurriculumMapping;
    if (!curriculumMap || !Array.isArray(curriculumMap.curriculumExpectations)) {
        console.error(`Invalid curriculum map format for assignment ${event.assignmentId}`);
        return;
    }

    const expectations = curriculumMap.curriculumExpectations.filter(e => e.questions.length > 0);

    if (expectations.length === 0) {
      console.log(`No covered expectations found for assignment ${event.assignmentId}`);
      return;
    }

    const expectationCodes = expectations.map(e => e.code);

    await classroomDB.exec`
      UPDATE classroom_coverage
      SET coverage_count = coverage_count + 1, updated_at = NOW()
      WHERE classroom_id = ${event.classroomId} AND curriculum_expectation_code = ANY(${expectationCodes})
    `;

    console.log(`Updated coverage for ${expectations.length} expectations in classroom ${event.classroomId}`);
  },
});
