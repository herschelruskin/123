import { api, APIError } from "encore.dev/api";
import { evaluationDB } from "./db";
import type { MasterAggregationData } from "./ai_service";

interface GetAssignmentAggregationRequest {
  assignmentId: number;
}

interface GetAssignmentAggregationResponse {
  aggregation: MasterAggregationData;
  hasAggregation: boolean;
}

// Retrieves the master aggregation data for a specific assignment.
export const getAssignmentAggregation = api<GetAssignmentAggregationRequest, GetAssignmentAggregationResponse>(
  { expose: true, method: "GET", path: "/evaluation/assignment/:assignmentId/aggregation" },
  async (req) => {
    const aggregationRow = await evaluationDB.queryRow<{
      aggregation_data: any;
      created_at: Date;
    }>`
      SELECT aggregation_data, created_at
      FROM assignment_aggregations
      WHERE assignment_id = ${req.assignmentId}
    `;

    if (!aggregationRow) {
      throw APIError.notFound("No aggregation data found for this assignment");
    }

    return {
      aggregation: aggregationRow.aggregation_data as MasterAggregationData,
      hasAggregation: true,
    };
  }
);
