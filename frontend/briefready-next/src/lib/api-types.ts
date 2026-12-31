export interface QuoteEvidence { quote: string; status: "exact" | "normalized_match" | "unverified"; start_offset: number | null; end_offset: number | null }
export interface AnalysisResult {
  original_text: string;
  project_categories: string[];
  requirements: { title: string; description: string; category: string; status: "explicit" | "inferred"; priority: "critical" | "important" | "optional"; evidence: QuoteEvidence[] }[];
  ambiguities: { phrase: string; explanation: string; decision_needed: string; suggested_question: string; evidence: QuoteEvidence }[];
  missing_information: { field_name: string; explanation: string; importance: "critical" | "important" | "optional"; suggested_question: string }[];
  contradictions: { explanation: string; severity: "high" | "medium" | "low"; evidence_a: QuoteEvidence; evidence_b: QuoteEvidence }[];
  questions: { question_text: string; priority: "critical" | "important" | "optional"; related_finding_type: "ambiguity" | "missing_information" | "contradiction" | "requirement" }[];
}
