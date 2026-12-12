import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWhatsAppCartMessage,
  CARD_BORDER_PALETTE,
  formatBdt,
  getCardBorderTheme,
  getCategoryLabel,
  resolveBangladeshCoordinates,
  toBengaliDigits,
  validateBangladeshPhone,
} from './bangladesh';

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

  it('resolves hub, district, and fallback coordinates accurately', () => {
    assert.deepEqual(resolveBangladeshCoordinates('Dhaka', 'Banani'), {
      lat: 23.7937,
      lng: 90.4066,
    });
    assert.deepEqual(resolveBangladeshCoordinates('Dhaka', 'Uttara'), {
      lat: 23.8759,
      lng: 90.3795,
    });
    assert.deepEqual(resolveBangladeshCoordinates('Chattogram'), {
      lat: 22.3569,
      lng: 91.7832,
    });
    assert.deepEqual(resolveBangladeshCoordinates('UnknownDistrict'), {
      lat: 23.7937,
      lng: 90.4066,
    });
  });

  it('returns localized category labels in Bangla and English', () => {
    assert.equal(getCategoryLabel('panjabi', 'bn'), 'পাঞ্জাবি');
    assert.equal(getCategoryLabel('panjabi', 'en'), 'Panjabi');
    assert.equal(getCategoryLabel('panjabi', 'en', 'Festive Panjabi'), 'Festive Panjabi');
    assert.equal(getCategoryLabel('custom-cat', 'bn', 'Custom'), 'Custom');
  });

  it('cycles card border palette themes cleanly for any product index or ID', () => {
    assert.equal(getCardBorderTheme(0).id, CARD_BORDER_PALETTE[0].id);
    assert.equal(getCardBorderTheme(1).id, CARD_BORDER_PALETTE[1].id);
    assert.equal(getCardBorderTheme(4).id, CARD_BORDER_PALETTE[0].id);
    assert.equal(getCardBorderTheme(-2).id, CARD_BORDER_PALETTE[2].id);
  });

  it('formats WhatsApp quick-order cart summaries in Bangla and English', () => {
    const bnMsg = buildWhatsAppCartMessage({
      lang: 'bn',
      brandName: 'STYLEORA',
      items: [{ productName: 'Shirt', productNameBn: 'লিনেন শার্ট', size: 'M', color: 'Black', quantity: 2, unitPrice: 1200 }],
      subtotal: 2400,
      deliveryCharge: 70,
      area: 'Banani',
      district: 'Dhaka',
    });
    assert.match(bnMsg, /STYLEORA অর্ডার অনুরোধ/);
    assert.match(bnMsg, /লিনেন শার্ট \(Black, M\) x2/);
    assert.match(bnMsg, /৳২,৪৭০/);

    const enMsg = buildWhatsAppCartMessage({
      lang: 'en',
      items: [{ productName: 'Shirt', size: 'L', color: 'White', quantity: 1, unitPrice: 3500 }],
      subtotal: 3500,
      deliveryCharge: 0,
      area: 'Gulshan 2',
      district: 'Dhaka',
    });
    assert.match(enMsg, /STYLEORA Quick Order/);
    assert.match(enMsg, /৳3,500/);
  });
});

