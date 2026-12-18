import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PAYMENT_METHOD_ORDER,
  getMerchantWalletNumber,
  isMfsPaymentMethod,
  isPaymentMethodEnabled,
  normalizeTrxId,
  validateManualMfsInput,
} from './payments-ui';

test('PAYMENT_METHOD_ORDER includes COD, bKash, Nagad, Rocket, Upay, and SSLCommerz', () => {
  assert.deepEqual(PAYMENT_METHOD_ORDER, [
    'cod',
    'bkash',
    'nagad',
    'rocket',
    'upay',
    'sslcommerz',
  ]);
  assert.equal(isMfsPaymentMethod('bkash'), true);
  assert.equal(isMfsPaymentMethod('nagad'), true);
  assert.equal(isMfsPaymentMethod('rocket'), true);
  assert.equal(isMfsPaymentMethod('upay'), true);
  assert.equal(isMfsPaymentMethod('cod'), false);
  assert.equal(isMfsPaymentMethod('sslcommerz'), false);
});

test('validateManualMfsInput enforces valid BD phone and TrxID length for MFS methods', () => {
  const badPhone = validateManualMfsInput('bkash', '12345', 'BL72X9K4QM', 'en');
  assert.equal(badPhone.valid, false);

  const badTrx = validateManualMfsInput('nagad', '01712345678', '123', 'en');
  assert.equal(badTrx.valid, false);

  const okRocket = validateManualMfsInput('rocket', '01812345678', ' rk-98a76b ', 'en');
  assert.equal(okRocket.valid, true);
  assert.equal(okRocket.normalizedTrxId, 'RK-98A76B');
  assert.equal(okRocket.normalizedPhone, '+8801812345678');

  const okCod = validateManualMfsInput('cod', '', '', 'en');
  assert.equal(okCod.valid, true);
});

test('normalizeTrxId strips unsafe characters and uppercases', () => {
  assert.equal(normalizeTrxId(' bl72<script>x9 '), 'BL72SCRIPTX9');
});

test('isPaymentMethodEnabled defaults unset rocket/upay flags to true and respects false', () => {
  assert.equal(isPaymentMethodEnabled('rocket', {}), true);
  assert.equal(isPaymentMethodEnabled('upay', { upayEnabled: false }), false);
  assert.equal(isPaymentMethodEnabled('bkash', { bkashEnabled: false }), false);
});

test('getMerchantWalletNumber prefers explicit wallet setting then local fallback phone', () => {
  assert.equal(
    getMerchantWalletNumber('bkash', { bkashNumber: '01711223344', supportPhone: '+8801700000000' }),
    '01711223344'
  );
  assert.equal(
    getMerchantWalletNumber('nagad', { whatsappNumber: '8801911223344' }),
    '01911223344'
  );
});
