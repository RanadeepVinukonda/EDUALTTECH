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
    slug: "one-week-sprint",
    name: "One-Week Skill Sprint",
    durationWeeks: 1,
    description: "Focused 1-week crash course combining structured readings, core videos, live Q&A, and a capstone mini-project.",
    structureJson: {
      defaultCompletionRules: { ...DEFAULT_COMPLETION_RULES },
      weeks: [
        {
          weekNumber: 1,
          title: "Week 1: Core Mastery & Capstone Sprint",
          summary: "Orientation, core concepts (reading + video), practical exercise, and evaluated mini-capstone.",
          expectedHours: 6,
          modules: [
            {
              title: "Module 1: Orientation & Core Principles",
              description: "Rapid kickoff with foundational reading and instructor demo video.",
              units: [
                {
                  title: "Course Orientation & Setup",
                  description: "Goals, workspace setup, tools, and completion expectations.",
                  learningObjective: "Prepare tools and understand completion criteria.",
                  requiredContentTypes: ["INTRODUCTION"],
                  expectedMinutes: 15,
                  isMandatory: true,
                },
                {
                  title: "Core Theory & Walkthrough",
                  description: "Structured reading guide paired with recorded explanation.",
                  learningObjective: "Apply primary mental models cleanly.",
                  requiredContentTypes: ["READING", "VIDEO"],
                  expectedMinutes: 75,
                  isMandatory: true,
                },
                {
                  title: "Live Sprint Q&A",
                  description: "Interactive doubt-clearing and workflow check.",
                  learningObjective: "Unblock early setup and conceptual questions.",
                  requiredContentTypes: ["LIVE_SESSION"],
                  expectedMinutes: 45,
                  isMandatory: false,
                },
              ],
            },
            {
              title: "Module 2: Practical Build & Capstone",
              description: "Apply week 1 concepts in an evaluated project.",
              units: [
                {
                  title: "Guided Practice Exercise",
                  description: "Focused hands-on assignment before the final sprint.",
                  learningObjective: "Validate hands-on technique.",
                  requiredContentTypes: ["ASSIGNMENT"],
                  expectedMinutes: 60,
                  isMandatory: true,
                },
                {
                  title: "1-Week Sprint Capstone Project",
                  description: "Compact real-world project demonstrating core competency.",
                  learningObjective: "Deliver and document a working applied artifact.",
                  requiredContentTypes: ["PROJECT"],
                  expectedMinutes: 165,
                  isMandatory: true,
                  projectSpec: {
                    problemDomain: "Sprint Applied Practice",
                    objective: "Deliver a focused end-to-end work sample applying Week 1 methods.",
                    expectedSkills: ["Core execution", "Self-verification", "Concise documentation"],
                    complexity: "FOUNDATIONAL",
                    estimatedHours: 3,
                    deliverables: ["Completed sprint artifact", "Short summary notes"],
                    submissionRequirements: ["Deliverable link or upload", "Brief reflection"],
                    milestonesOutline: [
                      { title: "Proposal & Draft", deliverables: ["Scope summary"] },
                      { title: "Final Sprint Delivery", deliverables: ["Completed artifact"] },
                    ],
                    evaluationDimensions: [
                      { name: "Correctness & Utility", weightPct: 60, description: "Meets core brief requirements" },
                      { name: "Clarity & Finish", weightPct: 40, description: "Organized and clearly explained" },
                    ],
                    minAcceptanceConditions: "Weighted rubric score >= 60%.",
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
    slug: "three-week-applied",
    name: "Three-Week Applied Program",
    durationWeeks: 3,
    description: "Balanced 3-week track moving from foundations to intermediate practice, live review, and a capstone.",
    structureJson: {
      defaultCompletionRules: { ...DEFAULT_COMPLETION_RULES },
      weeks: [
        {
          weekNumber: 1,
          title: "Week 1: Foundations & Setup",
          summary: "Orientation, core readings, walkthrough videos, and initial live kickoff.",
          expectedHours: 6,
          modules: [
            {
              title: "Orientation & Fundamentals",
              description: "Establish core concepts and tooling.",
              units: [
                {
                  title: "Orientation & Study Plan",
                  description: "Welcome guide, prerequisites, and tools.",
                  learningObjective: "Prepare tools and commit to the 3-week cadence.",
                  requiredContentTypes: ["INTRODUCTION"],
                  expectedMinutes: 20,
                  isMandatory: true,
                },
                {
                  title: "Foundational Concepts & Demo",
                  description: "Primary reading guide + recorded walkthrough.",
                  learningObjective: "Demonstrate understanding of core principles.",
                  requiredContentTypes: ["READING", "VIDEO"],
                  expectedMinutes: 90,
                  isMandatory: true,
                },
                {
                  title: "Kickoff Live Session",
                  description: "Cohort orientation and concept Q&A.",
                  learningObjective: "Align expectations with your mentor.",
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
          title: "Week 2: Intermediate Practice & Graded Exercise",
          summary: "Deepen practical execution with structured reading, video demos, and a graded assignment.",
          expectedHours: 7,
          modules: [
            {
              title: "Intermediate Implementation",
              description: "Bridge theory and applied problem solving.",
              units: [
                {
                  title: "Intermediate Patterns & Applied Examples",
                  description: "Structured guide paired with instructor walkthrough video.",
                  learningObjective: "Execute intermediate workflows independently.",
                  requiredContentTypes: ["READING", "VIDEO"],
                  expectedMinutes: 90,
                  isMandatory: true,
                },
                {
                  title: "Week 2 Practical Assignment",
                  description: "Graded applied assignment with rubric feedback.",
                  learningObjective: "Solve a structured practical problem.",
                  requiredContentTypes: ["ASSIGNMENT"],
                  expectedMinutes: 120,
                  isMandatory: true,
                },
                {
                  title: "Doubt-Clearing Office Hours",
                  description: "Live troubleshooting ahead of capstone.",
                  learningObjective: "Resolve implementation gaps.",
                  requiredContentTypes: ["DOUBT_SESSION"],
                  expectedMinutes: 45,
                  isMandatory: false,
                },
              ],
            },
          ],
        },
        {
          weekNumber: 3,
          title: "Week 3: Capstone Project & Evaluation",
          summary: "Real-world milestone project delivered and graded against weighted criteria.",
          expectedHours: 9,
          modules: [
            {
              title: "Capstone Execution & Review",
              description: "Build, refine, and present final deliverable.",
              units: [
                {
                  title: "3-Week Capstone Project",
                  description: "Milestone-driven applied project evaluated by your mentor.",
                  learningObjective: "Deliver a portfolio-ready solution from brief to presentation.",
                  requiredContentTypes: ["PROJECT"],
                  expectedMinutes: 300,
                  isMandatory: true,
                  projectSpec: {
                    problemDomain: "Applied Domain Project",
                    objective: "Solve a multi-step realistic brief combining Weeks 1-2 concepts.",
                    expectedSkills: ["Problem scoping", "Execution", "Verification"],
                    complexity: "INTERMEDIATE",
                    estimatedHours: 5,
                    deliverables: ["Project plan", "Primary deliverable", "Walkthrough notes"],
                    submissionRequirements: ["Deliverable link or file", "Documentation"],
                    milestonesOutline: [
                      { title: "Milestone 1: Plan & Architecture", deliverables: ["Brief & plan"] },
                      { title: "Milestone 2: Final Deliverable", deliverables: ["Complete artifact + notes"] },
                    ],
                    evaluationDimensions: [
                      { name: "Technical / Domain Quality", weightPct: 50, description: "Accuracy and craft" },
                      { name: "Completeness & Execution", weightPct: 30, description: "Meets all deliverables" },
                      { name: "Clarity & Reflection", weightPct: 20, description: "Clear explanation" },
                    ],
                    minAcceptanceConditions: "All milestones accepted and weighted score >= 60%.",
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
    slug: "five-week-mastery",
    name: "Five-Week Applied Mastery Program",
    durationWeeks: 5,
    description: "Extended 5-week pathway covering foundations, intermediate builds, advanced patterns, industry clinic, and capstone.",
    structureJson: {
      defaultCompletionRules: { ...DEFAULT_COMPLETION_RULES },
      weeks: [
        {
          weekNumber: 1,
          title: "Week 1: Foundations & Orientation",
          summary: "Orientation, tools setup, and core mental models.",
          expectedHours: 6,
          modules: [
            {
              title: "Orientation & Basics",
              description: "Welcome and core terminology.",
              units: [
                {
                  title: "Course Welcome & Setup",
                  description: "Expectations, tools, and study rhythm.",
                  learningObjective: "Prepare your learning workspace.",
                  requiredContentTypes: ["INTRODUCTION"],
                  expectedMinutes: 20,
                  isMandatory: true,
                },
                {
                  title: "Foundations Reading & Video",
                  description: "Core principles and instructor explanation.",
                  learningObjective: "Understand core domain concepts.",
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
          title: "Week 2: Core Workflows & Practice",
          summary: "Core techniques and first practical assignment.",
          expectedHours: 7,
          modules: [
            {
              title: "Core Execution",
              description: "Hands-on guided practice.",
              units: [
                {
                  title: "Core Techniques Walkthrough",
                  description: "Structured reading + recorded demonstration.",
                  learningObjective: "Perform primary workflows cleanly.",
                  requiredContentTypes: ["READING", "VIDEO"],
                  expectedMinutes: 90,
                  isMandatory: true,
                },
                {
                  title: "Week 2 Graded Assignment",
                  description: "Practical task with mentor rubric review.",
                  learningObjective: "Deliver working Week 2 solution.",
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
          title: "Week 3: Intermediate Systems & Doubt Clinic",
          summary: "Intermediate patterns and live feedback.",
          expectedHours: 7,
          modules: [
            {
              title: "Intermediate Craft",
              description: "Combine core concepts into robust builds.",
              units: [
                {
                  title: "Intermediate Design & Patterns",
                  description: "Deep-dive guide and recorded demo.",
                  learningObjective: "Handle real constraints and edge cases.",
                  requiredContentTypes: ["READING", "VIDEO"],
                  expectedMinutes: 90,
                  isMandatory: true,
                },
                {
                  title: "Live Doubt & Review Clinic",
                  description: "Interactive mentor Q&A.",
                  learningObjective: "Resolve blockers before Week 4.",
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
          title: "Week 4: Advanced Topics & Applied Build",
          summary: "Advanced techniques and major graded exercise.",
          expectedHours: 8,
          modules: [
            {
              title: "Advanced Execution",
              description: "Production quality standards.",
              units: [
                {
                  title: "Advanced Standards & Optimization",
                  description: "Reading specification + instructor deep dive.",
                  learningObjective: "Apply advanced evaluation standards.",
                  requiredContentTypes: ["READING", "VIDEO"],
                  expectedMinutes: 90,
                  isMandatory: true,
                },
                {
                  title: "Week 4 Advanced Assignment",
                  description: "Pre-capstone graded assessment.",
                  learningObjective: "Build an advanced verified component.",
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
          title: "Week 5: Final Capstone Project & Defense",
          summary: "Progressive capstone milestones and final evaluation.",
          expectedHours: 10,
          modules: [
            {
              title: "Capstone Delivery",
              description: "Milestone-tracked final project.",
              units: [
                {
                  title: "5-Week Capstone Project",
                  description: "End-to-end applied capstone with progressive milestones.",
                  learningObjective: "Design, build, test, and defend a real-world solution.",
                  requiredContentTypes: ["PROJECT"],
                  expectedMinutes: 360,
                  isMandatory: true,
                  projectSpec: {
                    problemDomain: "Industry Capstone",
                    objective: "Execute a complete multi-milestone deliverable meeting industry criteria.",
                    expectedSkills: ["Research", "Implementation", "Quality verification", "Presentation"],
                    complexity: "CAPSTONE",
                    estimatedHours: 6,
                    deliverables: ["Scope doc", "Implementation", "Verification & presentation"],
                    submissionRequirements: ["Milestone deliverables", "Final artifact + link"],
                    milestonesOutline: [
                      { title: "Milestone 1: Problem & Plan", deliverables: ["Brief & design notes"] },
                      { title: "Milestone 2: Core Build", deliverables: ["Working prototype"] },
                      { title: "Milestone 3: Final Polish & Presentation", deliverables: ["Verified deliverable"] },
                    ],
                    evaluationDimensions: [
                      { name: "Requirement Coverage", weightPct: 40, description: "Addresses full problem statement" },
                      { name: "Execution Quality", weightPct: 35, description: "Craft and technical rigor" },
                      { name: "Documentation & Presentation", weightPct: 25, description: "Clear walkthrough" },
                    ],
                    minAcceptanceConditions: "All milestones accepted and weighted score >= 60%.",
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
  {
    slug: "eight-week-mastery",
    name: "Eight-Week Mastery & Capstone Program",
    durationWeeks: 8,
    description: "Structured 8-week flagship track progressing from fundamentals to advanced systems, live workshops, and a multi-milestone portfolio capstone.",
    structureJson: {
      defaultCompletionRules: { ...DEFAULT_COMPLETION_RULES },
      weeks: [
        {
          weekNumber: 1,
          title: "Week 1: Orientation & Domain Foundations",
          summary: "Course setup, mental models, and core concepts with instructor kickoff.",
          expectedHours: 6,
          modules: [
            {
              title: "Orientation & Setup",
              description: "Environment preparation and foundational theory.",
              units: [
                {
                  title: "Program Orientation & Workspace Setup",
                  description: "Roadmap overview, tooling, and weekly study expectations.",
                  learningObjective: "Prepare workspace and understand evaluation criteria.",
                  requiredContentTypes: ["INTRODUCTION"],
                  expectedMinutes: 25,
                  isMandatory: true,
                },
                {
                  title: "Foundational Concepts & Walkthrough",
                  description: "Core domain reading paired with instructor walkthrough video.",
                  learningObjective: "Explain core concepts and domain vocabulary.",
                  requiredContentTypes: ["READING", "VIDEO"],
                  expectedMinutes: 90,
                  isMandatory: true,
                },
                {
                  title: "Live Cohort Kickoff",
                  description: "Live welcome session and early question resolution.",
                  learningObjective: "Align on milestones and unblock initial setup.",
                  requiredContentTypes: ["LIVE_SESSION"],
                  expectedMinutes: 45,
                  isMandatory: false,
                },
              ],
            },
          ],
        },
        {
          weekNumber: 2,
          title: "Week 2: Core Workflows & Guided Practice",
          summary: "Master essential day-to-day workflows with hands-on exercises.",
          expectedHours: 6,
          modules: [
            {
              title: "Core Fluency",
              description: "Structured practice building foundational fluency.",
              units: [
                {
                  title: "Core Workflow Architecture",
                  description: "Deep-dive reading and recorded practical demonstration.",
                  learningObjective: "Execute standard workflows accurately.",
                  requiredContentTypes: ["READING", "VIDEO"],
                  expectedMinutes: 90,
                  isMandatory: true,
                },
                {
                  title: "Week 2 Foundations Assignment",
                  description: "First graded hands-on exercise.",
                  learningObjective: "Demonstrate clean baseline execution.",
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
          title: "Week 3: Applied Patterns & Doubt Clinic",
          summary: "Combine core concepts into realistic applied tasks and review blockers live.",
          expectedHours: 7,
          modules: [
            {
              title: "Applied Problem Solving",
              description: "Transition from isolated exercises to structured mini-builds.",
              units: [
                {
                  title: "Applied Patterns & Case Walkthroughs",
                  description: "Scenario-driven guide and video breakdown.",
                  learningObjective: "Choose the right approach for common problem constraints.",
                  requiredContentTypes: ["READING", "VIDEO"],
                  expectedMinutes: 90,
                  isMandatory: true,
                },
                {
                  title: "Week 3 Live Doubt Clinic",
                  description: "Live mentor Q&A and code/craft review.",
                  learningObjective: "Resolve conceptual gaps before mid-program modules.",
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
          title: "Week 4: Intermediate Systems & Mid-Program Check",
          summary: "Build modular multi-step solutions and pass the mid-program checkpoint.",
          expectedHours: 7,
          modules: [
            {
              title: "Intermediate Craft",
              description: "Modular composition and mid-course evaluation.",
              units: [
                {
                  title: "Intermediate Modular Design",
                  description: "Technical reading and recorded multi-part demonstration.",
                  learningObjective: "Structure multi-part work cleanly.",
                  requiredContentTypes: ["READING", "VIDEO"],
                  expectedMinutes: 95,
                  isMandatory: true,
                },
                {
                  title: "Mid-Program Practical Checkpoint",
                  description: "Cumulative Week 1-4 applied assignment.",
                  learningObjective: "Validate readiness for advanced modules.",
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
          title: "Week 5: Advanced Techniques & Edge Cases",
          summary: "Tackle performance, reliability, and advanced real-world patterns.",
          expectedHours: 8,
          modules: [
            {
              title: "Advanced Execution",
              description: "High-bar domain techniques and troubleshooting.",
              units: [
                {
                  title: "Advanced Patterns & Failure Handling",
                  description: "In-depth guide plus instructor engineering breakdown.",
                  learningObjective: "Anticipate and handle edge cases reliably.",
                  requiredContentTypes: ["READING", "VIDEO"],
                  expectedMinutes: 100,
                  isMandatory: true,
                },
                {
                  title: "Live Technique Critique Session",
                  description: "Interactive feedback on intermediate work.",
                  learningObjective: "Upgrade quality to production standards.",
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
          title: "Week 6: Industry Workflows & Production Standards",
          summary: "Apply real-world quality standards and complete pre-capstone build.",
          expectedHours: 8,
          modules: [
            {
              title: "Production Readiness",
              description: "Testing, documentation, and peer/mentor quality bars.",
              units: [
                {
                  title: "Industry Case Studies & Quality Bars",
                  description: "Real-world architecture review and annotated examples.",
                  learningObjective: "Evaluate artifacts against industry benchmarks.",
                  requiredContentTypes: ["READING", "VIDEO"],
                  expectedMinutes: 90,
                  isMandatory: true,
                },
                {
                  title: "Week 6 Pre-Capstone Build",
                  description: "Graded applied challenge simulating real constraints.",
                  learningObjective: "Deliver tested, documented pre-capstone work.",
                  requiredContentTypes: ["ASSIGNMENT"],
                  expectedMinutes: 150,
                  isMandatory: true,
                },
              ],
            },
          ],
        },
        {
          weekNumber: 7,
          title: "Week 7: Capstone Planning & Build Sprint",
          summary: "Scope the final capstone project, lock milestones, and complete core implementation.",
          expectedHours: 9,
          modules: [
            {
              title: "Capstone Architecture & Sprint",
              description: "Guided scoping and mid-sprint check-in.",
              units: [
                {
                  title: "Capstone Brief, Architecture & Milestones",
                  description: "How to scope, structure, and verify a portfolio-ready capstone.",
                  learningObjective: "Finalize capstone plan and core implementation skeleton.",
                  requiredContentTypes: ["READING", "VIDEO"],
                  expectedMinutes: 75,
                  isMandatory: true,
                },
                {
                  title: "Live Capstone Sprint Review",
                  description: "Interactive milestone critique and unblocking with mentor.",
                  learningObjective: "Validate core build progress before final submission.",
                  requiredContentTypes: ["DOUBT_SESSION"],
                  expectedMinutes: 60,
                  isMandatory: false,
                },
              ],
            },
          ],
        },
        {
          weekNumber: 8,
          title: "Week 8: Final Capstone Delivery & Portfolio Defense",
          summary: "Polish, verify, document, and present your evaluated 8-week capstone project.",
          expectedHours: 10,
          modules: [
            {
              title: "Capstone Completion & Evaluation",
              description: "End-to-end capstone submission reviewed against weighted rubric.",
              units: [
                {
                  title: "Eight-Week Flagship Capstone Project",
                  description: "Four-milestone portfolio capstone project evaluated on weighted rubric criteria.",
                  learningObjective: "Deliver, verify, document, and present an industry-grade capstone.",
                  requiredContentTypes: ["PROJECT"],
                  expectedMinutes: 480,
                  isMandatory: true,
                  projectSpec: {
                    problemDomain: "Flagship Portfolio Capstone",
                    objective: "Research, architect, build, test, and present a comprehensive real-world solution.",
                    expectedSkills: ["Research & scoping", "Architecture", "Implementation", "Verification", "Stakeholder presentation"],
                    complexity: "CAPSTONE",
                    estimatedHours: 8,
                    deliverables: ["Problem & architecture brief", "Core working build", "Verification & QA notes", "Final demo & documentation"],
                    submissionRequirements: ["Milestone submissions", "Final repository / artifact link & walkthrough"],
                    milestonesOutline: [
                      { title: "Milestone 1: Brief & Architecture", deliverables: ["Scope doc & design"] },
                      { title: "Milestone 2: Core Implementation", deliverables: ["Working core build"] },
                      { title: "Milestone 3: Verification & Polish", deliverables: ["QA checklist & improvements"] },
                      { title: "Milestone 4: Final Delivery & Presentation", deliverables: ["Final portfolio submission"] },
                    ],
                    evaluationDimensions: [
                      { name: "Problem Framing & Architecture", weightPct: 20, description: "Clear scope and sound structure" },
                      { name: "Execution & Craft", weightPct: 40, description: "Quality, completeness, and reliability" },
                      { name: "Testing & Iteration", weightPct: 20, description: "Evidence of verification and edge-case handling" },
                      { name: "Documentation & Demo", weightPct: 20, description: "Clear presentation and handover notes" },
                    ],
                    minAcceptanceConditions: "All required milestones accepted and weighted rubric score >= 65%.",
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

/** Ensures all 7 built-in program templates (1, 2, 3, 4, 5, 6, and 8 weeks) exist in PostgreSQL idempotently. */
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
