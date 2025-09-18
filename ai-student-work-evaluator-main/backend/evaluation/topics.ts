import { Topic } from "encore.dev/pubsub";

export interface AssignmentAnalyzedEvent {
  assignmentId: number;
  classroomId: number;
}

export const assignmentAnalyzedTopic = new Topic<AssignmentAnalyzedEvent>("assignment-analyzed", {
  deliveryGuarantee: "at-least-once",
});
