import { SQLDatabase } from "encore.dev/storage/sqldb";

export const classroomDB = new SQLDatabase("classroom", {
  migrations: "./migrations",
});
