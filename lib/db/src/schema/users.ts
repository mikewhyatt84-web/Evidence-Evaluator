import { pgTable, pgEnum, text, boolean, timestamp } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

export const userRoleEnum = pgEnum("user_role", [
  "admin",
  "master_coach_developer",
  "coach_developer",
  "learning_facilitator",
]);

export const usersTable = pgTable("users", {
  id: text("id").primaryKey(),
  email: text("email"),
  name: text("name"),
  isAdmin: boolean("is_admin").notNull().default(false),
  role: userRoleEnum("role"),
  province: text("province"),
  courses: text("courses").array(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const usersRelations = relations(usersTable, ({ many }) => ({
  assignedStudents: many(coachingAssignmentsTable, { relationName: "masterCoach" }),
  assignedMasters: many(coachingAssignmentsTable, { relationName: "studentCoach" }),
}));

import { coachingAssignmentsTable } from "./coaching-assignments";
