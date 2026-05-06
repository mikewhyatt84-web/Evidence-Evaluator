import { pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { usersTable } from "./users";

export const coachingAssignmentsTable = pgTable("coaching_assignments", {
  id: text("id").primaryKey(),
  masterCoachId: text("master_coach_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  studentCoachId: text("student_coach_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const coachingAssignmentsRelations = relations(
  coachingAssignmentsTable,
  ({ one }) => ({
    masterCoach: one(usersTable, {
      fields: [coachingAssignmentsTable.masterCoachId],
      references: [usersTable.id],
      relationName: "masterCoach",
    }),
    studentCoach: one(usersTable, {
      fields: [coachingAssignmentsTable.studentCoachId],
      references: [usersTable.id],
      relationName: "studentCoach",
    }),
  }),
);
