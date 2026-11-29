import { useEffect, useMemo, useState } from 'react';
import { CONTRACT_TYPE_LABELS, analyzeOffline } from '../engine/analyzer.ts';
import { detectContractType, normalizePersian } from '../engine/rules.ts';
import { SAMPLE_CONTRACTS } from '../engine/samples.ts';

type ThemeMode = 'system' | 'light' | 'dark';

interface InteractiveClause {
  id: string;
  label: string;
  riskyText: string;
  safeText: string;
}

const LAB_CLAUSES: InteractiveClause[] = [
  {
    id: 'termination',
    label: 'شرط فسخ قرارداد',
    riskyText: 'موجر هر زمان بنا به صلاحدید خود و به صورت یک طرفه حق فسخ قرارداد را دارد و مستأجر باید ظرف ۱۰ روز تخلیه کند.',
    safeText: 'فسخ قرارداد پیش از انقضای مدت صرفاً با توافق کتبی طرفین و اعلام قبلی ۱۵ روزه انجام می‌شود.',
  },
  {
    id: 'repairs',
    label: 'تکلیف تعمیرات ساختمان',
    riskyText: 'کلیه تعمیرات اساسی و مربوط به ساختمان از جمله لوله‌کشی، پکیج و آسانسور بر عهده مستأجر است.',
    safeText: 'تعمیرات اساسی بنا و تأسیسات بر عهده موجر و تعمیرات جزئی مصرفی بر عهده مستأجر است.',
  },
  {
    id: 'deposit',
    label: 'بازگرداندن ودیعه (رهن)',
    riskyText: 'تخلیه و تحویل کلید پیش از استرداد ودیعه انجام می‌شود و موجر ظرف ۳۰ روز پس از تخلیه ودیعه را بازمی‌گرداند.',
    safeText: 'تخلیه و تحویل کلید هم‌زمان با استرداد و عودت کامل مبلغ ودیعه انجام می‌شود.',
  },
  {
    id: 'penalty',
    label: 'جریمه دیرکرد',
    riskyText: 'در صورت تأخیر در تخلیه، جریمه تأخیر روزانه ۵ میلیون تومان بدون سقف محاسبه می‌شود.',
    safeText: 'در صورت تأخیر غیرموجه، خسارت متعارف حداکثر تا سقف ۱۰٪ تعهد معوق محاسبه می‌شود.',
  },
];

const STORY_STEPS = [
  { title: '۱. متن خام بنگاه', fixedIds: [] as string[], note: 'نسخه اولیه اجاره‌نامه ۵۰۰ میلیونی با ۴ بند یک‌طرفه.' },
  { title: '۲. کشف ریسک فسخ', fixedIds: ['termination'], note: 'بند فسخ یک‌طرفه با شرط توافق کتبی جایگزین شد.' },
  { title: '۳. اصلاح تعمیرات', fixedIds: ['termination', 'repairs'], note: 'تعمیرات اساسی طبق ماده ۴۸۶ قانون مدنی به مالک برگردانده شد.' },
  { title: '۴. هم‌زمانی ودیعه', fixedIds: ['termination', 'repairs', 'deposit'], note: 'تحویل کلید به استرداد هم‌زمان ودیعه گره خورد.' },
  { title: '۵. قرارداد متعادل', fixedIds: ['termination', 'repairs', 'deposit', 'penalty'], note: 'سقف جریمه مشخص شد و امتیاز ریسک به حداقل رسید.' },
];

const PERSIAN_PRESETS = [
  {
    id: 'arabic-chars',
    label: 'حروف عربی ك/ي',
    text: 'موجر حق دارد به صورت يك طرفه و بدون دليل قرارداد را فسخ و تخليه كند.',
  },
  {
    id: 'zwnj',
    label: 'نیم‌فاصلهٔ نامرئی',
    text: 'کلیه\u200Cتعمیرات اساسی بر\u200Cعهده\u200Cمستأجر و جریمه\u200Cتاخیر روزانه ۵ میلیون تومان بدون\u200Cسقف است.',
  },
  {
    id: 'digits',
    label: 'اعداد فارسی و عربی',
    text: 'در صورت تأخیر، جریمه روزانه ١٠ درصد و کارمند سفته سفیدامضا تحویل می‌دهد.',
  },
  {
    id: 'promissory',
    label: 'متن سفته بدون عنوان',
    text: 'تحویل سفته سفیدامضا و بدون تاریخ بابت ضمانت حسن انجام کار بدون قید غیرقابل انتقال.',
  },
];

const LAYERS = [
  {
    id: 'norm',
    tab: 'لایه ۰۱ · نرمال‌سازی فارسی',
    title: 'یکدست‌سازی نویسه‌های عربی، نیم‌فاصله و اعداد پیش از بررسی',
    body: 'در قراردادهای تایپ‌شده با گوشی یا کپی از PDF، حروف «ك/ي»، نیم‌فاصله‌ها (`\\u200C`)، اعراب و ارقام فارسی/عربی الگوی جستجو را می‌شکنند. لایه اول متن را بدون دستکاری متن اصلی شما در حافظه نرمال می‌کند تا هیچ بند پرخطری جا نماند.',
    code: "normalizePersian('اجاره‌نامه مسكوني ۵۰۰') -> 'اجاره نامه مسکونی 500'",
  },
  {
    id: 'rules',
    tab: 'لایه ۰۲ · قوانین حقوقی و بندهای جاافتاده',
    title: '۱۹ الگوی ریسک رایج + ۷ چک‌لیست بندهای حفاظتی فراموش‌شده',
    body: 'بسیاری از ضررهای قراردادی فقط از چیزی که نوشته شده نیست؛ از چیزی است که نوشته «نشده» (مثل نبود زمان عودت ودیعه، نبود تاریخ دقیق دفترخانه یا نبود صورت‌جلسه تحویل). موتور آفلاین هر دو بخش را هم‌زمان امتیازدهی می‌کند.',
    code: 'analyzeOffline(text, "auto") -> { contractType, riskScore, findings, missingClauses }',
  },
  {
    id: 'hybrid',
    tab: 'لایه ۰۳ · حالت ترکیبی اختیاری Gemini',
    title: 'درک شروط پیچیده و خواندن عکس قرارداد (فقط با کلید خودتان)',
    body: 'اگر کلید Gemini API بدهید، متن یا تصویر قرارداد مستقیماً از مرورگر خودتان به Gemini 2.5 Flash ارسال و با یافته‌های موتور آفلاین ادغام می‌شود تا بندهای ظریف یا غیرکلیشه‌ای هم کشف شوند.',
    code: 'analyzeWithGemini({ apiKey, text, imageBase64, offlineResult })',
  },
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

function revealHiddenChars(text: string): string {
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
      // ignore storage failure
    }
    return 'system';
  });

  const [menuOpen, setMenuOpen] = useState(false);
  const [scanTick, setScanTick] = useState(0);

  // Lab State (runs real analyzeOffline)
  const [storyStep, setStoryStep] = useState(0);
  const [fixedIds, setFixedIds] = useState<string[]>([]);
  const [isPlayingStory, setIsPlayingStory] = useState(false);

  // Layer Inspector
  const [activeLayerId, setActiveLayerId] = useState('norm');

  // Persian Normalization Lab
  const [persianInput, setPersianInput] = useState(PERSIAN_PRESETS[0].text);

  // Privacy Toggle
  const [privacyMode, setPrivacyMode] = useState<'offline' | 'hybrid'>('offline');

  useEffect(() => {
    const apply = (mode: ThemeMode) => {
      const resolved = resolveTheme(mode);
      document.documentElement.setAttribute('data-theme', resolved);
      document.documentElement.setAttribute('data-theme-mode', mode);
      document.documentElement.style.colorScheme = resolved;
    };
    apply(themeMode);
  }, [themeMode]);

  useEffect(() => {
    if (!isPlayingStory) return;
    if (storyStep >= STORY_STEPS.length - 1) {
      setIsPlayingStory(false);
      return;
    }
    const timer = setTimeout(() => {
      const next = storyStep + 1;
      setStoryStep(next);
      setFixedIds(STORY_STEPS[next].fixedIds);
    }, 1500);
    return () => clearTimeout(timer);
  }, [isPlayingStory, storyStep]);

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

  const toggleClause = (id: string) => {
    setIsPlayingStory(false);
    setFixedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const liveContractText = useMemo(() => {
    const header =
      'قرارداد اجاره مسکونی\nمبلغ ودیعه ۵۰۰ میلیون تومان و ملک طبق صورتجلسه تحویل سالم تحویل گردید.\n';
    const body = LAB_CLAUSES.map((clause, idx) => {
      const text = fixedIds.includes(clause.id) ? clause.safeText : clause.riskyText;
      return `${toFa(idx + 1)}- ${text}`;
    }).join('\n');
    return `${header}${body}`;
  }, [fixedIds]);

  const liveAnalysis = useMemo(() => analyzeOffline(liveContractText, 'rent'), [liveContractText]);

  const persianAnalysis = useMemo(() => {
    const normalized = normalizePersian(persianInput);
    const detectedType = detectContractType(normalized);
    const result = analyzeOffline(persianInput, 'auto');
    const tokens = normalized.split(' ').filter(Boolean).slice(0, 14);
    return { normalized, detectedType, result, tokens };
  }, [persianInput]);

  const activeLayer = LAYERS.find((l) => l.id === activeLayerId) ?? LAYERS[0];

  return (
    <>
      <header className="topbar">
        <a href="#top" className="brand">
          <svg className="brand-svg" viewBox="0 0 40 40" aria-hidden="true">
            <rect width="40" height="40" rx="11" fill="#1b132b" />
            <rect x="8" y="7" width="24" height="26" rx="3" fill="#fffdf7" />
            <path d="M12 13h16M12 19h10M12 25h14" stroke="#18224a" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="27" cy="24" r="5" fill="#a61c3c" />
            <path d="M25 24l1.5 1.5L29 22.5" stroke="#f2c56d" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          </svg>
          <span className="brand-fa">قراردادخوان</span>
          <span className="brand-en">gharardad-khan</span>
        </a>

        <button
          type="button"
          className="menu-toggle"
          aria-label="منوی بخش‌ها"
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          =
        </button>

        <nav className={`nav-links ${menuOpen ? 'open' : ''}`} aria-label="بخش‌های صفحه">
          <a href="#lab" onClick={() => setMenuOpen(false)}>
            آزمایشگاه زنده
          </a>
          <a href="#how" onClick={() => setMenuOpen(false)}>
            روش کار
          </a>
          <a href="#persian" onClick={() => setMenuOpen(false)}>
            آزمایشگاه فارسی
          </a>
          <a href="#privacy" onClick={() => setMenuOpen(false)}>
            حریم خصوصی
          </a>
          <a href="#honesty" onClick={() => setMenuOpen(false)}>
            صداقت و مقایسه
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
            GitHub
          </a>
          <button
            type="button"
            className="mrz-tt"
            onClick={handleToggleTheme}
            title={`حالت پوسته: ${themeMode}`}
            aria-label="تغییر پوسته"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" />
            </svg>
          </button>
        </div>
      </header>

      <main id="top" className="shell">
        <aside className="rr-signal">
          <div>
            <p className="rr-kicker">قراردادخوان هوشمند · محافظ پیش از امضا</p>
            <p className="rr-promise">بندهای پرخطر را پیش از آن‌که خودکار را روی کاغذ بگذارید پیدا کنید</p>
            <a href="#lab" className="rr-start">
              آزمایشگاه زنده را در مرورگر امتحان کنید ↓
            </a>
          </div>
          <div className="rr-visual" aria-hidden="true">
            <svg viewBox="0 0 360 92" width="320" height="82" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <rect x="26" y="18" width="66" height="54" rx="10" stroke="#f2c56d" />
              <path d="M40 34h38M40 46h26M40 58h32" stroke="#fbf5e8" />
              <path d="M98 45h48" stroke="#f2c56d" strokeDasharray="5 5" />
              <circle cx="180" cy="45" r="24" stroke="#e0486b" fill="rgba(224,72,107,0.18)" />
              <path d="M180 34v12M180 53v2" stroke="#ffccd5" strokeWidth="2.8" />
              <path d="M210 45h48" stroke="#4dd4a5" strokeDasharray="5 5" />
              <rect x="264" y="18" width="70" height="54" rx="10" stroke="#4dd4a5" />
              <path d="M284 45l9 9 19-20" stroke="#4dd4a5" strokeWidth="2.8" />
            </svg>
            <div className="rr-steps">
              <span>متن قرارداد</span>
              <span>کشف ریسک</span>
              <span>متن اصلاحی</span>
            </div>
          </div>
        </aside>

        <section className="hero">
          <div>
            <p className="eyebrow">
              <span className="stamp-tag">v1.0.0 · MIT</span>
              <span>قوانین ایران · آفلاین + Gemini اختیاری</span>
            </p>
            <h1 className="hero-h1">
              قرارداد را بخوان.
              <em>تله‌ها را پیش از امضا ببین.</em>
            </h1>
            <p className="hero-lede">
              اجاره‌نامه، قرارداد کار، قولنامه یا تعهد سفته را با جملات پیچیده و یک‌طرفه می‌نویسند و وقتی اختلاف پیش می‌آید دیگر دیر شده است. <b>قراردادخوان هوشمند</b> بندهای پرریسک و شروط فراموش‌شده را به فارسی ساده علامت می‌زند و متن جایگزین قابل کپی می‌دهد.
            </p>
            <div className="analogy-box">
              مثل این است که پیش از امضای برگه در بنگاه یا شرکت، یک <b>ماژیک فسفری باهوش</b> روی جملات خطرناک بکشد و کنار هر کدام بنویسد: «به‌جای این جمله، این یکی را بنویس.»
            </div>
            <div className="hero-ctas">
              <a href="app/" className="cta-btn ink">
                باز کردن ابزار کامل
              </a>
              <a href="#lab" className="cta-btn">
                امتحان در آزمایشگاه زنده
              </a>
              <a
                href="https://github.com/mrzroot/gharardad-khan"
                target="_blank"
                rel="noreferrer"
                className="cta-btn"
              >
                کد در گیت‌هاب
              </a>
            </div>
            <div className="spec-pills">
              <span className="spec-pill">رایگان · MIT</span>
              <span className="spec-pill">۱۹ قانون ریسک ایران</span>
              <span className="spec-pill">۷ بند جاافتاده</span>
              <span className="spec-pill">بدون ثبت‌نام</span>
              <span className="spec-pill">۵ تست خودکار</span>
              <span className="spec-pill">خروجی PDF</span>
            </div>
          </div>

          <div className="folio-stage" key={scanTick}>
            <div className="folio-head">
              <span className="folio-badge">اسکن سند · نمای زنده (تزئینی)</span>
              <button
                type="button"
                className="replay-btn"
                onClick={() => setScanTick((t) => t + 1)}
              >
                پخش دوبارهٔ اسکن ↻
              </button>
            </div>
            <div className="folio-paper">
              <div className="scan-beam" aria-hidden="true" />
              <div className="folio-clause flagged">
                <span>«موجر هر زمان به صورت یک‌طرفه حق فسخ دارد»</span>
                <span className="clause-tag risk">پرخطر</span>
              </div>
              <div className="folio-clause flagged">
                <span>«یک فقره سفته سفیدامضا و بدون تاریخ»</span>
                <span className="clause-tag risk">پرخطر</span>
              </div>
              <div className="folio-clause flagged">
                <span>«اسقاط کافه خیارات حتی غبن فاحش»</span>
                <span className="clause-tag risk">پرخطر</span>
              </div>
              <div className="folio-clause safe">
                <span>«استرداد ودیعه هم‌زمان با تحویل کلید»</span>
                <span className="clause-tag ok">ایمن</span>
              </div>
            </div>
            <div className="folio-seal-row">
              <span>۳ نمونه آماده برای تست فوری داخل ابزار</span>
              <span>۰ بایت ارسال داده در حالت آفلاین</span>
            </div>
          </div>
        </section>

        <section className="one-sentence" aria-label="در یک جمله">
          <span className="kick">در یک جمله</span>
          <p>
            قراردادخوان <mark>چشم دوم شما پیش از امضاست</mark>: بندهای یک‌طرفه، سفته سفید، حذف بیمه، تعمیرات اساسی یا پرداخت کامل پیش از سند را می‌گیرد و جملهٔ جایگزین منصفانه را تحویل می‌دهد.
          </p>
        </section>

        <section className="sec">
          <div className="grid-3">
            <article className="card">
              <h3>بندهای کلیشه‌ای و دام‌های ریز</h3>
              <p>
                عبارت‌هایی مثل «اسقاط کافه خیارات» یا «تخلیه پیش از استرداد ودیعه» در فرم‌های آماده جا افتاده‌اند و اگر عادی به نظر برسند، دست شما را در دادگاه می‌بندند.
              </p>
            </article>
            <article className="card">
              <h3>آنچه اصلاً در متن نیامده</h3>
              <p>
                نیمی از دردسرها از بندهایی است که حذف شده‌اند؛ مثل نبود تاریخ دقیق محضر در قولنامه، نبود صورت‌جلسه تحویل در اجاره‌نامه یا ذکرنشدن بیمه در قرارداد کار.
              </p>
            </article>
            <article className="card">
              <h3>دست‌تنها بودن هنگام امضا</h3>
              <p>
                در لحظهٔ امضا در بنگاه یا جلسهٔ استخدام، معمولاً وقت و دسترسی به وکیل نیست؛ ابزار باید در چند ثانیه و بدون نیاز به ساخت اکانت جواب روشن بدهد.
              </p>
            </article>
          </div>

          <div className="glossary-grid">
            <div className="gloss-item">
              <strong>اسقاط کافه خیارات</strong>
              یعنی از همهٔ حق‌های قانونی خودتان برای برهم زدن معامله (حتی اگر عیب پنهان یا گران‌فروشی فاحش باشد) چشم‌پوشی کنید.
            </div>
            <div className="gloss-item">
              <strong>سفتهٔ سفیدامضا</strong>
              سفته‌ای که مبلغ، تاریخ یا عبارت «بابت ضمانت و غیرقابل انتقال» رویش نوشته نشده و هر کسی می‌تواند وصولش کند.
            </div>
            <div className="gloss-item">
              <strong>تعمیرات اساسی (ماده ۴۸۶)</strong>
              خرابی‌های اصلی بنا مثل ترکیدگی لوله اصلی، پکیج، سقف و آسانسور که قانوناً با مالک است مگر خلافش را بنویسند.
            </div>
          </div>
        </section>

        {/* 01 LIVE INTERACTIVE LAB */}
        <section id="lab" className="sec">
          <div className="sec-head">
            <span className="sec-num">01</span>
            <h2 className="sec-title">امتحان کنید: یک اجاره‌نامهٔ پرریسک را همین‌جا اصلاح کنید</h2>
            <p className="sec-lede">
              این آزمایشگاه مستقیماً موتور واقعی <code>analyzeOffline</code> پروژه را داخل مرورگر شما اجرا می‌کند. روی هر بند کلیک کنید تا بین نسخهٔ «پرخطر» و «اصلاح‌شده» جابه‌جا شود و تأثیر آن را در لحظه ببینید.
            </p>
          </div>

          <div className="lab-shell">
            <div className="lab-toolbar">
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="cta-btn ink"
                  style={{ padding: '8px 16px', fontSize: '13px' }}
                  onClick={() => {
                    setStoryStep(0);
                    setFixedIds([]);
                    setIsPlayingStory(true);
                  }}
                >
                  ▶ پخش داستان اصلاح گام‌به‌گام
                </button>
                <button
                  type="button"
                  className="pill-btn"
                  onClick={() => {
                    setIsPlayingStory(false);
                    setStoryStep(0);
                    setFixedIds([]);
                  }}
                >
                  بازنشانی
                </button>
              </div>
              <a href={`app/?sample=${SAMPLE_CONTRACTS[0].id}`} className="pill-btn">
                باز کردن در ابزار کامل ←
              </a>
            </div>

            <div className="story-steps">
              {STORY_STEPS.map((s, idx) => (
                <button
                  key={s.title}
                  type="button"
                  className={`step-pill ${storyStep === idx && !isPlayingStory ? 'active' : isPlayingStory && storyStep === idx ? 'active' : ''}`}
                  onClick={() => {
                    setIsPlayingStory(false);
                    setStoryStep(idx);
                    setFixedIds(s.fixedIds);
                  }}
                >
                  {s.title}
                </button>
              ))}
            </div>

            <div className="lab-split">
              <div className="clause-toggle-list">
                {LAB_CLAUSES.map((clause) => {
                  const isFixed = fixedIds.includes(clause.id);
                  return (
                    <button
                      key={clause.id}
                      type="button"
                      className={`clause-toggle-btn ${isFixed ? 'fixed' : 'risky'}`}
                      onClick={() => toggleClause(clause.id)}
                    >
                      <span className="clause-meta">
                        <span>{clause.label}</span>
                        <span>{isFixed ? '✓ اصلاح‌شده (کلیک برای بازگشت)' : '⚠ پرخطر (کلیک برای اصلاح)'}</span>
                      </span>
                      <span style={{ fontSize: '13px' }}>
                        {isFixed ? clause.safeText : clause.riskyText}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="term-box">
                <div className="score-strip">
                  <span>
                    نوع تشخیص‌داده‌شده: <b>{CONTRACT_TYPE_LABELS[liveAnalysis.contractType]}</b>
                  </span>
                  <span className={`score-pill ${liveAnalysis.riskLevel}`}>
                    امتیاز ریسک: {toFa(liveAnalysis.riskScore)} از ۱۰۰
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: '13px', color: '#e2daf0' }}>
                  {liveAnalysis.summary}
                </p>
                {liveAnalysis.findings.length === 0 ? (
                  <div className="mini-finding" style={{ borderRightColor: '#4dd4a5' }}>
                    ✓ تمام بندهای خطرناک این نمونه اصلاح شدند و ریسک به صفر رسید.
                  </div>
                ) : (
                  liveAnalysis.findings.map((f) => (
                    <div key={f.id} className={`mini-finding ${f.severity}`}>
                      <b>{f.title}</b>
                      <div style={{ opacity: 0.85, marginTop: '3px' }}>{f.suggestion}</div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="ab-grid">
              <div className="ab-card bad">
                <b>اگر با متن خام امضا کنید:</b> ممکن است وسط سال حکم تخلیه بگیرید، هزینه پکیج و لوله‌کشی ساختمان را بدهید و کلید را قبل از پس‌گرفتن ۵۰۰ میلیون تومان ودیعه تحویل بدهید.
              </div>
              <div className="ab-card good">
                <b>اگر با پیشنهادهای ابزار اصلاح کنید:</b> فسخ فقط با توافق کتبی و مهلت است، تعمیرات اساسی با مالک می‌ماند و تحویل کلید هم‌زمان با عودت کامل ودیعه انجام می‌شود.
              </div>
            </div>
          </div>
        </section>

        {/* 02 HOW IT WORKS & ARCHITECTURE */}
        <section id="how" className="sec">
          <div className="sec-head">
            <span className="sec-num">02</span>
            <h2 className="sec-title">چطور کار می‌کند؟</h2>
            <p className="sec-lede">
              پشت این رابط ساده، سه لایهٔ مجزا کار می‌کنند؛ روی هر لایه بزنید تا جزئیات فنی واقعی‌اش را ببینید.
            </p>
          </div>

          <div className="grid-4">
            <article className="card">
              <h3>۰۱ جای‌گذاری متن</h3>
              <p>متن قرارداد، قولنامه یا شرایط کار را بدون ثبت‌نام داخل کادر می‌گذارید.</p>
            </article>
            <article className="card">
              <h3>۰۲ تشخیص نوع</h3>
              <p>موتور بین اجاره، کار، مبایعه‌نامه، سفته و عمومی تشخیص می‌دهد.</p>
            </article>
            <article className="card">
              <h3>۰۳ کشف ریسک و خلأ</h3>
              <p>هم بندهای پرریسک را می‌گیرد و هم بندهای مهمی را که اصلاً نیامده‌اند.</p>
            </article>
            <article className="card">
              <h3>۰۴ اصلاح و چاپ</h3>
              <p>متن جایگزین را با یک کلیک کپی می‌کنید یا خروجی چاپی / PDF می‌گیرید.</p>
            </article>
          </div>

          <div className="layer-tabs">
            {LAYERS.map((layer) => (
              <button
                key={layer.id}
                type="button"
                className={`step-pill ${activeLayerId === layer.id ? 'active' : ''}`}
                onClick={() => setActiveLayerId(layer.id)}
              >
                {layer.tab}
              </button>
            ))}
          </div>

          <div className="layer-detail">
            <h3 style={{ margin: '0 0 6px', color: '#f2c56d' }}>{activeLayer.title}</h3>
            <p style={{ margin: '0 0 10px', fontSize: '14px', color: '#e6def2' }}>
              {activeLayer.body}
            </p>
            <code style={{ fontSize: '12.5px', color: '#4dd4a5' }} dir="ltr">
              {activeLayer.code}
            </code>
          </div>
        </section>

        {/* 03 PERSIAN NORMALIZATION LAB */}
        <section id="persian" className="sec">
          <div className="sec-head">
            <span className="sec-num">03</span>
            <h2 className="sec-title">آزمایشگاه زندهٔ نرمال‌سازی فارسی</h2>
            <p className="sec-lede">
              قراردادهای ایرانی پر از «ك/ي عربی»، نیم‌فاصله‌های نامرئی و ارقام متفاوت‌اند. همین‌جا یک جملهٔ نامرتب وارد کنید و خروجی واقعی <code>normalizePersian</code> و <code>detectContractType</code> را ببینید.
            </p>
          </div>

          <div className="lab-shell">
            <div className="story-steps">
              {PERSIAN_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`step-pill ${persianInput === p.text ? 'active' : ''}`}
                  onClick={() => setPersianInput(p.text)}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <textarea
              className="persian-input"
              value={persianInput}
              onChange={(e) => setPersianInput(e.target.value)}
              aria-label="متن آزمایشی فارسی"
            />

            <div className="pipeline-stages">
              <div className="stage-box">
                <h4>۱. کاراکترهای پنهان در ورودی خام</h4>
                <div>{revealHiddenChars(persianInput)}</div>
              </div>
              <div className="stage-box">
                <h4>۲. خروجی یکدست‌سازی شده</h4>
                <div>{persianAnalysis.normalized || '—'}</div>
              </div>
              <div className="stage-box">
                <h4>۳. تشخیص موتور داخلی</h4>
                <p style={{ margin: '0 0 6px' }}>
                  نوع: <b>{CONTRACT_TYPE_LABELS[persianAnalysis.detectedType]}</b> · ریسک:{' '}
                  <b>{toFa(persianAnalysis.result.riskScore)}/۱۰۰</b>
                </p>
                <div>
                  {persianAnalysis.result.findings.length > 0 ? (
                    persianAnalysis.result.findings.map((f) => (
                      <span key={f.id} className="token-chip">
                        {f.title}
                      </span>
                    ))
                  ) : (
                    <span className="token-chip">تعداد توکن: {toFa(persianAnalysis.tokens.length)}</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 04 PRIVACY */}
        <section id="privacy" className="sec">
          <div className="sec-head">
            <span className="sec-num">04</span>
            <h2 className="sec-title">حریم خصوصی و معماری دوحالته</h2>
            <p className="sec-lede">
              قراردادها حاوی شماره ملی، مبلغ و آدرس هستند؛ به همین دلیل پردازش پیش‌فرض کاملاً محلی است.
            </p>
          </div>

          <div className="lab-shell">
            <div className="story-steps">
              <button
                type="button"
                className={`step-pill ${privacyMode === 'offline' ? 'active' : ''}`}
                onClick={() => setPrivacyMode('offline')}
              >
                حالت آفلاین (پیش‌فرض · خصوصی)
              </button>
              <button
                type="button"
                className={`step-pill ${privacyMode === 'hybrid' ? 'active' : ''}`}
                onClick={() => setPrivacyMode('hybrid')}
              >
                حالت ترکیبی + Gemini (اختیاری)
              </button>
            </div>

            {privacyMode === 'offline' ? (
              <div className="ab-card good">
                <b>مسیر داده:</b> متن قرارداد ← مرورگر خودتان ← موتور قوانین محلی (۱۹ قاعده + ۷ چک‌لیست) ← نمایش نتیجه. <b>هیچ درخواست شبکه‌ای ارسال نمی‌شود</b> و متن شما هیچ‌جا ذخیره نمی‌گردد.
              </div>
            ) : (
              <div className="ab-card" style={{ background: 'var(--gold-soft)' }}>
                <b>مسیر داده:</b> متن یا عکس قرارداد ← ارسال مستقیم با HTTPS به API رسمی Google Gemini با کلید خودتان ← ادغام با نتایج موتور آفلاین. برنامه هیچ سرور واسط یا دیتابیسی ندارد.
              </div>
            )}

            <div className="grid-2" style={{ marginTop: '16px' }}>
              <div className="card">
                <h3>کارهایی که قراردادخوان هرگز نمی‌کند</h3>
                <p>
                  متن قرارداد شما را روی هیچ سرور میانی ذخیره نمی‌کند، نیازی به ورود یا ایمیل ندارد و کلید Gemini را هم فقط اگر خودتان تیک بزنید در <code>localStorage</code> دستگاه خودتان نگه می‌دارد.
                </p>
              </div>
              <div className="card">
                <h3>چرا خواندن عکس نیازمند کلید Gemini است؟</h3>
                <p>
                  برای OCR دقیق روی عکس‌های گوشی از برگه قراردادهای چاپی یا دست‌نویس، مدل چندوجهی نیاز است؛ اما برای متن کپی‌شده همیشه می‌توانید کاملاً آفلاین و رایگان کار کنید.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 05 HONESTY & COMPARISON */}
        <section id="honesty" className="sec">
          <div className="sec-head">
            <span className="sec-num">05</span>
            <h2 className="sec-title">صداقت فنی، محدودیت‌ها و مقایسه</h2>
            <p className="sec-lede">
              این بخش دقیقاً می‌گوید چه بخش‌هایی با تست خودکار آزموده شده‌اند و کجاها باید خودتان یا وکیل بررسی کنید.
            </p>
          </div>

          <div className="honesty-banner">
            <b>شفافیت آزمون:</b> ۵ تست خودکار با <code>node --test</code> روی نرمال‌سازی فارسی، تشخیص نوع قرارداد، ۳ قرارداد نمونه، بندهای جاافتاده و قرارداد متعادل پاس شده‌اند. اما فراخوانی واقعی Gemini API و تحلیل عکس در این نسخه با کلید زنده تست نشده‌اند.
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>بخش</th>
                  <th>وضعیت واقعی بررسی</th>
                  <th>توضیح</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>موتور آفلاین قوانین (۱۹ الگو + ۷ خلأ)</td>
                  <td><span className="status-tag pass">۵ از ۵ تست پاس</span></td>
                  <td>اجراشده با <code>node --test src/engine/analyzer.test.ts</code></td>
                </tr>
                <tr>
                  <td>بیلد چندصفحه‌ای TypeScript + Vite</td>
                  <td><span className="status-tag pass">بیلد موفق</span></td>
                  <td><code>tsc --noEmit</code> و تولید باندل برای <code>/</code> و <code>/app/</code></td>
                </tr>
                <tr>
                  <td>تحلیل عمیق و OCR تصویر با Gemini</td>
                  <td><span className="status-tag warn">کدنویسی‌شده · آزموده‌نشده با کلید زنده</span></td>
                  <td>نیازمند کلید Gemini API خود کاربر و اتصال اینترنت در لحظه اجرا</td>
                </tr>
                <tr>
                  <td>بررسی اصالت سند، پلاک ثبتی و هویت طرفین</td>
                  <td><span className="status-tag limit">خارج از توان ابزار</span></td>
                  <td>استعلام ثبتی، کد رهگیری سامانه املاک و مشاوره وکیل همچنان ضروری است</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="grid-3" style={{ marginBottom: '22px' }}>
            <article className="card">
              <h3>کارهایی که نمی‌کند</h3>
              <p>جایگزین وکیل دادگستری نیست و اگر جمله‌ای با ادبیات کاملاً جدید و خارج از ۱۹ الگوی آفلاین نوشته شود، فقط با Gemini شکار می‌شود.</p>
            </article>
            <article className="card">
              <h3>جعل و استعلام مالکیت</h3>
              <p>ابزار متن قرارداد را تحلیل می‌کند؛ نمی‌تواند تشخیص دهد آیا سند مالکیت یا کد رهگیری بنگاه جعلی است یا خیر.</p>
            </article>
            <article className="card">
              <h3>قوانین اختصاصی صنفی</h3>
              <p>قراردادهای بسیار تخصصی مشارکت در ساخت یا سرقفلی پیچیده نیازمند بررسی حضوری کارشناس حقوقی هستند.</p>
            </article>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ویژگی</th>
                  <th>خواندن دستی</th>
                  <th>چت‌بات عمومی ابری</th>
                  <th className="us">قراردادخوان هوشمند</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th>کارکرد کاملاً آفلاین و خصوصی</th>
                  <td>✓</td>
                  <td>✗ <small>ارسال متن به سرور</small></td>
                  <td className="us">✓ <small>بدون نیاز به اینترنت یا اکانت</small></td>
                </tr>
                <tr>
                  <th>آشنا با تله‌های حقوقی ایران</th>
                  <td>~ <small>نیازمند سواد حقوقی</small></td>
                  <td>~ <small>پراکنده</small></td>
                  <td className="us">✓ <small>کافه خیارات، ودیعه، بیمه، سفته</small></td>
                </tr>
                <tr>
                  <th>تشخیص بندهای مهم جاافتاده</th>
                  <td>✗</td>
                  <td>~</td>
                  <td className="us">✓ <small>چک‌لیست اختصاصی هر قرارداد</small></td>
                </tr>
                <tr>
                  <th>متن اصلاحی آماده برای کپی</th>
                  <td>✗</td>
                  <td>✓</td>
                  <td className="us">✓ <small>یک کلیک + خروجی PDF</small></td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* 06 FAQ */}
        <section id="faq" className="sec">
          <div className="sec-head">
            <span className="sec-num">06</span>
            <h2 className="sec-title">پرسش‌های رایج</h2>
          </div>

          <div className="faq-list">
            <details className="faq-item">
              <summary>آیا برای استفاده حتماً باید کلید Gemini API داشته باشم؟</summary>
              <p>
                خیر. موتور قوانین داخلی کاملاً آفلاین، رایگان و بدون نیاز به کلید API کار می‌کند و همه قراردادهای تایپی را بررسی می‌کند. کلید Gemini فقط برای خواندن عکس برگه یا تحلیل بندهای بسیار خاص اختیاری است.
              </p>
            </details>
            <details className="faq-item">
              <summary>چرا این ابزار روی سفته و قرارداد کار تأکید دارد؟</summary>
              <p>
                بخش بزرگی از شکایت‌های روزمره مردم در ایران سر سفته‌های سفیدامضای استخدامی، حذف بیمه دوره آزمایشی و کسر دلخواه از ودیعه اجاره است؛ قوانین آفلاین دقیقاً روی همین موارد تنظیم شده‌اند.
              </p>
            </details>
            <details className="faq-item">
              <summary>آیا می‌توانم گزارش بررسی را چاپ کنم یا برای طرف مقابل بفرستم؟</summary>
              <p>
                بله. هم کنار هر بند دکمه «کپی متن اصلاحی» وجود دارد و هم دکمه «چاپ / ذخیره PDF» یک گزارش تمیز و خوانا خروجی می‌دهد.
              </p>
            </details>
            <details className="faq-item">
              <summary>متن من بعد از بستن مرورگر باقی می‌ماند؟</summary>
              <p>
                خیر. متن قرارداد شما فقط در حافظه موقت صفحه است و با بستن یا رفرش صفحه پاک می‌شود.
              </p>
            </details>
          </div>
        </section>

        <section className="closing-cta">
          <h2>پیش از امضای بعدی، ۲ دقیقه وقت بگذارید</h2>
          <p className="sec-lede" style={{ margin: '0 auto 18px' }}>
            بدون ثبت‌نام، رایگان و خصوصی؛ متن را بچسبانید و اصلاحات پیشنهادی را تحویل بگیرید.
          </p>
          <a href="app/" className="cta-btn ink">
            ورود به قراردادخوان هوشمند ←
          </a>
        </section>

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
      </main>
    </>
  );
}
