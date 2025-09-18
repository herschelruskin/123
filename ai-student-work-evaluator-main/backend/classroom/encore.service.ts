import { Service } from "encore.dev/service";

export default new Service("classroom");

// Export all API endpoints
export { createClassroom } from "./create_classroom";
export { listClassrooms } from "./list_classrooms";
export { getClassroom } from "./get_classroom";
export { deleteClassroom } from "./delete_classroom";
export { createStudent } from "./create_student";
export { updateStudent } from "./update_student";
export { deleteStudent } from "./delete_student";
export { createAssignment } from "./create_assignment";
export { updateAssignment } from "./update_assignment";
export { deleteAssignment } from "./delete_assignment";
export { uploadDocument } from "./upload_document";
export { importCsv } from "./import_csv";
export { getClassroomCoverage } from "./get_classroom_coverage";
export { getAssignmentDetails } from "./get_assignment_details";

// Export subscribers
export { updateCoverage } from "./coverage_updater";
