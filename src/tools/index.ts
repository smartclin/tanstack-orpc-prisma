// Export all tools

import { interpretLabResultsToolDef } from "./lab.tools";
import {
  analyzeGrowthPatternsToolDef,
  assessDevelopmentalMilestonesToolDef,
  getPatientMedicalSummaryToolDef,
  prescribeWithSafetyCheckToolDef,
  searchMedicalKnowledgeToolDef
} from "./patient.tool";

export * from "./lab.tools";

// Create a registry of all tools for the AI system
export const allTools = {
  getPatientMedicalSummary: getPatientMedicalSummaryToolDef,
  assessDevelopmentalMilestones: assessDevelopmentalMilestonesToolDef,
  analyzeGrowthPatterns: analyzeGrowthPatternsToolDef,
  searchMedicalKnowledge: searchMedicalKnowledgeToolDef,
  prescribeWithSafetyCheck: prescribeWithSafetyCheckToolDef,
  interpretLabResults: interpretLabResultsToolDef
};
