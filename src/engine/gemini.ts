import { analyzeOffline, buildSummary, calculateRiskScore, getRiskLevel } from './analyzer.ts';
import type { AnalysisResult, ContractType, Finding, MissingClause, Severity } from './types.ts';

interface GeminiAnalysisPayload {
  contractType?: ContractType;
  summary?: string;
  findings?: Array<{
    title?: string;
    severity?: Severity;
    matchedText?: string;
    explanation?: string;
    suggestion?: string;
    legalNote?: string;
  }>;
  missingClauses?: Array<{
    title?: string;
    why?: string;
    suggestion?: string;
  }>;
}

const VALID_TYPES = new Set<ContractType>(['rent', 'employment', 'sale', 'promissory', 'general']);
const VALID_SEVERITIES = new Set<Severity>(['high', 'medium', 'info']);

const SYSTEM_PROMPT = `شما یک دستیار تحلیل قراردادهای روزمره در حقوق ایران هستید.
متن یا تصویر قرارداد کاربر را بررسی کنید و فقط و فقط یک JSON معتبر با ساختار زیر برگردانید:
{
  "contractType": "rent" | "employment" | "sale" | "promissory" | "general",
  "summary": "خلاصه دو جمله‌ای وضعیت قرارداد به فارسی ساده",
  "findings": [
    {
      "title": "عنوان کوتاه ریسک",
      "severity": "high" | "medium" | "info",
      "matchedText": "عبارت کوتاه نقل‌قول‌شده از قرارداد",
      "explanation": "توضیح ساده که چرا این بند برای امضاکننده خطرناک است",
      "suggestion": "متن جایگزین پیشنهادی برای اصلاح بند به فارسی حقوقی روشن",
      "legalNote": "نکته کوتاه حقوقی اختیاری مطابق عرف و قوانین ایران"
    }
  ],
  "missingClauses": [
    {
      "title": "عنوان بند مهم جاافتاده",
      "why": "چرا نبود این بند مشکل‌ساز است",
      "suggestion": "متن پیشنهادی برای اضافه کردن به قرارداد"
    }
  ]
}
روی بندهای واقعی، یک‌طرفه، مبهم، جریمه‌های نامتعارف، سفته/ضمانت، حقوق کار یا ودیعه/سند تمرکز کنید و از کلی‌گویی پرهیز کنید.`;

export async function analyzeWithGemini(params: {
  apiKey: string;
  text: string;
  imageBase64?: string;
  imageMimeType?: string;
  contractType: ContractType | 'auto';
  offlineResult?: AnalysisResult;
}): Promise<AnalysisResult> {
  const { apiKey, text, imageBase64, imageMimeType, contractType, offlineResult } = params;
  const trimmedKey = apiKey.trim();
  if (!trimmedKey) {
    throw new Error('کلید Gemini API وارد نشده است.');
  }

  const baseOffline =
    offlineResult ?? (text.trim() ? analyzeOffline(text, contractType) : undefined);

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [
    {
      text: `${SYSTEM_PROMPT}\n\nنوع انتخاب‌شده توسط کاربر: ${contractType}\n${
        text.trim() ? `متن قرارداد:\n${text.trim()}` : 'متنی وارد نشده؛ تصویر پیوست‌شده را بخوان و تحلیل کن.'
      }`,
    },
  ];

  if (imageBase64 && imageMimeType) {
    parts.push({
      inlineData: {
        mimeType: imageMimeType,
        data: imageBase64,
      },
    });
  }

  let response: Response;
  try {
    response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': trimmedKey },
        body: JSON.stringify({
          contents: [{ role: 'user', parts }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.2,
          },
        }),
      },
    );
  } catch {
    throw new Error('خطا در برقراری ارتباط با سرویس Gemini. اتصال اینترنت را بررسی کنید.');
  }

  if (!response.ok) {
    if (response.status === 400 || response.status === 401 || response.status === 403) {
      throw new Error('کلید Gemini API نامعتبر است یا دسترسی ندارد.');
    }
    if (response.status === 429) {
      throw new Error('سقف درخواست رایگان Gemini موقتاً پر شده است. کمی بعد دوباره تلاش کنید.');
    }
    throw new Error(`خطای سرویس Gemini (کد ${response.status}).`);
  }

  const raw = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };

  const jsonText = raw.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!jsonText) {
    throw new Error('پاسخ معتبری از Gemini دریافت نشد.');
  }

  let parsed: GeminiAnalysisPayload;
  try {
    parsed = JSON.parse(jsonText) as GeminiAnalysisPayload;
  } catch {
    throw new Error('خروجی هوش مصنوعی قابل پردازش نبود. لطفاً دوباره امتحان کنید.');
  }

  const detectedType: ContractType =
    contractType !== 'auto'
      ? contractType
      : parsed.contractType && VALID_TYPES.has(parsed.contractType)
        ? parsed.contractType
        : baseOffline?.contractType ?? 'general';

  const geminiFindings: Finding[] = (parsed.findings ?? [])
    .filter((item) => item.title && item.explanation && item.suggestion)
    .map((item, idx) => ({
      id: `gemini-${idx}-${Date.now()}`,
      title: item.title!.trim(),
      severity: item.severity && VALID_SEVERITIES.has(item.severity) ? item.severity : 'medium',
      matchedText: item.matchedText?.trim(),
      explanation: item.explanation!.trim(),
      suggestion: item.suggestion!.trim(),
      legalNote: item.legalNote?.trim(),
      source: 'gemini',
    }));

  const offlineFindings = baseOffline?.findings ?? [];
  const mergedFindings: Finding[] = [...offlineFindings];
  for (const gf of geminiFindings) {
    const isDuplicate = offlineFindings.some(
      (of) =>
        of.title === gf.title ||
        (gf.matchedText && of.matchedText && of.matchedText.includes(gf.matchedText.slice(0, 14))),
    );
    if (!isDuplicate) {
      mergedFindings.push(gf);
    }
  }

  const order = { high: 0, medium: 1, info: 2 } as const;
  mergedFindings.sort((a, b) => order[a.severity] - order[b.severity]);

  const offlineMissing = baseOffline?.missingClauses ?? [];
  const geminiMissing: MissingClause[] = (parsed.missingClauses ?? [])
    .filter((item) => item.title && item.why && item.suggestion)
    .map((item, idx) => ({
      id: `gemini-missing-${idx}`,
      title: item.title!.trim(),
      why: item.why!.trim(),
      suggestion: item.suggestion!.trim(),
    }));

  const mergedMissing: MissingClause[] = [...offlineMissing];
  for (const gm of geminiMissing) {
    if (!offlineMissing.some((om) => om.title === gm.title)) {
      mergedMissing.push(gm);
    }
  }

  const riskScore = calculateRiskScore(mergedFindings, mergedMissing);
  const riskLevel = getRiskLevel(riskScore);

  return {
    contractType: detectedType,
    riskScore,
    riskLevel,
    summary:
      parsed.summary?.trim() ||
      buildSummary(detectedType, riskLevel, mergedFindings, mergedMissing),
    notAContract: false,
    findings: mergedFindings,
    missingClauses: mergedMissing,
    engineUsed: 'hybrid',
  };
}
