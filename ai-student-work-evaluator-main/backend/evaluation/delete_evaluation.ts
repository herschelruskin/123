import { api, APIError } from "encore.dev/api";
import { evaluationDB } from "./db";

interface DeleteEvaluationRequest {
  id: number;
}

// Deletes an evaluation and all its associated results.
export const deleteEvaluation = api<DeleteEvaluationRequest, void>(
  { expose: true, method: "DELETE", path: "/evaluation/:id" },
  async (req) => {
    const evaluation = await evaluationDB.queryRow<{ id: number }>`
      SELECT id FROM evaluations WHERE id = ${req.id}
    `;

    if (!evaluation) {
      throw APIError.notFound("Evaluation not found");
    }

    // Delete evaluation results first (due to foreign key constraint)
    await evaluationDB.exec`
      DELETE FROM evaluation_results WHERE evaluation_id = ${req.id}
    `;

    // Delete the evaluation
    await evaluationDB.exec`
      DELETE FROM evaluations WHERE id = ${req.id}
    `;
  }
);
