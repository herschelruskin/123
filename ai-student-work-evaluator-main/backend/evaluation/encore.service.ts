import { Service } from "encore.dev/service";

export default new Service("evaluation");

// Export all API endpoints
export { createEvaluation } from "./create_evaluation";
export { createBatchEvaluation } from "./create_batch_evaluation";
export { listEvaluations } from "./list_evaluations";
export { getEvaluation } from "./get_evaluation";
export { deleteEvaluation } from "./delete_evaluation";
export { uploadImage } from "./upload_image";
export { getReportsOverview } from "./get_reports_overview";
export { getClassroomReports } from "./get_classroom_reports";
export { getAssignmentReports } from "./get_assignment_reports";
export { getAssignmentAggregation } from "./get_assignment_aggregation";
export { generateClassReport } from "./generate_class_report";
