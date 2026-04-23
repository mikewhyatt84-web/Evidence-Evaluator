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

export function findFramework(id: string): FrameworkTemplate | undefined {
  return FRAMEWORKS.find((f) => f.id === id);
}
