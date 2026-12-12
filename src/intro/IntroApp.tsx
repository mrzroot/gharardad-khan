import { useEffect, useMemo, useState } from 'react';
import { CONTRACT_TYPE_LABELS, analyzeOffline } from '../engine/analyzer.ts';
import { detectContractType, normalizePersian } from '../engine/rules.ts';
import { SAMPLE_CONTRACTS } from '../engine/samples.ts';
import JusticeScaleCanvas from './JusticeScaleCanvas.tsx';

type ThemeMode = 'system' | 'light' | 'dark';

const HERO_SNIPPETS = [
  {
    id: 'rent',
    label: 'اجاره‌نامه پرخطر',
    text: 'موجر هر زمان به صورت یک طرفه حق فسخ قرارداد را دارد و کلیه تعمیرات اساسی بر عهده مستأجر است. تخلیه پیش از استرداد ودیعه انجام می‌شود.',
  },
  {
    id: 'work',
    label: 'سفته و حذف بیمه',
    text: 'کارمند یک فقره سفته سفیدامضا و بدون تاریخ تحویل می‌دهد و در ۳ ماه دوره آزمایشی عدم شمول بیمه تأمین اجتماعی برقرار است.',
  },
  {
    id: 'sale',
    label: 'اسقاط کافه خیارات',
    text: 'پرداخت کامل ثمن در زمان امضای قولنامه انجام می‌شود و اسقاط کافه خیارات حتی خیار غبن فاحش ساقط گردید.',
  },
];

const CONTRAST_CLAUSES = [
  {
    id: 'c1',
    raw: '«موجر هر زمان به صورت یک طرفه حق فسخ قرارداد را دارد»',
    clean: '«فسخ قرارداد پیش از پایان مدت، صرفاً با توافق کتبی طرفین و اعلام ۱۵ روزه است»',
  },
  {
    id: 'c2',
    raw: '«کلیه تعمیرات اساسی و لوله‌کشی بر عهده مستأجر است»',
    clean: '«تعمیرات اساسی بنا و تأسیسات بر عهده موجر و تعمیرات جزئی با مستأجر است»',
  },
  {
    id: 'c3',
    raw: '«تخلیه پیش از استرداد ودیعه انجام می‌شود»',
    clean: '«تخلیه و تحویل کلید هم‌زمان با استرداد کامل ودیعه انجام می‌شود»',
  },
];

const PERSIAN_PRESETS = [
  { label: 'حروف عربی ك/ي', text: 'موجر حق دارد به صورت يك طرفه و بدون دليل قرارداد را فسخ و تخليه كند.' },
  { label: 'نیم‌فاصلهٔ نامرئی', text: 'کلیه\u200Cتعمیرات اساسی بر\u200Cعهده\u200Cمستأجر است.' },
  { label: 'اعداد عربی و سفته', text: 'سفته سفیدامضا و جریمه روزانه ١٠ درصد بدون سقف.' },
];

function nextThemeMode(mode: ThemeMode): ThemeMode {
  if (mode === 'system') return 'light';
  if (mode === 'light') return 'dark';
  return 'system';
}

function resolveTheme(mode: ThemeMode): 'light' | 'dark' {
  if (mode !== 'system') return mode;
  return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

function toFa(n: number): string {
  return String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

function revealHidden(text: string): string {
  return text
    .replace(/\u200C/g, '⟨نیم‌فاصله⟩')
    .replace(/ك/g, '⟨ك عربی⟩')
    .replace(/[يى]/g, '⟨ي عربی⟩');
}

export default function IntroApp() {
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem('mrz-theme');
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // ignore
    }
    return 'system';
  });

  const [menuOpen, setMenuOpen] = useState(false);
  const [heroText, setHeroText] = useState(HERO_SNIPPETS[0].text);
  const [fixedRows, setFixedRows] = useState<string[]>([]);
  const [persianText, setPersianText] = useState(PERSIAN_PRESETS[0].text);
  const [privacyMode, setPrivacyMode] = useState<'offline' | 'hybrid'>('offline');

  useEffect(() => {
    const resolved = resolveTheme(themeMode);
    document.documentElement.setAttribute('data-theme', resolved);
    document.documentElement.setAttribute('data-theme-mode', themeMode);
    document.documentElement.style.colorScheme = resolved;
  }, [themeMode]);

  useEffect(() => {
    const els = Array.from(document.querySelectorAll('.rv'));
    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('in'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('in');
            io.unobserve(entry.target);
          }
        });
      },
      { rootMargin: '0px 0px -6% 0px' },
    );
    els.forEach((el, idx) => {
      (el as HTMLElement).style.setProperty('--i', String(idx % 6));
      io.observe(el);
    });
    return () => io.disconnect();
  }, []);

  const handleToggleTheme = () => {
    const next = nextThemeMode(themeMode);
    try {
      if (next === 'system') localStorage.removeItem('mrz-theme');
      else localStorage.setItem('mrz-theme', next);
    } catch {
      // ignore
    }
    const docWithVT = document as Document & {
      startViewTransition?: (cb: () => void) => void;
    };
    if (docWithVT.startViewTransition) {
      docWithVT.startViewTransition(() => setThemeMode(next));
    } else {
      setThemeMode(next);
    }
  };

  const heroAnalysis = useMemo(() => analyzeOffline(heroText, 'auto'), [heroText]);

  const persianAnalysis = useMemo(() => {
    const normalized = normalizePersian(persianText);
    const contractType = detectContractType(normalized);
    const analysis = analyzeOffline(persianText, 'auto');
    return { normalized, contractType, analysis };
  }, [persianText]);

  const toggleRow = (id: string) => {
    setFixedRows((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <>
      <header className="topbar">
        <a href="#top" className="brand">
          <svg className="brand-svg" viewBox="0 0 36 36" aria-hidden="true">
            <rect width="36" height="36" rx="9" fill="#151221" />
            <rect x="7" y="6" width="22" height="24" rx="2.5" fill="#fffdf8" />
            <path d="M11 12h14M11 17h10M11 22h12" stroke="#161421" strokeWidth="2" strokeLinecap="round" />
            <circle cx="24" cy="22" r="4.5" fill="#b91c1c" />
          </svg>
          <span className="brand-fa">قراردادخوان</span>
          <span className="brand-en">gharardad-khan</span>
        </a>

        <button
          type="button"
          className="menu-toggle"
          aria-label="منو"
          onClick={() => setMenuOpen((p) => !p)}
        >
          =
        </button>

        <nav className={`slash-nav ${menuOpen ? 'open' : ''}`} aria-label="بخش‌ها">
          <a href="#contrast" onClick={() => setMenuOpen(false)}>
            مقایسه بندها
          </a>
          <a href="#persian" onClick={() => setMenuOpen(false)}>
            آزمایشگاه فارسی
          </a>
          <a href="#privacy" onClick={() => setMenuOpen(false)}>
            حریم خصوصی
          </a>
          <a href="#honesty" onClick={() => setMenuOpen(false)}>
            صداقت و آزمون
          </a>
          <a href="#faq" onClick={() => setMenuOpen(false)}>
            پرسش‌ها
          </a>
        </nav>

        <div className="top-actions">
          <a href="app/" className="pill-btn primary">
            باز کردن ابزار
          </a>
          <a
            href="https://github.com/mrzroot/gharardad-khan"
            target="_blank"
            rel="noreferrer"
            className="pill-btn"
          >
            گیت‌هاب
          </a>
          <button
            type="button"
            className="mrz-tt"
            onClick={handleToggleTheme}
            title={`پوسته: ${themeMode}`}
            aria-label="تغییر پوسته"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" />
            </svg>
          </button>
        </div>
      </header>

      <main>
      {/* FULL-BLEED INTERACTIVE JUSTICE SCALE HERO */}
      <section id="top" className="hero-full">
        <JusticeScaleCanvas
          riskScore={heroAnalysis.riskScore}
          findingCount={heroAnalysis.findings.length}
        />

        <div className="hero-inner">
          <div className="hero-copy">
            <div className="eyebrow-row">
              <span className="eyebrow-badge">v1.0 · قوانین ایران</span>
              <span>۱۹ الگوی ریسک · ۷ بند جاافتاده · آفلاین</span>
            </div>

            <h1 className="hero-title">
              متن قرارداد عادی به نظر می‌رسد.
              <em>تله‌ها زیر ذره‌بین‌اند.</em>
            </h1>

            <p className="hero-lede">
              اجاره‌نامه، قرارداد کار، قولنامه و سفته را پیش از امضا در همین میز امتحان کنید: بندهای یک‌طرفه با خط قرمز نشان داده می‌شوند و متن جایگزین منصفانه آمادهٔ کپی است.
            </p>

            <div className="hero-ctas">
              <a href="app/" className="cta-btn ink">
                باز کردن ابزار کامل ←
              </a>
              <a href={`app/?sample=${SAMPLE_CONTRACTS[0].id}`} className="cta-btn">
                امتحان نمونه اجاره‌نامه
              </a>
            </div>

            <span className="canvas-hint">
              با تغییر متن یا کلیک روی پس‌زمینه، حرکت فیزیکی «ترازوی تعادل قرارداد» را زنده ببینید
            </span>
          </div>

          {/* LIVE EMBEDDED HERO WORKBENCH */}
          <div className="hero-workbench">
            <div className="wb-bar">
              <span>میز بررسی فوری قرارداد (موتور واقعی در مرورگر)</span>
              <span className="wb-xray">X-RAY · OFFLINE</span>
            </div>

            <div className="wb-body">
              <div className="wb-chips">
                {HERO_SNIPPETS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={`wb-chip ${heroText === s.text ? 'on' : ''}`}
                    onClick={() => setHeroText(s.text)}
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              <textarea
                className="wb-textarea"
                value={heroText}
                onChange={(e) => setHeroText(e.target.value)}
                aria-label="متن فوری قرارداد"
              />

              <div className="wb-score-row">
                <span>نوع: {CONTRACT_TYPE_LABELS[heroAnalysis.contractType]}</span>
                <span className={`score-badge ${heroAnalysis.riskLevel}`}>
                  امتیاز ریسک: {toFa(heroAnalysis.riskScore)}/۱۰۰
                </span>
              </div>

              <div className="wb-findings">
                {heroAnalysis.findings.length === 0 ? (
                  <div className="wb-finding">✓ در این عبارت مورد پرریسکی شناسایی نشد.</div>
                ) : (
                  heroAnalysis.findings.slice(0, 2).map((f) => (
                    <div key={f.id} className={`wb-finding ${f.severity}`}>
                      <b>{f.title}:</b> {f.suggestion}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FULL-WIDTH SPLIT POSTER CONTRAST STRIP */}
      <section id="contrast" className="split-poster">
        <div className="poster-half raw">
          <div className="poster-inner">
            <span className="poster-tag">متن خام بنگاه / شرکت</span>
            <h2>بندهایی که معمولاً بی‌سر‌وصدا امضا می‌شوند</h2>
            {CONTRAST_CLAUSES.map((c) => {
              const fixed = fixedRows.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  className="clause-switch"
                  onClick={() => toggleRow(c.id)}
                >
                  <span>{fixed ? c.clean : c.raw}</span>
                  <b>{fixed ? '✓' : '⚠'}</b>
                </button>
              );
            })}
          </div>
        </div>

        <div className="poster-seam" aria-hidden="true" />

        <div className="poster-half clean">
          <div className="poster-inner">
            <span className="poster-tag">پیشنهاد قراردادخوان</span>
            <h2>همان‌قدر ساده، اما بدون ضرر یک‌طرفه</h2>
            <p style={{ opacity: 0.85, fontSize: '14.5px' }}>
              روی هر کدام از بندهای سمت راست کلیک کنید تا بین نسخهٔ خام و متن اصلاح‌شده جابه‌جا شود. در ابزار کامل، دکمهٔ کپی تک‌کلیکی و خروجی چاپی / PDF کنار هر بند قرار دارد.
            </p>
            <a href="app/?sample=sample-rent" className="cta-btn ink" style={{ marginTop: '10px' }}>
              اصلاح یک اجاره‌نامهٔ کامل در ابزار ←
            </a>
          </div>
        </div>
      </section>

      <div className="container">
        <section id="persian" className="sec rv">
          <h2 className="sec-h">آزمایشگاه نرمال‌سازی فارسی</h2>
          <p className="sec-p">
            متن قراردادهایی که از واتساپ، تلگرام یا PDF کپی می‌شوند پر از «ك/ي عربی»، نیم‌فاصله و ارقام متفاوت‌اند. این بخش موتور واقعی <code>normalizePersian</code> را اجرا می‌کند.
          </p>
          <div className="persian-lab">
            <div className="wb-chips">
              {PERSIAN_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  className={`wb-chip ${persianText === p.text ? 'on' : ''}`}
                  onClick={() => setPersianText(p.text)}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <input
              type="text"
              className="wb-textarea"
              style={{ minHeight: 'auto' }}
              aria-label="متن فارسی برای یکدست‌سازی"
              value={persianText}
              onChange={(e) => setPersianText(e.target.value)}
            />
            <div className="pipeline-3">
              <div className="stage-box">
                <h3>۱. نویسه‌های پنهان در ورودی</h3>
                <div>{revealHidden(persianText)}</div>
              </div>
              <div className="stage-box">
                <h3>۲. متن یکدست‌شده</h3>
                <div>{persianAnalysis.normalized || '—'}</div>
              </div>
              <div className="stage-box">
                <h3>۳. تشخیص موتور ({CONTRACT_TYPE_LABELS[persianAnalysis.contractType]})</h3>
                <div>
                  {persianAnalysis.analysis.findings.map((f) => f.title).join(' · ') || 'بدون هشدار'}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="privacy" className="sec rv">
          <h2 className="sec-h">حریم خصوصی و حالت دوگانه</h2>
          <div className="wb-chips">
            <button
              type="button"
              className={`wb-chip ${privacyMode === 'offline' ? 'on' : ''}`}
              onClick={() => setPrivacyMode('offline')}
            >
              موتور آفلاین (پیش‌فرض · ۰ بایت ارسال)
            </button>
            <button
              type="button"
              className={`wb-chip ${privacyMode === 'hybrid' ? 'on' : ''}`}
              onClick={() => setPrivacyMode('hybrid')}
            >
              ترکیبی با کلید Gemini (اختیاری)
            </button>
          </div>
          <div className="grid-3">
            <article className="card">
              <h3>{privacyMode === 'offline' ? '۱۰۰٪ داخل مرورگر' : 'ارسال مستقیم با کلید خودتان'}</h3>
              <p>
                {privacyMode === 'offline'
                  ? 'هیچ متن، شماره ملی یا مبلغی از دستگاه خارج نمی‌شود.'
                  : 'تنها زمانی که خودتان کلید Gemini بدهید، متن یا عکس مستقیماً به Google Gemini ارسال می‌شود.'}
              </p>
            </article>
            <article className="card">
              <h3>بدون سرور و بدون ثبت‌نام</h3>
              <p>دیتابیس یا حساب کاربری وجود ندارد؛ با بستن تب، اطلاعات پاک می‌شوند.</p>
            </article>
            <article className="card">
              <h3>خروجی چاپی و PDF</h3>
              <p>گزارش نهایی شامل ریسک‌ها و بندهای جایگزین آماده چاپ روی کاغذ است.</p>
            </article>
          </div>
        </section>

        <section id="honesty" className="sec rv">
          <h2 className="sec-h">صداقت فنی و آزمون‌ها</h2>
          <p className="sec-p">
            تست‌های واحد موتور آفلاین با <code>node --test</code> پاس شده‌اند؛ اما این ابزار جایگزین مشاوره وکیل نیست و فراخوانی زندهٔ Gemini روی عکس در این نسخه با کلید واقعی اجرا نشده است.
          </p>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>بخش</th>
                  <th>وضعیت</th>
                  <th>توضیح</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>موتور آفلاین (۱۹ الگو + ۷ بند جاافتاده)</td>
                  <td><span className="tag-pass">۵ از ۵ تست پاس</span></td>
                  <td>اجراشده روی نرمال‌سازی، تشخیص نوع و ۳ قرارداد نمونه</td>
                </tr>
                <tr>
                  <td>تحلیل عکس و بندهای غیرکلیشه‌ای (Gemini)</td>
                  <td><span className="tag-warn">اختیاری · نیازمند کلید کاربر</span></td>
                  <td>دقت خواندن عکس بسته به کیفیت تصویر برگه متغیر است</td>
                </tr>
                <tr>
                  <td>استعلام اصالت سند و کد رهگیری</td>
                  <td><span className="tag-warn">خارج از محدوده ابزار</span></td>
                  <td>پیش از معامله حتماً استعلام ثبتی و حقوقی رسمی بگیرید</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section id="faq" className="sec rv">
          <h2 className="sec-h">پرسش‌های رایج</h2>
          <div className="faq-list">
            <details className="faq-item">
              <summary>برای متن تایپی نیازی به کلید Gemini هست؟</summary>
              <p>خیر؛ ۱۹ الگوی ریسک و ۷ بند جاافتاده کاملاً آفلاین و رایگان کار می‌کنند.</p>
            </details>
            <details className="faq-item">
              <summary>چه قراردادهایی پوشش داده می‌شوند؟</summary>
              <p>اجاره‌نامه، قرارداد کار و استخدام، مبایعه‌نامه/قولنامه، سفته ضمانت و قراردادهای عمومی.</p>
            </details>
          </div>
        </section>
      </div>
      </main>

      <footer className="footer">
        <div>
          <b>قراردادخوان هوشمند</b> · MIT ·{' '}
          <a href="https://github.com/mrzroot/gharardad-khan" target="_blank" rel="noreferrer">
            GitHub
          </a>{' '}
          · <a href="app/">ابزار</a>
        </div>
        <div>
          ساخته‌شده توسط{' '}
          <a href="https://mrzroot.github.io/" target="_blank" rel="noreferrer">
            محمدرضا زارع (M-R-Z)
          </a>
        </div>
      </footer>
    </>
  );
}
