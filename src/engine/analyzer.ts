import { MISSING_CLAUSE_CHECKS, RULES, detectContractType, looksLikeContract, normalizePersian } from './rules.ts';
import type { AnalysisResult, ContractType, Finding, MissingClause } from './types.ts';

const SEVERITY_ORDER = {
  high: 0,
  medium: 1,
  info: 2,
} as const;

export const CONTRACT_TYPE_LABELS: Record<ContractType, string> = {
  rent: 'اجاره‌نامه',
  employment: 'قرارداد کار و همکاری',
  sale: 'مبایعه‌نامه / قولنامه',
  promissory: 'سفته و تضامین',
  general: 'قرارداد عمومی',
};

function extractSnippet(normalizedText: string, match: RegExpMatchArray): string {
  const index = match.index ?? 0;
  const start = Math.max(0, index - 18);
  const end = Math.min(normalizedText.length, index + match[0].length + 24);
  const prefix = start > 0 ? '...' : '';
  const suffix = end < normalizedText.length ? '...' : '';
  return `${prefix}${normalizedText.slice(start, end).trim()}${suffix}`;
}

export function calculateRiskScore(findings: Finding[], missingClauses: MissingClause[]): number {
  let score = 0;
  for (const finding of findings) {
    if (finding.severity === 'high') score += 22;
    else if (finding.severity === 'medium') score += 12;
    else score += 4;
  }
  score += missingClauses.length * 8;
  return Math.min(100, score);
}

export function getRiskLevel(score: number): 'low' | 'medium' | 'high' {
  if (score >= 55) return 'high';
  if (score >= 25) return 'medium';
  return 'low';
}

export function buildSummary(
  contractType: ContractType,
  riskLevel: 'low' | 'medium' | 'high',
  findings: Finding[],
  missingClauses: MissingClause[],
): string {
  const label = CONTRACT_TYPE_LABELS[contractType];
  const highCount = findings.filter((f) => f.severity === 'high').length;
  const mediumCount = findings.filter((f) => f.severity === 'medium').length;

  if (findings.length === 0 && missingClauses.length === 0) {
    return `در بررسی اولیه این ${label} با موتور آفلاین، بند پرخطر رایجی شناسایی نشد. با این حال پیش از امضا حتماً هویت طرفین، مبالغ و تاریخ‌ها را دوباره کنترل کنید.`;
  }

  const levelText =
    riskLevel === 'high'
      ? 'ریسک بالا دارد و امضای آن با متن فعلی توصیه نمی‌شود'
      : riskLevel === 'medium'
        ? 'نیازمند اصلاح چند بند پیش از امضا است'
        : 'وضعیت نسبتاً متعادلی دارد اما نکات تکمیلی زیر را بررسی کنید';

  return `این ${label} ${levelText}. در مجموع ${highCount} بند پرخطر، ${mediumCount} مورد نیازمند توجه و ${missingClauses.length} بند حفاظتی جاافتاده شناسایی شد.`;
}

export function analyzeOffline(
  text: string,
  selectedType: ContractType | 'auto' = 'auto',
): AnalysisResult {
  const normalized = normalizePersian(text);
  const contractType: ContractType =
    selectedType === 'auto' ? detectContractType(normalized) : selectedType;

  const findings: Finding[] = [];
  const seenRuleIds = new Set<string>();

  for (const rule of RULES) {
    if (seenRuleIds.has(rule.id)) continue;
    if (!rule.types.includes(contractType) && contractType !== 'general') {
      continue;
    }

    for (const pattern of rule.patterns) {
      const match = normalized.match(pattern);
      if (match) {
        seenRuleIds.add(rule.id);
        findings.push({
          id: rule.id,
          title: rule.title,
          severity: rule.severity,
          matchedText: extractSnippet(normalized, match),
          explanation: rule.explanation,
          suggestion: rule.suggestion,
          legalNote: rule.legalNote,
          source: 'offline',
        });
        break;
      }
    }
  }

  findings.sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);

  const missingClauses: MissingClause[] = [];
  if (normalized.length > 0) {
    for (const check of MISSING_CLAUSE_CHECKS) {
      if (!check.types.includes(contractType)) continue;
      const isPresent = check.presentPatterns.some((pattern) => pattern.test(normalized));
      if (!isPresent) {
        missingClauses.push({
          id: check.id,
          title: check.title,
          why: check.why,
          suggestion: check.suggestion,
        });
      }
    }
  }

  const riskScore = calculateRiskScore(findings, missingClauses);
  const riskLevel = getRiskLevel(riskScore);
  // "general" has no missing-clause checks, so unrelated text would otherwise read as a safe contract.
  const notAContract = contractType === 'general' && findings.length === 0 && !looksLikeContract(normalized);
  const summary =
    notAContract
      ? 'متن واردشده شبیه قرارداد نیست: موتور آفلاین هیچ نشانه‌ای از طرفین، تعهدات یا بندهای قراردادی در آن پیدا نکرد، پس نبودِ بند پرخطر به معنی امن بودن آن نیست. لطفاً متن کامل قرارداد را وارد کنید.'
      : buildSummary(contractType, riskLevel, findings, missingClauses);

  return {
    contractType,
    riskScore,
    riskLevel,
    summary,
    notAContract,
    findings,
    missingClauses,
    engineUsed: 'offline',
  };
}
