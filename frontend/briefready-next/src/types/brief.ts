export type VerifiedStatus = "exact" | "normalized_match" | "unverified";

export interface QuoteEvidence {
  quote: string;
  status: VerifiedStatus;
  start_offset: number | null;
  end_offset: number | null;
}

export interface Requirement {
  title: string;
  description: string;
  category: string;
  status: "explicit" | "inferred";
  priority: "critical" | "important" | "optional";
  evidence: QuoteEvidence[];
}

export interface Ambiguity {
  phrase: string;
  explanation: string;
  decision_needed: string;
  suggested_question: string;
  evidence: QuoteEvidence;
}

export interface MissingInfo {
  field_name: string;
  explanation: string;
  importance: "critical" | "important" | "optional";
  suggested_question: string;
}

export interface Contradiction {
  explanation: string;
  severity: "high" | "medium" | "low";
  evidence_a: QuoteEvidence;
  evidence_b: QuoteEvidence;
}

export interface Question {
  question_text: string;
  priority: "critical" | "important" | "optional";
  related_finding_type: "ambiguity" | "missing_information" | "contradiction" | "requirement";
}

export interface AnalysisResult {
  original_text: string;
  project_categories: string[];
  requirements: Requirement[];
  ambiguities: Ambiguity[];
  missing_information: MissingInfo[];
  contradictions: Contradiction[];
  questions: Question[];
}