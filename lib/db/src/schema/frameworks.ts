import { pgTable, text, integer, real, timestamp, varchar } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

export const customFrameworksTable = pgTable("custom_frameworks", {
  id: varchar("id", { length: 32 }).primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  role: text("role").notNull().default(""),
  gradingLevels: text("grading_levels").notNull().default("[]"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const customFrameworkCriteriaTable = pgTable("custom_framework_criteria", {
  id: varchar("id", { length: 32 }).primaryKey(),
  frameworkId: varchar("framework_id", { length: 32 })
    .notNull()
    .references(() => customFrameworksTable.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  skill: text("skill").notNull().default(""),
  descriptor: text("descriptor").notNull().default(""),
  weight: real("weight").notNull().default(1),
  order: integer("order").notNull().default(0),
});

export const customFrameworksRelations = relations(customFrameworksTable, ({ many }) => ({
  criteria: many(customFrameworkCriteriaTable),
}));

export const customFrameworkCriteriaRelations = relations(
  customFrameworkCriteriaTable,
  ({ one }) => ({
    framework: one(customFrameworksTable, {
      fields: [customFrameworkCriteriaTable.frameworkId],
      references: [customFrameworksTable.id],
    }),
  }),
);
