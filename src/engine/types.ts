export type ContractType = 'rent' | 'employment' | 'sale' | 'promissory' | 'general';

export type Severity = 'high' | 'medium' | 'info';

export interface Finding {
  id: string;
  title: string;
  severity: Severity;
  matchedText?: string;
  explanation: string;
  suggestion: string;
  legalNote?: string;
  source: 'offline' | 'gemini';
}

export interface MissingClause {
  id: string;
  title: string;
  why: string;
  suggestion: string;
}

export interface AnalysisResult {
  contractType: ContractType;
  riskScore: number;
  riskLevel: 'low' | 'medium' | 'high';
  summary: string;
  /** The offline engine found nothing that looks like a contract, so the risk score is meaningless. */
  notAContract: boolean;
  findings: Finding[];
  missingClauses: MissingClause[];
  engineUsed: 'offline' | 'hybrid';
}
