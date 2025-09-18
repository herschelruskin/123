import { Service } from "encore.dev/service";

export default new Service("curriculum");

// Export all API endpoints
export { uploadCurriculum } from "./upload_curriculum";
export { listCurriculums } from "./list_curriculums";
export { getCurriculum } from "./get_curriculum";
export { getByGradeAndSubject } from "./get_by_grade_subject";
