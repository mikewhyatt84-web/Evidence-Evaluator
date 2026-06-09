import { pgTable, text, integer, real, timestamp, varchar } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

export const assessmentsTable = pgTable("assessments", {
  id: varchar("id", { length: 32 }).primaryKey(),
  ownerId: text("owner_id"),
  subjectEmail: text("subject_email"),
  subjectName: text("subject_name").notNull(),
  subjectRole: text("subject_role").notNull().default(""),
  evaluatorName: text("evaluator_name").notNull(),
  frameworkId: text("framework_id").notNull(),
  frameworkName: text("framework_name").notNull(),
  status: varchar("status", { length: 16 }).notNull().default("draft"),
  date: text("date").notNull(),
  context: text("context").notNull().default(""),
  course: text("course").notNull().default(""),
  province: text("province").notNull().default(""),
  overallGrade: varchar("overall_grade", { length: 32 }),
  gradingLevels: text("grading_levels").notNull().default("[]"),
  strengths: text("strengths").notNull().default(""),
  areasForImprovement: text("areas_for_improvement").notNull().default(""),
  overallFeedback: text("overall_feedback").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const criteriaTable = pgTable("criteria", {
  id: varchar("id", { length: 32 }).primaryKey(),
  assessmentId: varchar("assessment_id", { length: 32 })
    .notNull()
    .references(() => assessmentsTable.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  skill: text("skill").notNull().default(""),
  descriptor: text("descriptor").notNull().default(""),
  evidence: text("evidence").notNull().default(""),
  grade: varchar("grade", { length: 32 }),
  feedback: text("feedback").notNull().default(""),
  weight: real("weight").notNull().default(1),
  order: integer("order").notNull().default(0),
});

export const assessmentsRelations = relations(assessmentsTable, ({ many }) => ({
  criteria: many(criteriaTable),
}));

export const criteriaRelations = relations(criteriaTable, ({ one }) => ({
  assessment: one(assessmentsTable, {
    fields: [criteriaTable.assessmentId],
    references: [assessmentsTable.id],
  }),
}));
