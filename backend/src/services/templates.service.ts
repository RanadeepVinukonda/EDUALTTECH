import { prisma } from "../lib/prisma.js";
import type { UnitContentType } from "@prisma/client";

export interface TemplateUnitSpec {
  title: string;
  description: string;
  learningObjective: string;
  requiredContentTypes: UnitContentType[];
  expectedMinutes: number;
  isMandatory: boolean;
  projectSpec?: {
    problemDomain: string;
    objective: string;
    expectedSkills: string[];
    complexity: "FOUNDATIONAL" | "INTERMEDIATE" | "ADVANCED" | "CAPSTONE";
    estimatedHours: number;
    deliverables: string[];
    submissionRequirements: string[];
    milestonesOutline: Array<{ title: string; deliverables: string[] }>;
    evaluationDimensions: Array<{ name: string; weightPct: number; description: string }>;
    minAcceptanceConditions: string;
  };
}

export interface TemplateModuleSpec {
  title: string;
  description: string;
  units: TemplateUnitSpec[];
}

export interface TemplateWeekSpec {
  weekNumber: number;
  title: string;
  summary: string;
  expectedHours: number;
  modules: TemplateModuleSpec[];
}

export interface CompletionRulesConfig {
  requireAllMandatoryLessons: boolean;
  minVideoWatchPct: number;
  requireRequiredAssignmentsSubmitted: boolean;
  minAssignmentAveragePct: number;
  requireAllRequiredMilestonesAccepted: boolean;
  requireFinalProjectAccepted: boolean;
  minLiveAttendancePct: number;
}

export const DEFAULT_COMPLETION_RULES: CompletionRulesConfig = {
  requireAllMandatoryLessons: true,
  minVideoWatchPct: 80,
  requireRequiredAssignmentsSubmitted: true,
  minAssignmentAveragePct: 60,
  requireAllRequiredMilestonesAccepted: true,
  requireFinalProjectAccepted: true,
  minLiveAttendancePct: 0,
};

export interface BuiltInTemplateDefinition {
  slug: string;
  name: string;
  durationWeeks: number;
  description: string;
  structureJson: {
    weeks: TemplateWeekSpec[];
    defaultCompletionRules: CompletionRulesConfig;
  };
}

export const BUILT_IN_TEMPLATES: BuiltInTemplateDefinition[] = [
  {
    slug: "two-week-intensive",
    name: "Two-Week Intensive Program",
    durationWeeks: 2,
    description: "Rapid, focused skill development culminating in a practical evaluated project.",
    structureJson: {
      defaultCompletionRules: { ...DEFAULT_COMPLETION_RULES },
      weeks: [
        {
          weekNumber: 1,
          title: "Week 1: Foundations & Guided Practice",
          summary: "Orientation, foundational principles, guided walkthrough, and first applied exercise.",
          expectedHours: 6,
          modules: [
            {
              title: "Orientation & Foundational Concepts",
              description: "Set expectations and build mental models.",
              units: [
                {
                  title: "Course Orientation & Roadmap",
                  description: "Overview, prerequisites, required tools, and how to succeed.",
                  learningObjective: "Understand course goals, workspace setup, and completion rules.",
                  requiredContentTypes: ["INTRODUCTION"],
                  expectedMinutes: 20,
                  isMandatory: true,
                },
                {
                  title: "Core Conceptual Foundations",
                  description: "Primary lesson reading and instructor explanation video.",
                  learningObjective: "Explain core terminology and principles cleanly.",
                  requiredContentTypes: ["READING", "VIDEO"],
                  expectedMinutes: 60,
                  isMandatory: true,
                },
              ],
            },
            {
              title: "Guided Learning & Practical Exercise",
              description: "Move from concepts into hands-on execution.",
              units: [
                {
                  title: "Live Kickoff & Doubt Clinic",
                  description: "Interactive cohort orientation and concept Q&A.",
                  learningObjective: "Clarify setup blockers and early misconceptions.",
                  requiredContentTypes: ["LIVE_SESSION"],
                  expectedMinutes: 60,
                  isMandatory: false,
                },
                {
                  title: "Applied Week 1 Exercise",
                  description: "Hands-on practice task validating Week 1 skills.",
                  learningObjective: "Produce a working foundational artifact.",
                  requiredContentTypes: ["ASSIGNMENT"],
                  expectedMinutes: 90,
                  isMandatory: true,
                },
              ],
            },
          ],
        },
        {
          weekNumber: 2,
          title: "Week 2: Intermediate Application & Final Project",
          summary: "Intermediate workflows, real-world execution, final project delivery, and mentor review.",
          expectedHours: 8,
          modules: [
            {
              title: "Intermediate Techniques & Application",
              description: "Deepen technique and prepare for project execution.",
              units: [
                {
                  title: "Intermediate Methods & Case Patterns",
                  description: "Detailed guide plus mentor walkthrough.",
                  learningObjective: "Apply intermediate patterns to practical constraints.",
                  requiredContentTypes: ["READING", "VIDEO"],
                  expectedMinutes: 75,
                  isMandatory: true,
                },
                {
                  title: "Pre-Submission Doubt Session",
                  description: "Live troubleshooting before project delivery.",
                  learningObjective: "Resolve implementation edge cases.",
                  requiredContentTypes: ["DOUBT_SESSION"],
                  expectedMinutes: 45,
                  isMandatory: false,
                },
              ],
            },
            {
              title: "Final Project & Evaluation",
              description: "End-to-end applied project evaluated against rubric criteria.",
              units: [
                {
                  title: "Applied Capstone Project",
                  description: "Milestone-driven final deliverable demonstrating competence.",
                  learningObjective: "Design, build, document, and present an evaluated project.",
                  requiredContentTypes: ["PROJECT"],
                  expectedMinutes: 240,
                  isMandatory: true,
                  projectSpec: {
                    problemDomain: "Applied Domain Practice",
                    objective: "Solve a realistic end-to-end brief using concepts mastered in Weeks 1-2.",
                    expectedSkills: ["Problem formulation", "Structured execution", "Quality verification"],
                    complexity: "CAPSTONE",
                    estimatedHours: 4,
                    deliverables: ["Primary artifact / work product", "Brief reflection or walkthrough"],
                    submissionRequirements: ["Summary notes", "Primary file, URL, or demonstration link"],
                    milestonesOutline: [
                      { title: "Proposal & Scope", deliverables: ["Problem brief", "Plan of work"] },
                      { title: "Final Delivery", deliverables: ["Complete artifact", "Walkthrough notes"] },
                    ],
                    evaluationDimensions: [
                      { name: "Correctness & Quality", weightPct: 50, description: "Meets functional/quality brief" },
                      { name: "Clarity & Documentation", weightPct: 30, description: "Clear structure and presentation" },
                      { name: "Independent Problem Solving", weightPct: 20, description: "Handles edge cases cleanly" },
                    ],
                    minAcceptanceConditions: "Weighted rubric score >= 60% with all mandatory deliverables attached.",
                  },
                },
              ],
            },
          ],
        },
      ],
    },
  },
  {
    slug: "four-week-professional",
    name: "Four-Week Professional Program",
    durationWeeks: 4,
    description: "Structured professional program with foundations, guided practice, an intermediate build, and a capstone.",
    structureJson: {
      defaultCompletionRules: { ...DEFAULT_COMPLETION_RULES },
      weeks: [
        {
          weekNumber: 1,
          title: "Week 1: Foundations & Core Mental Models",
          summary: "Orientation, core foundations, and setup.",
          expectedHours: 6,
          modules: [
            {
              title: "Orientation & Foundations",
              description: "Introduction and core concepts.",
              units: [
                {
                  title: "Program Orientation & Workspace Setup",
                  description: "Introductory overview, expectations, and tools.",
                  learningObjective: "Prepare tools and navigate the 4-week roadmap.",
                  requiredContentTypes: ["INTRODUCTION"],
                  expectedMinutes: 25,
                  isMandatory: true,
                },
                {
                  title: "Core Concepts & Architecture",
                  description: "Foundational reading and recorded explanation.",
                  learningObjective: "Articulate fundamental domain principles.",
                  requiredContentTypes: ["READING", "VIDEO"],
                  expectedMinutes: 90,
                  isMandatory: true,
                },
                {
                  title: "Cohort Onboarding Live Session",
                  description: "Live welcome, roadmap walkthrough, and Q&A.",
                  learningObjective: "Align with mentor expectations.",
                  requiredContentTypes: ["LIVE_SESSION"],
                  expectedMinutes: 60,
                  isMandatory: false,
                },
              ],
            },
          ],
        },
        {
          weekNumber: 2,
          title: "Week 2: Intermediate Concepts & Practical Assignment",
          summary: "Guided exercises and first graded assignment.",
          expectedHours: 7,
          modules: [
            {
              title: "Applied Intermediate Skills",
              description: "Deep dive with worked examples.",
              units: [
                {
                  title: "Intermediate Techniques & Guided Walkthrough",
                  description: "Structured reading and recorded step-by-step demo.",
                  learningObjective: "Implement core workflows reliably.",
                  requiredContentTypes: ["READING", "VIDEO"],
                  expectedMinutes: 90,
                  isMandatory: true,
                },
                {
                  title: "Week 2 Practical Assignment",
                  description: "Graded practical assignment with rubric feedback.",
                  learningObjective: "Solve a realistic structured problem independently.",
                  requiredContentTypes: ["ASSIGNMENT"],
                  expectedMinutes: 120,
                  isMandatory: true,
                },
              ],
            },
          ],
        },
        {
          weekNumber: 3,
          title: "Week 3: Advanced Implementation & Intermediate Project",
          summary: "Advanced concepts and milestone-based intermediate project.",
          expectedHours: 8,
          modules: [
            {
              title: "Advanced Workflows & Checkpoint",
              description: "Tackle real-world complexity and review doubts.",
              units: [
                {
                  title: "Advanced Patterns & Trade-offs",
                  description: "In-depth lesson materials on trade-offs and standards.",
                  learningObjective: "Evaluate alternative approaches using professional criteria.",
                  requiredContentTypes: ["READING", "VIDEO"],
                  expectedMinutes: 90,
                  isMandatory: true,
                },
                {
                  title: "Doubt Clearing & Design Review Clinic",
                  description: "Live office hours for intermediate build blockers.",
                  learningObjective: "Validate intermediate architecture before capstone.",
                  requiredContentTypes: ["DOUBT_SESSION"],
                  expectedMinutes: 60,
                  isMandatory: false,
                },
                {
                  title: "Applied Practice Assignment",
                  description: "Focused advanced implementation drill.",
                  learningObjective: "Produce production-grade solution components.",
                  requiredContentTypes: ["ASSIGNMENT"],
                  expectedMinutes: 120,
                  isMandatory: true,
                },
              ],
            },
          ],
        },
        {
          weekNumber: 4,
          title: "Week 4: Real-World Capstone & Evaluation",
          summary: "Full milestone capstone project and rubric evaluation.",
          expectedHours: 10,
          modules: [
            {
              title: "Final Capstone Execution & Review",
              description: "Deliver a portfolio-ready capstone project.",
              units: [
                {
                  title: "Professional Capstone Project",
                  description: "Multi-milestone professional project assessed by mentor rubric.",
                  learningObjective: "Deliver a complete, documented, industry-aligned project.",
                  requiredContentTypes: ["PROJECT"],
                  expectedMinutes: 360,
                  isMandatory: true,
                  projectSpec: {
                    problemDomain: "Industry Capstone Brief",
                    objective: "Execute a multi-stage real-world project from research through verified delivery.",
                    expectedSkills: ["Research & scoping", "End-to-end execution", "Testing & presentation"],
                    complexity: "CAPSTONE",
                    estimatedHours: 6,
                    deliverables: ["Research brief", "Working implementation", "Final report or demonstration"],
                    submissionRequirements: ["Deliverable artifacts", "Documentation / demo link"],
                    milestonesOutline: [
                      { title: "Milestone 1: Research & Problem Definition", deliverables: ["Scope doc", "Requirements"] },
                      { title: "Milestone 2: Initial Implementation", deliverables: ["Working draft / prototype"] },
                      { title: "Milestone 3: Final Polish & Presentation", deliverables: ["Verified deliverable", "Demo notes"] },
                    ],
                    evaluationDimensions: [
                      { name: "Requirement Fulfilment", weightPct: 40, description: "Covers all functional & domain goals" },
                      { name: "Execution Quality", weightPct: 35, description: "Clean structure, reliability, craft" },
                      { name: "Documentation & Defense", weightPct: 25, description: "Clear explanation of choices and outcomes" },
                    ],
                    minAcceptanceConditions: "All required milestones accepted and final weighted score >= 60%.",
                  },
                },
                {
                  title: "Capstone Presentation & Review Session",
                  description: "Live mentor critique and cohort showcase.",
                  learningObjective: "Present decisions and incorporate professional feedback.",
                  requiredContentTypes: ["LIVE_SESSION"],
                  expectedMinutes: 60,
                  isMandatory: false,
                },
              ],
            },
          ],
        },
      ],
    },
  },
  {
    slug: "six-week-comprehensive",
    name: "Six-Week Comprehensive Program",
    durationWeeks: 6,
    description: "Deep mastery and portfolio program from foundations through industry-grade execution and capstone evaluation.",
    structureJson: {
      defaultCompletionRules: { ...DEFAULT_COMPLETION_RULES },
      weeks: [
        {
          weekNumber: 1,
          title: "Week 1: Foundations & Domain Landscape",
          summary: "Orientation, core principles, and baseline skills.",
          expectedHours: 6,
          modules: [
            {
              title: "Orientation & Core Foundations",
              description: "Set up workspace and foundational mental models.",
              units: [
                {
                  title: "Welcome & Course Orientation",
                  description: "Syllabus walkthrough, tools, and study rhythm.",
                  learningObjective: "Set up environment and commit to weekly cadence.",
                  requiredContentTypes: ["INTRODUCTION"],
                  expectedMinutes: 25,
                  isMandatory: true,
                },
                {
                  title: "Foundational Principles",
                  description: "Reading + core overview video.",
                  learningObjective: "Grasp foundational vocabulary and principles.",
                  requiredContentTypes: ["READING", "VIDEO"],
                  expectedMinutes: 90,
                  isMandatory: true,
                },
              ],
            },
          ],
        },
        {
          weekNumber: 2,
          title: "Week 2: Core Concepts & Methodologies",
          summary: "Core workflows and applied comprehension.",
          expectedHours: 7,
          modules: [
            {
              title: "Core Practice",
              description: "Build fluency on core techniques.",
              units: [
                {
                  title: "Core Workflow Deep Dive",
                  description: "Comprehensive guide + recorded demonstration.",
                  learningObjective: "Perform primary workflows independently.",
                  requiredContentTypes: ["READING", "VIDEO"],
                  expectedMinutes: 90,
                  isMandatory: true,
                },
                {
                  title: "Week 2 Core Exercise",
                  description: "First graded assignment.",
                  learningObjective: "Verify core execution accuracy.",
                  requiredContentTypes: ["ASSIGNMENT"],
                  expectedMinutes: 90,
                  isMandatory: true,
                },
              ],
            },
          ],
        },
        {
          weekNumber: 3,
          title: "Week 3: Intermediate Skills & Live Clinic",
          summary: "Intermediate topics, edge cases, and live Q&A.",
          expectedHours: 7,
          modules: [
            {
              title: "Intermediate Workflows",
              description: "Expand scope and combine concepts.",
              units: [
                {
                  title: "Intermediate Architecture & Patterns",
                  description: "Case-based reading + video walkthrough.",
                  learningObjective: "Combine concepts into cohesive mini-solutions.",
                  requiredContentTypes: ["READING", "VIDEO"],
                  expectedMinutes: 90,
                  isMandatory: true,
                },
                {
                  title: "Week 3 Doubt Clinic",
                  description: "Live doubt resolution and feedback.",
                  learningObjective: "Resolve intermediate bottlenecks.",
                  requiredContentTypes: ["DOUBT_SESSION"],
                  expectedMinutes: 60,
                  isMandatory: false,
                },
              ],
            },
          ],
        },
        {
          weekNumber: 4,
          title: "Week 4: Advanced Implementation",
          summary: "Master advanced workflows and graded build.",
          expectedHours: 8,
          modules: [
            {
              title: "Advanced Practice",
              description: "High-standard execution.",
              units: [
                {
                  title: "Advanced Implementation Techniques",
                  description: "Technical specification reading + video.",
                  learningObjective: "Apply advanced techniques cleanly under constraints.",
                  requiredContentTypes: ["READING", "VIDEO"],
                  expectedMinutes: 100,
                  isMandatory: true,
                },
                {
                  title: "Week 4 Advanced Assignment",
                  description: "Graded assignment assessing advanced capability.",
                  learningObjective: "Build and defend an advanced implementation.",
                  requiredContentTypes: ["ASSIGNMENT"],
                  expectedMinutes: 120,
                  isMandatory: true,
                },
              ],
            },
          ],
        },
        {
          weekNumber: 5,
          title: "Week 5: Industry-Oriented Practical Work",
          summary: "Bridge theory to domain standards and launch capstone discovery.",
          expectedHours: 8,
          modules: [
            {
              title: "Industry Standards & Discovery",
              description: "Prepare real-world project foundations.",
              units: [
                {
                  title: "Industry Standards, Reviews & Case Studies",
                  description: "Real-world standards and post-mortems.",
                  learningObjective: "Evaluate work using industry review criteria.",
                  requiredContentTypes: ["READING", "VIDEO"],
                  expectedMinutes: 90,
                  isMandatory: true,
                },
                {
                  title: "Live Project Workshop",
                  description: "Interactive scoping & architecture check-in.",
                  learningObjective: "Finalize capstone brief and milestone plan.",
                  requiredContentTypes: ["LIVE_SESSION"],
                  expectedMinutes: 60,
                  isMandatory: false,
                },
              ],
            },
          ],
        },
        {
          weekNumber: 6,
          title: "Week 6: Capstone Project & Portfolio Evaluation",
          summary: "Comprehensive multi-milestone capstone and certification review.",
          expectedHours: 10,
          modules: [
            {
              title: "Portfolio Capstone",
              description: "Full end-to-end capstone build and evaluation.",
              units: [
                {
                  title: "Comprehensive Capstone Project",
                  description: "Four-milestone portfolio project evaluated by weighted rubric.",
                  learningObjective: "Demonstrate end-to-end mastery through an evaluated portfolio piece.",
                  requiredContentTypes: ["PROJECT"],
                  expectedMinutes: 420,
                  isMandatory: true,
                  projectSpec: {
                    problemDomain: "Comprehensive Portfolio Capstone",
                    objective: "Research, design, execute, verify, and present a realistic multi-milestone project.",
                    expectedSkills: ["Research", "Architecture & planning", "Execution", "Quality assurance", "Communication"],
                    complexity: "CAPSTONE",
                    estimatedHours: 7,
                    deliverables: ["Problem definition", "Initial prototype", "Test/verification log", "Final delivery & presentation"],
                    submissionRequirements: ["Milestone deliverables", "Final summary + proof/demo"],
                    milestonesOutline: [
                      { title: "Milestone 1: Research & Problem Definition", deliverables: ["Brief & goals"] },
                      { title: "Milestone 2: Core Build", deliverables: ["Working version 1"] },
                      { title: "Milestone 3: Testing & Refinement", deliverables: ["Review log & refinements"] },
                      { title: "Milestone 4: Final Deliverables & Presentation", deliverables: ["Final portfolio submission"] },
                    ],
                    evaluationDimensions: [
                      { name: "Problem Framing & Research", weightPct: 20, description: "Clarity of brief and scope" },
                      { name: "Technical / Craft Execution", weightPct: 40, description: "Quality and robustness of deliverables" },
                      { name: "Verification & Iteration", weightPct: 20, description: "Evidence of testing and improvement" },
                      { name: "Documentation & Presentation", weightPct: 20, description: "Clarity for external stakeholders" },
                    ],
                    minAcceptanceConditions: "All required milestones accepted and final weighted score >= 65%.",
                  },
                },
              ],
            },
          ],
        },
      ],
    },
  },
];

/** Ensures the 3 built-in program templates exist in PostgreSQL idempotently. */
export async function ensureSystemTemplates(): Promise<void> {
  for (const tpl of BUILT_IN_TEMPLATES) {
    await prisma.courseTemplate.upsert({
      where: { slug: tpl.slug },
      update: {
        name: tpl.name,
        description: tpl.description,
        durationWeeks: tpl.durationWeeks,
        isSystem: true,
        structureJson: tpl.structureJson as never,
      },
      create: {
        slug: tpl.slug,
        name: tpl.name,
        description: tpl.description,
        durationWeeks: tpl.durationWeeks,
        isSystem: true,
        structureJson: tpl.structureJson as never,
      },
    });
  }
}
