export interface FrameworkCriterionTemplate {
  name: string;
  descriptor: string;
  weight: number;
}

export interface FrameworkTemplate {
  id: string;
  name: string;
  description: string;
  criteria: FrameworkCriterionTemplate[];
}

export const FRAMEWORKS: FrameworkTemplate[] = [
  {
    id: "teaching-quality",
    name: "Teaching Quality",
    description:
      "Classroom observation framework focused on planning, delivery, and impact on learning.",
    criteria: [
      {
        name: "Planning & Preparation",
        descriptor:
          "Lesson is sequenced with clear objectives; resources are well-prepared and matched to learners.",
        weight: 1,
      },
      {
        name: "Subject Knowledge",
        descriptor:
          "Demonstrates secure, accurate subject knowledge and addresses misconceptions confidently.",
        weight: 1,
      },
      {
        name: "Classroom Climate",
        descriptor:
          "Establishes a respectful, focused environment where learners feel safe to contribute.",
        weight: 1,
      },
      {
        name: "Questioning & Discussion",
        descriptor:
          "Uses probing questions; gives wait time; develops reasoning and academic talk.",
        weight: 1,
      },
      {
        name: "Assessment for Learning",
        descriptor:
          "Checks understanding throughout; adapts in the moment; provides actionable feedback.",
        weight: 1,
      },
      {
        name: "Impact on Learning",
        descriptor:
          "Learners can articulate progress; outcomes show measurable understanding gains.",
        weight: 1.5,
      },
    ],
  },
  {
    id: "performance-review",
    name: "Performance Review",
    description:
      "Annual or quarterly review covering execution, collaboration, and growth for individual contributors.",
    criteria: [
      {
        name: "Delivery & Execution",
        descriptor:
          "Ships high-quality work on agreed timelines; raises risks early; finishes what they start.",
        weight: 1.5,
      },
      {
        name: "Technical Craft",
        descriptor:
          "Demonstrates depth in their domain; produces work that holds up to scrutiny.",
        weight: 1,
      },
      {
        name: "Collaboration",
        descriptor:
          "Works generously across the team; gives and receives feedback well; unblocks others.",
        weight: 1,
      },
      {
        name: "Communication",
        descriptor:
          "Writes and speaks clearly; tailors message to audience; documents decisions.",
        weight: 1,
      },
      {
        name: "Ownership & Initiative",
        descriptor:
          "Identifies problems and acts without prompting; takes accountability for outcomes.",
        weight: 1,
      },
      {
        name: "Growth",
        descriptor:
          "Reflects honestly on feedback; visibly developing across the period under review.",
        weight: 0.5,
      },
    ],
  },
  {
    id: "clinical-supervision",
    name: "Clinical Supervision",
    description:
      "Structured observation of a clinical practitioner across patient care, judgement, and professionalism.",
    criteria: [
      {
        name: "Clinical Knowledge",
        descriptor:
          "Demonstrates current, evidence-based knowledge appropriate to the case complexity.",
        weight: 1,
      },
      {
        name: "Patient Assessment",
        descriptor:
          "Takes thorough history; performs accurate examination; integrates findings.",
        weight: 1,
      },
      {
        name: "Clinical Judgement",
        descriptor:
          "Forms appropriate differential; orders proportionate investigations; safe management.",
        weight: 1.5,
      },
      {
        name: "Communication with Patient",
        descriptor:
          "Empathetic, clear, checks understanding, supports shared decision-making.",
        weight: 1,
      },
      {
        name: "Professionalism",
        descriptor:
          "Punctual, respectful, maintains confidentiality, follows protocols and consent.",
        weight: 1,
      },
    ],
  },
  {
    id: "coaching-competencies",
    name: "Coaching Competencies (On-Field)",
    description:
      "On-field observation of a coach across technical craft, people skills, and session management.",
    criteria: [
      {
        name: "Clarity",
        descriptor:
          "Clearly communicates objectives, utilises tools effectively, and uses language consistent with their established game model.",
        weight: 1,
      },
      {
        name: "Adaptability",
        descriptor:
          "Manages the environment effectively, modifies sessions based on player needs, adjusts difficulty to match objectives, and uses varied restarts to challenge players.",
        weight: 1,
      },
      {
        name: "Problem-Solving",
        descriptor:
          "Communicates solutions effectively, understands the impact of decisions on outcomes, and recreates game moments to enhance player problem-solving.",
        weight: 1,
      },
      {
        name: "Organisation",
        descriptor:
          "Understands session methodologies, designs cohesive sessions, and meticulously plans all essential components, including identifying key players for unit cohesion.",
        weight: 1,
      },
      {
        name: "Time Management",
        descriptor:
          "Communicates expectations clearly, encourages independent exploration before intervention, and provides appropriate playing time considering player needs and session objectives.",
        weight: 1,
      },
      {
        name: "Self-Regulation",
        descriptor:
          "Remains composed under pressure, exemplifies their values, and aligns with the club's philosophy.",
        weight: 1,
      },
      {
        name: "Empathy",
        descriptor:
          "Creates a safe learning environment, actively seeks feedback, and allows players opportunities for practice after interventions.",
        weight: 1,
      },
      {
        name: "Compassion",
        descriptor:
          "Values player input, fosters an inclusive environment, and uses a feedforward approach in feedback.",
        weight: 1,
      },
      {
        name: "Critical Reflection",
        descriptor:
          "Understands strategic positioning for effective coaching, observes key moments during sessions, and facilitates debriefing sessions for player reflection and self-evaluation.",
        weight: 1,
      },
      {
        name: "Authenticity",
        descriptor:
          "Displays confidence in their vision, prioritises personal connections with players, and shares personal anecdotes to build rapport.",
        weight: 1,
      },
      {
        name: "Engagement",
        descriptor:
          "Engages players in understanding objectives, employs diverse coaching approaches, and creates a fun, game-like environment.",
        weight: 1,
      },
      {
        name: "Risk Management",
        descriptor:
          "Prioritises safety by assessing requirements before the session, monitoring the environment throughout, and regularly checking on players' well-being.",
        weight: 1,
      },
      {
        name: "Communication",
        descriptor:
          "Adapts communication style to suit players, motivates effectively through words and tone, and speaks confidently using clear language.",
        weight: 1,
      },
      {
        name: "Relationship-Building",
        descriptor:
          "Fosters a collaborative environment for exploring solutions and encourages active sharing and integration of knowledge during briefings.",
        weight: 1,
      },
      {
        name: "Conflict Resolution",
        descriptor:
          "Addresses player disagreements and reinforces team objectives, while also demonstrating a thorough understanding of game rules.",
        weight: 1,
      },
    ],
  },
  {
    id: "presentation-skills",
    name: "Presentation Skills",
    description:
      "Evaluation of a live or recorded presentation across structure, delivery, and audience impact.",
    criteria: [
      {
        name: "Structure & Clarity",
        descriptor:
          "Clear opening, logical flow, signposted transitions, memorable close.",
        weight: 1,
      },
      {
        name: "Content Quality",
        descriptor:
          "Substantive, accurate, appropriately sourced, calibrated to audience.",
        weight: 1,
      },
      {
        name: "Delivery & Stage Presence",
        descriptor:
          "Pace, voice, eye contact, body language, command of the room.",
        weight: 1,
      },
      {
        name: "Visual Aids",
        descriptor:
          "Slides and visuals reinforce rather than duplicate the spoken message.",
        weight: 0.5,
      },
      {
        name: "Audience Engagement",
        descriptor:
          "Reads the room; handles questions confidently; invites participation.",
        weight: 1,
      },
    ],
  },
];

import { db, customFrameworksTable, customFrameworkCriteriaTable } from "@workspace/db";
import { eq, asc } from "drizzle-orm";

export async function findFramework(id: string): Promise<FrameworkTemplate | undefined> {
  const builtin = FRAMEWORKS.find((f) => f.id === id);
  if (builtin) return builtin;
  const fw = await db.query.customFrameworksTable.findFirst({
    where: eq(customFrameworksTable.id, id),
  });
  if (!fw) return undefined;
  const criteria = await db
    .select()
    .from(customFrameworkCriteriaTable)
    .where(eq(customFrameworkCriteriaTable.frameworkId, id))
    .orderBy(asc(customFrameworkCriteriaTable.order));
  return {
    id: fw.id,
    name: fw.name,
    description: fw.description,
    criteria: criteria.map((c) => ({
      name: c.name,
      descriptor: c.descriptor,
      weight: c.weight,
    })),
  };
}

export async function listAllFrameworks(): Promise<
  Array<FrameworkTemplate & { isCustom: boolean }>
> {
  const customs = await db.query.customFrameworksTable.findMany({
    with: { criteria: true },
  });
  const customsMapped = customs.map((fw) => ({
    id: fw.id,
    name: fw.name,
    description: fw.description,
    isCustom: true,
    criteria: [...fw.criteria]
      .sort((a, b) => a.order - b.order)
      .map((c) => ({ name: c.name, descriptor: c.descriptor, weight: c.weight })),
  }));
  return [
    ...FRAMEWORKS.map((f) => ({ ...f, isCustom: false })),
    ...customsMapped,
  ];
}
