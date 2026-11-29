import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeOffline } from './analyzer.ts';
import { detectContractType, normalizePersian } from './rules.ts';
import { SAMPLE_CONTRACTS } from './samples.ts';

describe('normalizePersian', () => {
  it('normalizes Arabic kaf/yeh, digits, and ZWNJ', () => {
    const input = 'اجاره‌نامه مسكوني به مبلغ ۵۰۰ ميليون تومان';
    const normalized = normalizePersian(input);
    assert.equal(normalized, 'اجاره نامه مسکونی به مبلغ 500 میلیون تومان');
  });
});

describe('detectContractType', () => {
  it('classifies rent, employment, sale, and promissory contracts accurately', () => {
    assert.equal(detectContractType(SAMPLE_CONTRACTS[0].text), 'rent');
    assert.equal(detectContractType(SAMPLE_CONTRACTS[1].text), 'employment');
    assert.equal(detectContractType(SAMPLE_CONTRACTS[2].text), 'sale');
    assert.equal(
      detectContractType('یک فقره سفته بابت ضمانت حسن انجام کار بدون ظهرنویسی صادر شد.'),
      'promissory',
    );
  });
});

describe('analyzeOffline', () => {
  it('flags high-severity risks and risk score > 40 on all sample contracts', () => {
    for (const sample of SAMPLE_CONTRACTS) {
      const result = analyzeOffline(sample.text, 'auto');
      assert.equal(result.contractType, sample.type);
      assert.ok(result.riskScore > 40, `${sample.id} score was ${result.riskScore}`);
      assert.ok(
        result.findings.some((f) => f.severity === 'high'),
        `${sample.id} should have at least one high severity finding`,
      );
    }
  });

  it('detects missing clauses when key protections are absent', () => {
    const bareRent = 'این اجاره‌نامه بین موجر و مستأجر برای یک سال با مبلغ ودیعه ۱۰۰ میلیون تنظیم شد.';
    const result = analyzeOffline(bareRent, 'rent');
    assert.ok(result.missingClauses.some((m) => m.id === 'missing-rent-inventory'));
    assert.ok(result.missingClauses.some((m) => m.id === 'missing-rent-deposit-return'));
  });

  it('returns low risk level for a balanced contract', () => {
    const safeRent = `اجاره‌نامه مسکونی
    موجر و مستأجر توافق کردند که مبلغ ودیعه هم‌زمان با تخلیه و تحویل کلید استرداد و عودت داده شود.
    تعمیرات اساسی بر عهده موجر است و ملک طبق صورتجلسه تحویل و وضعیت ملک سالم تحویل شد.
    فسخ قرارداد صرفاً با توافق کتبی طرفین انجام می‌شود.`;
    const result = analyzeOffline(safeRent, 'rent');
    assert.equal(result.riskLevel, 'low');
    assert.equal(result.findings.length, 0);
    assert.equal(result.missingClauses.length, 0);
  });
});
