import { SQLDatabase } from "encore.dev/storage/sqldb";

export const evaluationDB = new SQLDatabase("evaluation", {
  migrations: "./migrations",
});
