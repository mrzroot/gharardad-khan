import { useEffect, useState } from 'react';

interface ExhibitSample {
  id: 'sample-rent' | 'sample-employment' | 'sample-sale';
  label: string;
  lines: string[];
  findings: Array<{
    id: string;
    label: string;
    summary: string;
    lineIndex: number;
  }>;
}

const EXHIBIT_SAMPLES: ExhibitSample[] = [
  {
    id: 'sample-rent',
    label: 'اجاره‌نامه',
    lines: [
      '۱- مدت اجاره یک سال و مبلغ ودیعه ۵۰۰ میلیون تومان است.',
      '۲- موجر هر زمان به صورت یک طرفه حق فسخ قرارداد را دارد.',
      '۳- کلیه تعمیرات اساسی ساختمان بر عهده مستأجر است.',
      '۴- تخلیه و تحویل کلید پیش از استرداد ودیعه انجام می‌شود.',
    ],
    findings: [
      {
        id: 'f1',
        label: 'پرخطر · فسخ یک‌طرفه',
        summary: 'موجر بدون دلیل و مهلت کافی می‌تواند قرارداد را به هم بزند.',
        lineIndex: 1,
      },
      {
        id: 'f2',
        label: 'پرخطر · تعمیرات اساسی',
        summary: 'هزینه لوله، پکیج و تأسیسات اصلی قانوناً با مالک است.',
        lineIndex: 2,
      },
      {
        id: 'f3',
        label: 'پرخطر · عودت ودیعه',
        summary: 'تحویل کلید باید هم‌زمان با پس‌گرفتن ودیعه باشد.',
        lineIndex: 3,
      },
    ],
  },
  {
    id: 'sample-employment',
    label: 'قرارداد کار',
    lines: [
      '۱- کارمند یک فقره سفته سفیدامضا و بدون تاریخ تحویل می‌دهد.',
      '۲- حقوق شامل عیدی و سنوات است و اضافه‌کاری تعلق نمی‌گیرد.',
      '۳- در ۳ ماه دوره آزمایشی عدم شمول بیمه برقرار است.',
      '۴- جریمه استعفا معادل ۳ ماه کل حقوق تعیین می‌گردد.',
    ],
    findings: [
      {
        id: 'e1',
        label: 'پرخطر · سفته سفید',
        summary: 'روی سفته حتماً عبارت «بابت ضمانت و غیرقابل انتقال» بنویسید.',
        lineIndex: 0,
      },
      {
        id: 'e2',
        label: 'پرخطر · حذف بیمه',
        summary: 'طبق قانون کار، بیمه از روز اول حتی در دوره آزمایشی الزامی است.',
        lineIndex: 2,
      },
      {
        id: 'e3',
        label: 'پرخطر · جریمه استعفا',
        summary: 'استعفا با اطلاع ۳۰ روزه حق قانونی کارمند است.',
        lineIndex: 3,
      },
    ],
  },
  {
    id: 'sample-sale',
    label: 'قولنامه',
    lines: [
      '۱- پرداخت کامل ثمن در زمان امضای قولنامه انجام می‌شود.',
      '۲- اسقاط کافه خیارات حتی خیار غبن فاحش ساقط گردید.',
      '۳- تنظیم سند رسمی هر زمان که فروشنده آماده بود انجام می‌شود.',
      '۴- مشخصات تکمیلی بعداً تکمیل می‌شود.',
    ],
    findings: [
      {
        id: 's1',
        label: 'پرخطر · پرداخت کامل',
        summary: 'بخشی از مبلغ را تا زمان تنظیم سند رسمی در دفترخانه نگه دارید.',
        lineIndex: 0,
      },
      {
        id: 's2',
        label: 'پرخطر · کافه خیارات',
        summary: 'خیار عیب پنهان، تدلیس و غبن فاحش نباید ساقط شود.',
        lineIndex: 1,
      },
      {
        id: 's3',
        label: 'نیازمند توجه · زمان محضر',
        summary: 'تاریخ دقیق و شماره دفترخانه باید در مبایعه‌نامه قید شود.',
        lineIndex: 2,
      },
    ],
  },
];

export default function IntroApp() {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [activeSampleId, setActiveSampleId] = useState<ExhibitSample['id']>('sample-rent');
  const [selectedFindingIdx, setSelectedFindingIdx] = useState(0);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const activeSample = EXHIBIT_SAMPLES.find((s) => s.id === activeSampleId) ?? EXHIBIT_SAMPLES[0];
  const activeFinding = activeSample.findings[selectedFindingIdx] ?? activeSample.findings[0];

  const handleSelectSample = (id: ExhibitSample['id']) => {
    setActiveSampleId(id);
    setSelectedFindingIdx(0);
  };

  return (
    <div className="intro-layout">
      <header className="rail">
        <a href="#main" className="brand-lockup">
          <span className="brand-mark" aria-hidden="true">
            <span />
            <span className="hl" />
            <span className="short" />
          </span>
          <span>قراردادخوان</span>
        </a>

        <nav className="rail-nav" aria-label="بخش‌های معرفی">
          <a href="#demo" className="rail-link">
            نمایش
          </a>
          <a href="#how" className="rail-link">
            روش کار
          </a>
          <a href="#results" className="rail-link">
            پوشش و آزمون
          </a>
          <a href="#questions" className="rail-link">
            پرسش‌ها
          </a>
        </nav>

        <div className="rail-footer">
          <div className="rail-footer-links">
            <a href="https://github.com/mrzroot/gharardad-khan" target="_blank" rel="noreferrer">
              GitHub
            </a>
            <a href="https://mrzroot.github.io/#work" target="_blank" rel="noreferrer">
              پورتفولیو
            </a>
          </div>
          <button
            type="button"
            className="theme-btn"
            onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
          >
            {theme === 'light' ? 'پوستهٔ تیره' : 'پوستهٔ روشن'}
          </button>
        </div>
      </header>

      <main id="main" className="intro-main">
        <section id="demo" className="section hero-grid">
          <div>
            <h1 className="hero-title">
              قرارداد را بخوان.
              <em>بندهای پرخطر را ببین.</em>
            </h1>
            <p className="hero-subtitle">
              متن اجاره‌نامه، قرارداد کار، قولنامه یا شرایط سفته را وارد کنید تا بندهای یک‌طرفه، جاافتاده و پرریسک با زبان ساده مشخص شوند و متن اصلاحی آماده بگیرید.
            </p>
            <div className="cta-row">
              <a href="app/" className="button primary">
                باز کردن ابزار
              </a>
              <a href="#preview" className="button">
                امتحان نمونه
              </a>
            </div>
            <ul className="reassurance">
              <li>آفلاین و خصوصی</li>
              <li>بدون ثبت‌نام</li>
              <li>متن اصلاحی آماده</li>
            </ul>
          </div>

          <div id="preview" className="exhibit">
            <div className="exhibit-top">
              <span className="exhibit-label">از متن قرارداد تا هشدار</span>
              <span className="exhibit-tag">نمونهٔ ساختگی</span>
            </div>

            <div className="sample-tabs" role="tablist" aria-label="انتخاب قرارداد نمونه">
              {EXHIBIT_SAMPLES.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  role="tab"
                  aria-selected={sample.id === activeSample.id}
                  className={`sample-tab ${sample.id === activeSample.id ? 'active' : ''}`}
                  onClick={() => handleSelectSample(sample.id)}
                >
                  {sample.label}
                </button>
              ))}
            </div>

            <div className="exhibit-panels">
              <div className="glass-panel">
                <div className="panel-heading">متن قرارداد</div>
                <div className="source-lines">
                  {activeSample.lines.map((line, idx) => (
                    <div
                      key={idx}
                      className={`source-line ${activeFinding.lineIndex === idx ? 'highlighted' : ''}`}
                    >
                      {line}
                    </div>
                  ))}
                </div>
              </div>

              <div className="beam-connector" aria-hidden="true">
                <span className="beam-dot" />
              </div>

              <div className="glass-panel">
                <div className="panel-heading">هشدار و اصلاح پیشنهادی</div>
                <div className="result-rows">
                  {activeSample.findings.map((finding, idx) => (
                    <button
                      key={finding.id}
                      type="button"
                      className={`result-row ${idx === selectedFindingIdx ? 'active' : ''}`}
                      onClick={() => setSelectedFindingIdx(idx)}
                    >
                      <span className="result-row-label">{finding.label}</span>
                      <span className="result-row-value">{finding.summary}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="exhibit-bottom">
              <span>یک ردیف از هشدارها را بزن تا بند منبع روشن شود.</span>
              <a href={`app/?sample=${activeSample.id}`} className="exhibit-open-link">
                باز کردن همین نمونه ←
              </a>
            </div>
          </div>
        </section>

        <section id="how" className="section">
          <h2 className="sec-title">پیش از امضا، این سه کار کافی است</h2>
          <p className="sec-lead">
            برای اجاره‌نامه، قرارداد کار، مبایعه‌نامه یا تضمین سفته بدون پیچیدگی حقوقی بررسی انجام دهید.
          </p>

          <div className="steps-grid">
            <article className="step-card">
              <div className="step-badge">۱</div>
              <h3>متن یا عکس قرارداد را بگذار</h3>
              <p>
                متن قرارداد را جای‌گذاری کنید یا اگر کلید Gemini را فعال کرده‌اید، عکس صفحه قرارداد را بارگذاری کنید.
              </p>
            </article>
            <article className="step-card">
              <div className="step-badge">۲</div>
              <h3>بندهای پرخطر و جاافتاده را ببین</h3>
              <p>
                موتور قوانین حقوقی ایران بندهای یک‌طرفه، جریمه‌های سنگین و شروط حفاظتی فراموش‌شده را نشان می‌دهد.
              </p>
            </article>
            <article className="step-card">
              <div className="step-badge">۳</div>
              <h3>متن اصلاحی را کپی یا چاپ کن</h3>
              <p>
                برای هر بند خطرناک، یک پیشنهاد جایگزین متعادل می‌گیرید تا پیش از امضا در متن اصلاح کنید.
              </p>
            </article>
          </div>
        </section>

        <section id="results" className="section results-grid">
          <div>
            <h2 className="sec-title">پوشش موتور داخلی و آزمون‌ها</h2>
            <p className="sec-lead">
              موتور آفلاین روی ۱۹ الگوی پرخطر واقعی قراردادهای ایران و ۷ بررسی بندهای جاافتاده کار می‌کند و در ۵ تست خودکار روی قراردادهای نمونه و متعادل تایید شده است.
            </p>
            <p className="caveat">
              نکته مهم: این ابزار یک دستیار آگاهی‌رسان است و جایگزین بررسی وکیل دادگستری در معاملات ملکی یا تجاری سنگین نیست؛ دقت تحلیل تصویر نیز به کیفیت عکس و مدل Gemini بستگی دارد.
            </p>
          </div>

          <div className="chart-card">
            <div className="bar-row">
              <div className="bar-meta">
                <span>تست‌های خودکار موتور آفلاین</span>
                <span>۵ از ۵</span>
              </div>
              <div className="bar-track">
                <div className="bar-fill" style={{ width: '100%' }} />
              </div>
            </div>
            <div className="bar-row">
              <div className="bar-meta">
                <span>قوانین پرخطر و بندهای حفاظتی</span>
                <span>۲۶ مورد</span>
              </div>
              <div className="bar-track">
                <div className="bar-fill baseline" style={{ width: '86%' }} />
              </div>
            </div>
            <p className="chart-caption">
              تشخیص نوع قرارداد، نرمال‌سازی حروف عربی/فارسی و امتیازدهی ریسک به‌صورت ۱۰۰٪ محلی
            </p>
          </div>
        </section>

        <section id="questions" className="section">
          <h2 className="sec-title">پرسش‌های رایج</h2>
          <div className="faq-list">
            <details className="faq-item">
              <summary>متن قرارداد من کجا پردازش می‌شود؟</summary>
              <p>
                در حالت پیش‌فرض (آفلاین)، کل تحلیل متن داخل مرورگر خودتان انجام می‌شود و هیچ داده‌ای به هیچ سروری ارسال نمی‌گردد. تنها اگر خودتان کلید Gemini API وارد کنید، تحلیل عمیق یا عکس قرارداد مستقیم به Google Gemini فرستاده می‌شود.
              </p>
            </details>
            <details className="faq-item">
              <summary>آیا می‌توانم از عکس برگه قرارداد استفاده کنم؟</summary>
              <p>
                بله؛ کافی است در بخش تنظیمات ابزار یک کلید Gemini API وارد کنید تا عکس قرارداد خوانده و تحلیل شود. برای متن تایپی نیازی به هیچ کلیدی نیست.
              </p>
            </details>
            <details className="faq-item">
              <summary>اگر قرارداد امتیاز کم‌خطر گرفت یعنی حتماً امن است؟</summary>
              <p>
                خیر؛ موتور داخلی رایج‌ترین تله‌های قراردادی را پیدا می‌کند اما ممکن است شروط اختصاصی یا اعداد و پلاک‌های ثبتی اشتباه باشند. پیش از امضای نهایی همیشه مدارک مالکیت، کد رهگیری و هویت طرف مقابل را بررسی کنید.
              </p>
            </details>
          </div>
        </section>

        <footer className="intro-footer">
          <a
            href="https://mrzroot.github.io/"
            target="_blank"
            rel="noreferrer"
            className="mrz-mark"
            aria-label="پورتفولیوی محمدرضا زارع"
          >
            MRZ
          </a>
          <div className="footer-links">
            <a href="app/">باز کردن ابزار</a>
            <a href="https://github.com/mrzroot/gharardad-khan" target="_blank" rel="noreferrer">
              کد پروژه
            </a>
          </div>
        </footer>
      </main>
    </div>
  );
}
