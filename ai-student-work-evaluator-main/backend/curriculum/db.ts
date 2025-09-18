import { SQLDatabase } from "encore.dev/storage/sqldb";

export const curriculumDB = new SQLDatabase("curriculum", {
  migrations: "./migrations",
});
