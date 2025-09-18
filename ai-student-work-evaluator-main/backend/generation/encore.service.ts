import { Service } from "encore.dev/service";

export default new Service("generation");

// Export all API endpoints
export { createAnswerKey } from "./create_answer_key";
export { createRubric } from "./create_rubric";
