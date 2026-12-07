import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { formatBdt, toBengaliDigits, validateBangladeshPhone } from './bangladesh';

describe('Bangladesh formatting and validation utilities', () => {
  it('converts Western digits to Bengali digits cleanly', () => {
    assert.equal(toBengaliDigits(1250), '১২৫০');
    assert.equal(toBengaliDigits('24-48H'), '২৪-৪৮H');
  });

  it('formats BDT currency properly in both Bangla and English', () => {
    assert.equal(formatBdt(1890, 'bn'), '৳১,৮৯০');
    assert.equal(formatBdt(1890, 'en'), '৳1,890');
  });

  it('validates and normalizes Bangladesh mobile numbers', () => {
    const localNum = validateBangladeshPhone('01712-345678');
    assert.equal(localNum.valid, true);
    assert.equal(localNum.normalized, '+8801712345678');

    const intlNum = validateBangladeshPhone('+8801812345678');
    assert.equal(intlNum.valid, true);
    assert.equal(intlNum.normalized, '+8801812345678');

    const badNum = validateBangladeshPhone('01199999999');
    assert.equal(badNum.valid, false);
  });
});
