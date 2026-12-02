import { useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { CONTRACT_TYPE_LABELS, analyzeOffline } from './engine/analyzer.ts';
import { analyzeWithGemini } from './engine/gemini.ts';
import { SAMPLE_CONTRACTS } from './engine/samples.ts';
import type { AnalysisResult, ContractType, Finding } from './engine/types.ts';

const API_KEY_STORAGE_KEY = 'gharardad_khan_gemini_key';

const CONTRACT_TYPE_OPTIONS: Array<{ value: ContractType | 'auto'; label: string }> = [
  { value: 'auto', label: 'تشخیص خودکار' },
  { value: 'rent', label: 'اجاره‌نامه' },
  { value: 'employment', label: 'قرارداد کار' },
  { value: 'sale', label: 'قولنامه' },
  { value: 'promissory', label: 'سفته و ضمانت' },
  { value: 'general', label: 'عمومی' },
];

const SEVERITY_LABELS = {
  high: 'پرخطر',
  medium: 'نیازمند توجه',
  info: 'نکته',
} as const;

const RISK_LEVEL_LABELS = {
  high: 'ریسک بالا',
  medium: 'نیازمند اصلاح',
  low: 'کم‌خطر',
} as const;

function toPersianDigits(value: number): string {
  return String(value).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildFlexiblePersianPattern(snippet: string): RegExp | null {
  const cleaned = snippet.replace(/^\.\.\.|\.\.\.$/g, '').trim();
  if (cleaned.length < 6) return null;

  const tokens = cleaned
    .split(/\s+/)
    .slice(0, 7)
    .map((token) =>
      escapeRegExp(token)
        .replace(/[کك]/g, '[کك]')
        .replace(/[یي]/g, '[یي]')
        .replace(/[اأإآ]/g, '[اأإآ]'),
    );

  if (tokens.length === 0) return null;
  try {
    return new RegExp(tokens.join('[\\s\\u200C]+'), 'g');
  } catch {
    return null;
  }
}

function renderHighlightedContract(text: string, findings: Finding[]): ReactNode {
  interface Span {
    start: number;
    end: number;
    severity: Finding['severity'];
  }

  const spans: Span[] = [];
  for (const finding of findings) {
    if (!finding.matchedText) continue;
    const regex = buildFlexiblePersianPattern(finding.matchedText);
    if (!regex) continue;

    let match: RegExpExecArray | null;
    while ((match = regex.exec(text)) !== null) {
      if (match[0].length === 0) break;
      spans.push({
        start: match.index,
        end: match.index + match[0].length,
        severity: finding.severity,
      });
    }
  }

  if (spans.length === 0) {
    return text;
  }

  spans.sort((a, b) => a.start - b.start || b.end - a.end);
  const merged: Span[] = [];
  for (const span of spans) {
    const prev = merged[merged.length - 1];
    if (!prev || span.start >= prev.end) {
      merged.push(span);
    } else if (span.end > prev.end) {
      prev.end = span.end;
      if (span.severity === 'high') prev.severity = 'high';
    }
  }

  const nodes: ReactNode[] = [];
  let cursor = 0;
  merged.forEach((span, index) => {
    if (span.start > cursor) {
      nodes.push(text.slice(cursor, span.start));
    }
    nodes.push(
      <mark key={`${span.start}-${index}`} className={`risk-mark ${span.severity}`}>
        {text.slice(span.start, span.end)}
      </mark>,
    );
    cursor = span.end;
  });

  if (cursor < text.length) {
    nodes.push(text.slice(cursor));
  }
  return nodes;
}

export default function App() {
  const savedKey = typeof window !== 'undefined' ? localStorage.getItem(API_KEY_STORAGE_KEY) ?? '' : '';

  const [contractText, setContractText] = useState('');
  const [selectedType, setSelectedType] = useState<ContractType | 'auto'>('auto');
  const [apiKey, setApiKey] = useState(savedKey);
  const [rememberKey, setRememberKey] = useState(Boolean(savedKey));
  const [showSettings, setShowSettings] = useState(false);

  const [imageData, setImageData] = useState<{
    name: string;
    base64: string;
    mimeType: string;
  } | null>(null);

  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showHighlight, setShowHighlight] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const sampleId = new URLSearchParams(window.location.search).get('sample');
    if (!sampleId) return;
    const matched = SAMPLE_CONTRACTS.find((s) => s.id === sampleId);
    if (matched) {
      setContractText(matched.text);
      setSelectedType(matched.type);
      setResult(analyzeOffline(matched.text, matched.type));
    }
  }, []);

  const hasApiKey = apiKey.trim().length > 0;

  const handleApiKeyChange = (value: string) => {
    setApiKey(value);
    if (rememberKey) {
      if (value.trim()) {
        localStorage.setItem(API_KEY_STORAGE_KEY, value.trim());
      } else {
        localStorage.removeItem(API_KEY_STORAGE_KEY);
      }
    }
  };

  const handleRememberToggle = (checked: boolean) => {
    setRememberKey(checked);
    if (checked && apiKey.trim()) {
      localStorage.setItem(API_KEY_STORAGE_KEY, apiKey.trim());
    } else {
      localStorage.removeItem(API_KEY_STORAGE_KEY);
    }
  };

  const handleImageSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setErrorMsg('لطفاً فقط فایل تصویری (JPG, PNG, WebP) انتخاب کنید.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const commaIndex = dataUrl.indexOf(',');
      if (commaIndex === -1) return;
      setImageData({
        name: file.name,
        base64: dataUrl.slice(commaIndex + 1),
        mimeType: file.type,
      });
      setErrorMsg(null);
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyze = async () => {
    setErrorMsg(null);
    const hasText = contractText.trim().length > 0;

    if (!hasText && !imageData) {
      setErrorMsg('لطفاً متن قرارداد را وارد کنید یا تصویر قرارداد را بارگذاری کنید.');
      return;
    }

    if (imageData && !hasApiKey) {
      setErrorMsg('برای خواندن و تحلیل تصویر قرارداد، وارد کردن کلید Gemini API در تنظیمات ضروری است.');
      setShowSettings(true);
      return;
    }

    const offlineResult = hasText ? analyzeOffline(contractText, selectedType) : undefined;
    if (offlineResult) {
      setResult(offlineResult);
    }

    if (!hasApiKey) {
      return;
    }

    setIsAnalyzing(true);
    try {
      const hybridResult = await analyzeWithGemini({
        apiKey,
        text: contractText,
        imageBase64: imageData?.base64,
        imageMimeType: imageData?.mimeType,
        contractType: selectedType,
        offlineResult,
      });
      setResult(hybridResult);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'خطا در تحلیل هوشمند با Gemini.';
      setErrorMsg(
        offlineResult
          ? `${message} (نتایج موتور آفلاین همچنان در پایین نمایش داده شده است.)`
          : message,
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleClear = () => {
    setContractText('');
    setImageData(null);
    setResult(null);
    setErrorMsg(null);
    setShowHighlight(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1800);
    } catch {
      // Clipboard may be blocked in non-HTTPS contexts
    }
  };

  const highlightedContent = useMemo(() => {
    if (!result || !contractText.trim()) return null;
    return renderHighlightedContract(contractText, result.findings);
  }, [contractText, result]);

  const highCount = result?.findings.filter((f) => f.severity === 'high').length ?? 0;
  const mediumCount = result?.findings.filter((f) => f.severity === 'medium').length ?? 0;

  return (
    <div className="app-shell">
      <header className="site-header no-print">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            ق
          </div>
          <div>
            <h1 className="brand-title">قراردادخوان هوشمند</h1>
            <p className="brand-subtitle">بررسی بندهای پرریسک اجاره‌نامه، قرارداد کار، قولنامه و سفته</p>
          </div>
        </div>

        <div className="header-actions">
          <a href="../" className="btn" style={{ textDecoration: 'none' }}>
            معرفی پروژه
          </a>
          <span className={`mode-pill ${hasApiKey ? 'hybrid' : ''}`}>
            <span className="mode-dot" />
            {hasApiKey ? 'حالت ترکیبی + Gemini' : 'موتور آفلاین (خصوصی)'}
          </span>
          <button
            type="button"
            className="btn"
            onClick={() => setShowSettings((prev) => !prev)}
          >
            {showSettings ? 'بستن تنظیمات' : 'اتصال Gemini API'}
          </button>
        </div>
      </header>

      <div className="disclaimer-bar">
        <span>⚖️</span>
        <span>
          این ابزار دستیار آگاهی‌رسان است و جایگزین مشاوره وکیل دادگستری یا کارشناس رسمی نیست. در قراردادهای سنگین حتماً پیش از امضا با وکیل مشورت کنید.
        </span>
      </div>

      {showSettings && (
        <section className="card settings-panel no-print" aria-label="تنظیمات اتصال به Gemini">
          <div className="settings-header">
            <h2>اتصال اختیاری به Gemini API (برای تحلیل عمیق‌تر و خواندن عکس قرارداد)</h2>
            <button type="button" className="btn btn-sm" onClick={() => setShowSettings(false)}>
              بستن
            </button>
          </div>
          <p className="settings-note">
            برنامه بدون کلید هم با موتور قوانین داخلی به‌صورت کاملاً آفلاین و خصوصی کار می‌کند. در صورت وارد کردن کلید، درخواست مستقیم از مرورگر خودتان به Google Gemini ارسال می‌شود و در هیچ سروری ذخیره نمی‌گردد.
          </p>
          <div className="api-input-row">
            <input
              type="password"
              className="text-input"
              placeholder="AIzaSy..."
              value={apiKey}
              onChange={(e) => handleApiKeyChange(e.target.value)}
              aria-label="کلید Gemini API"
            />
            {apiKey && (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setApiKey('');
                  localStorage.removeItem(API_KEY_STORAGE_KEY);
                }}
              >
                حذف کلید
              </button>
            )}
          </div>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={rememberKey}
              onChange={(e) => handleRememberToggle(e.target.checked)}
            />
            <span>ذخیره کلید در مرورگر همین دستگاه (در غیر این صورت فقط تا بستن صفحه نگه داشته می‌شود)</span>
          </label>
        </section>
      )}

      <section className="card no-print">
        <span className="section-label">نوع قرارداد</span>
        <div className="pill-group" role="group" aria-label="انتخاب نوع قرارداد">
          {CONTRACT_TYPE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              className={`pill-btn ${selectedType === opt.value ? 'active' : ''}`}
              onClick={() => setSelectedType(opt.value)}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="samples-row">
          <span className="samples-label">تست سریع با نمونه آماده:</span>
          {SAMPLE_CONTRACTS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setContractText(sample.text);
                setSelectedType('auto');
                setErrorMsg(null);
              }}
            >
              {sample.label}
            </button>
          ))}
        </div>

        <textarea
          className="contract-textarea"
          placeholder="متن قرارداد، اجاره‌نامه، قولنامه یا بندهای مورد نظر را اینجا جای‌گذاری (Paste) کنید..."
          value={contractText}
          onChange={(e) => setContractText(e.target.value)}
          aria-label="متن قرارداد"
        />

        <div className="input-footer">
          <div className="upload-area">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              hidden
              onChange={handleImageSelect}
            />
            <button
              type="button"
              className="btn"
              onClick={() => fileInputRef.current?.click()}
            >
              بارگذاری تصویر قرارداد
            </button>
            {imageData ? (
              <span className="image-preview-chip">
                <span>📎 {imageData.name}</span>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    setImageData(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                >
                  حذف
                </button>
              </span>
            ) : (
              <span className="upload-hint">
                {hasApiKey
                  ? 'آماده تحلیل تصویر با Gemini'
                  : 'تحلیل تصویر نیازمند کلید Gemini است (متن همیشه آفلاین بررسی می‌شود)'}
              </span>
            )}
          </div>

          <div className="action-buttons">
            {(contractText || result || imageData) && (
              <button type="button" className="btn" onClick={handleClear}>
                پاک کردن
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary"
              disabled={isAnalyzing}
              onClick={handleAnalyze}
            >
              {isAnalyzing ? 'در حال تحلیل هوشمند...' : 'بررسی قرارداد'}
            </button>
          </div>
        </div>

        {errorMsg && <div className="error-banner">{errorMsg}</div>}
      </section>

      {result && (
        <main aria-live="polite">
          <section className="card">
            <div className="summary-top">
              <div className="score-block">
                {!result.notAContract && (
                  <div className={`score-badge ${result.riskLevel}`}>
                    <span className="score-number">{toPersianDigits(result.riskScore)}/۱۰۰</span>
                    <span className="score-caption">{RISK_LEVEL_LABELS[result.riskLevel]}</span>
                  </div>
                )}
                <div className="summary-meta">
                  <h2>
                    نتیجه تحلیل {CONTRACT_TYPE_LABELS[result.contractType]}{' '}
                    <span className="source-badge">
                      {result.engineUsed === 'hybrid' ? 'تحلیل ترکیبی (آفلاین + Gemini)' : 'موتور آفلاین'}
                    </span>
                  </h2>
                  <div className="counts-row">
                    <span className="count-chip high">{toPersianDigits(highCount)} بند پرخطر</span>
                    <span className="count-chip medium">
                      {toPersianDigits(mediumCount)} مورد نیازمند توجه
                    </span>
                    <span className="count-chip missing">
                      {toPersianDigits(result.missingClauses.length)} بند جاافتاده
                    </span>
                  </div>
                </div>
              </div>

              <div className="header-actions no-print">
                {contractText.trim() && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setShowHighlight((prev) => !prev)}
                  >
                    {showHighlight ? 'بستن متن علامت‌گذاری‌شده' : 'نمایش روی متن قرارداد'}
                  </button>
                )}
                <button type="button" className="btn btn-sm" onClick={() => window.print()}>
                  چاپ / ذخیره PDF
                </button>
              </div>
            </div>

            {!result.notAContract && (
              <div className="progress-track" aria-hidden="true">
                <div
                  className={`progress-fill ${result.riskLevel}`}
                  style={{ width: `${Math.max(result.riskScore, 6)}%` }}
                />
              </div>
            )}

            <p className="summary-text">{result.summary}</p>

            {showHighlight && highlightedContent && (
              <div className="highlight-box">{highlightedContent}</div>
            )}
          </section>

          <h3 className="section-heading">
            <span>بندهای شناسایی‌شده و متن اصلاحی پیشنهادی</span>
          </h3>

          {result.findings.length === 0 ? (
            <div className="empty-safe">
              مورد پرریسکی در بندهای نوشته‌شده یافت نشد. بخش «بندهای جاافتاده» در پایین را هم بررسی کنید.
            </div>
          ) : (
            result.findings.map((finding) => (
              <article key={finding.id} className={`finding-card ${finding.severity}`}>
                <div className="finding-header">
                  <div className="finding-title-group">
                    <span className={`badge ${finding.severity}`}>
                      {SEVERITY_LABELS[finding.severity]}
                    </span>
                    <h4 className="finding-title">{finding.title}</h4>
                  </div>
                  <span className="source-badge">
                    {finding.source === 'gemini' ? 'Gemini AI' : 'موتور داخلی'}
                  </span>
                </div>

                {finding.matchedText && (
                  <div className="matched-quote">«{finding.matchedText}»</div>
                )}

                <p className="finding-block-title">چرا خطرناک است؟</p>
                <p className="finding-explanation">{finding.explanation}</p>

                <div className="suggestion-box">
                  <div className="suggestion-header">
                    <span className="suggestion-title">متن اصلاحی پیشنهادی</span>
                    <button
                      type="button"
                      className="btn btn-sm no-print"
                      onClick={() => handleCopy(finding.id, finding.suggestion)}
                    >
                      {copiedId === finding.id ? 'کپی شد ✓' : 'کپی متن اصلاحی'}
                    </button>
                  </div>
                  <p className="suggestion-text">{finding.suggestion}</p>
                </div>

                {finding.legalNote && <p className="legal-note">💡 {finding.legalNote}</p>}
              </article>
            ))
          )}

          {result.missingClauses.length > 0 && (
            <>
              <h3 className="section-heading">
                <span>بندهای مهمی که در قرارداد نیامده</span>
              </h3>
              {result.missingClauses.map((clause) => (
                <article key={clause.id} className="finding-card info">
                  <div className="finding-header">
                    <div className="finding-title-group">
                      <span className="badge info">پیشنهاد تکمیلی</span>
                      <h4 className="finding-title">{clause.title}</h4>
                    </div>
                  </div>
                  <p className="finding-explanation">{clause.why}</p>
                  <div className="suggestion-box">
                    <div className="suggestion-header">
                      <span className="suggestion-title">بند پیشنهادی برای افزودن</span>
                      <button
                        type="button"
                        className="btn btn-sm no-print"
                        onClick={() => handleCopy(clause.id, clause.suggestion)}
                      >
                        {copiedId === clause.id ? 'کپی شد ✓' : 'کپی بند'}
                      </button>
                    </div>
                    <p className="suggestion-text">{clause.suggestion}</p>
                  </div>
                </article>
              ))}
            </>
          )}
        </main>
      )}
    </div>
  );
}
