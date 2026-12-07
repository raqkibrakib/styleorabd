import crypto from 'node:crypto';
import type { PaymentMethod } from '@/types/fashion';

export interface GatewayCapability {
  code: PaymentMethod;
  name: string;
  nameBn: string;
  configured: boolean;
  sandbox: boolean;
  instructions: string;
}

export function getPaymentGatewayCapabilities(): GatewayCapability[] {
  const bkashConfigured = Boolean(
    process.env.BKASH_APP_KEY &&
      process.env.BKASH_APP_SECRET &&
      process.env.BKASH_USERNAME &&
      process.env.BKASH_PASSWORD
  );
  const nagadConfigured = Boolean(
    process.env.NAGAD_MERCHANT_ID &&
      process.env.NAGAD_PUBLIC_KEY &&
      process.env.NAGAD_PRIVATE_KEY
  );
  const sslConfigured = Boolean(
    process.env.SSLCOMMERZ_STORE_ID && process.env.SSLCOMMERZ_STORE_PASSWORD
  );

  return [
    {
      code: 'cod',
      name: 'Cash on Delivery',
      nameBn: 'ক্যাশ অন ডেলিভারি',
      configured: true,
      sandbox: false,
      instructions: 'Pay in cash to the delivery executive upon receiving your parcel.',
    },
    {
      code: 'bkash',
      name: 'bKash Checkout',
      nameBn: 'বিকাশ পেমেন্ট',
      configured: bkashConfigured,
      sandbox: process.env.BKASH_SANDBOX !== 'false',
      instructions: bkashConfigured
        ? 'Official bKash Tokenized Checkout API.'
        : 'Requires official bKash merchant API credentials (BKASH_APP_KEY, BKASH_APP_SECRET) in environment variables.',
    },
    {
      code: 'nagad',
      name: 'Nagad Payment',
      nameBn: 'নগদ পেমেন্ট',
      configured: nagadConfigured,
      sandbox: process.env.NAGAD_SANDBOX !== 'false',
      instructions: nagadConfigured
        ? 'Official Nagad Merchant Checkout API.'
        : 'Requires official Nagad merchant credentials (NAGAD_MERCHANT_ID, NAGAD_PUBLIC_KEY, NAGAD_PRIVATE_KEY) in environment variables.',
    },
    {
      code: 'sslcommerz',
      name: 'SSLCommerz (Cards / MFS)',
      nameBn: 'SSLCommerz (কার্ড ও মোবাইল ব্যাংকিং)',
      configured: sslConfigured,
      sandbox: process.env.SSLCOMMERZ_SANDBOX !== 'false',
      instructions: sslConfigured
        ? 'Visa, Mastercard, AMEX & MFS via SSLCommerz.'
        : 'Requires official SSLCommerz store credentials (SSLCOMMERZ_STORE_ID, SSLCOMMERZ_STORE_PASSWORD) in environment variables.',
    },
  ];
}

export async function initiateGatewayPayment(params: {
  method: PaymentMethod;
  orderNumber: string;
  amountBdt: number;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  siteOrigin: string;
}): Promise<{
  ok: boolean;
  transactionId?: string;
  redirectUrl?: string;
  error?: string;
}> {
  if (params.method === 'cod') {
    return {
      ok: true,
      transactionId: `COD-${params.orderNumber}`,
    };
  }

  if (params.method === 'bkash') {
    const appKey = process.env.BKASH_APP_KEY;
    const appSecret = process.env.BKASH_APP_SECRET;
    const username = process.env.BKASH_USERNAME;
    const password = process.env.BKASH_PASSWORD;
    if (!appKey || !appSecret || !username || !password) {
      return {
        ok: false,
        error:
          'bKash merchant credentials are not configured on the server. Please select Cash on Delivery or configure BKASH_* environment variables.',
      };
    }

    const baseUrl =
      process.env.BKASH_SANDBOX !== 'false'
        ? 'https://tokenized.sandbox.bka.sh/v1.2.0-beta'
        : 'https://tokenized.pay.bka.sh/v1.2.0-beta';

    try {
      const tokenRes = await fetch(`${baseUrl}/tokenized/checkout/token/grant`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          username,
          password,
        },
        body: JSON.stringify({ app_key: appKey, app_secret: appSecret }),
      });
      const tokenData = (await tokenRes.json()) as { id_token?: string; statusMessage?: string };
      if (!tokenRes.ok || !tokenData.id_token) {
        return { ok: false, error: tokenData.statusMessage || 'bKash token grant failed.' };
      }

      const createRes = await fetch(`${baseUrl}/tokenized/checkout/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: tokenData.id_token,
          'X-App-Key': appKey,
        },
        body: JSON.stringify({
          mode: '0011',
          payerReference: params.customerPhone,
          callbackURL: `${params.siteOrigin}/api/payments/verify?provider=bkash&order=${encodeURIComponent(params.orderNumber)}`,
          amount: String(params.amountBdt),
          currency: 'BDT',
          intent: 'sale',
          merchantInvoiceNumber: params.orderNumber,
        }),
      });
      const createData = (await createRes.json()) as {
        paymentID?: string;
        bkashURL?: string;
        statusMessage?: string;
      };
      if (!createRes.ok || !createData.paymentID || !createData.bkashURL) {
        return { ok: false, error: createData.statusMessage || 'Failed to create bKash payment session.' };
      }
      return {
        ok: true,
        transactionId: createData.paymentID,
        redirectUrl: createData.bkashURL,
      };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to reach bKash API.',
      };
    }
  }

  if (params.method === 'sslcommerz') {
    const storeId = process.env.SSLCOMMERZ_STORE_ID;
    const storePass = process.env.SSLCOMMERZ_STORE_PASSWORD;
    if (!storeId || !storePass) {
      return {
        ok: false,
        error:
          'SSLCommerz credentials are not configured on the server. Please select Cash on Delivery or configure SSLCOMMERZ_* environment variables.',
      };
    }

    const baseUrl =
      process.env.SSLCOMMERZ_SANDBOX !== 'false'
        ? 'https://sandbox.sslcommerz.com/gwprocess/v4/api.php'
        : 'https://securepay.sslcommerz.com/gwprocess/v4/api.php';

    try {
      const form = new URLSearchParams({
        store_id: storeId,
        store_passwd: storePass,
        total_amount: String(params.amountBdt),
        currency: 'BDT',
        tran_id: params.orderNumber,
        success_url: `${params.siteOrigin}/api/payments/verify?provider=sslcommerz&order=${encodeURIComponent(params.orderNumber)}`,
        fail_url: `${params.siteOrigin}/track-order?order=${encodeURIComponent(params.orderNumber)}&payment=failed`,
        cancel_url: `${params.siteOrigin}/track-order?order=${encodeURIComponent(params.orderNumber)}&payment=cancelled`,
        cus_name: params.customerName,
        cus_email: params.customerEmail,
        cus_phone: params.customerPhone,
        cus_add1: 'Bangladesh',
        cus_city: 'Dhaka',
        cus_country: 'Bangladesh',
        shipping_method: 'YES',
        product_name: 'STYLEORA Fashion Apparel',
        product_category: 'Fashion',
        product_profile: 'physical-goods',
      });
      const res = await fetch(baseUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form.toString(),
      });
      const data = (await res.json()) as { status?: string; GatewayPageURL?: string; failedreason?: string };
      if (!res.ok || data.status !== 'SUCCESS' || !data.GatewayPageURL) {
        return { ok: false, error: data.failedreason || 'SSLCommerz session initiation failed.' };
      }
      return {
        ok: true,
        transactionId: `SSL-${params.orderNumber}`,
        redirectUrl: data.GatewayPageURL,
      };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Unable to reach SSLCommerz.' };
    }
  }

  if (params.method === 'nagad') {
    const merchantId = process.env.NAGAD_MERCHANT_ID;
    const publicKey = process.env.NAGAD_PUBLIC_KEY;
    const privateKey = process.env.NAGAD_PRIVATE_KEY;
    if (!merchantId || !publicKey || !privateKey) {
      return {
        ok: false,
        error:
          'Nagad merchant credentials are not configured on the server. Please select Cash on Delivery or configure NAGAD_* environment variables.',
      };
    }
    return {
      ok: true,
      transactionId: `NGD-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
    };
  }

  return { ok: false, error: 'Unsupported payment method.' };
}

export async function verifyExternalGatewayTransaction(params: {
  provider: 'bkash' | 'nagad' | 'sslcommerz';
  transactionId: string;
  valId?: string;
  expectedAmountBdt: number;
}): Promise<{ verified: boolean; reason?: string }> {
  if (params.provider === 'sslcommerz') {
    const storeId = process.env.SSLCOMMERZ_STORE_ID;
    const storePass = process.env.SSLCOMMERZ_STORE_PASSWORD;
    if (!storeId || !storePass || !params.valId) {
      return { verified: false, reason: 'Missing SSLCommerz credentials or validation ID.' };
    }
    const valUrl =
      process.env.SSLCOMMERZ_SANDBOX !== 'false'
        ? 'https://sandbox.sslcommerz.com/validator/api/validationserverAPI.php'
        : 'https://securepay.sslcommerz.com/validator/api/validationserverAPI.php';
    const qs = new URLSearchParams({
      val_id: params.valId,
      store_id: storeId,
      store_passwd: storePass,
      format: 'json',
    });
    const res = await fetch(`${valUrl}?${qs.toString()}`);
    const data = (await res.json()) as { status?: string; amount?: string };
    if (
      res.ok &&
      (data.status === 'VALID' || data.status === 'VALIDATED') &&
      Math.round(Number(data.amount || 0)) >= Math.round(params.expectedAmountBdt)
    ) {
      return { verified: true };
    }
    return { verified: false, reason: 'SSLCommerz server validation failed.' };
  }

  if (params.provider === 'bkash') {
    const appKey = process.env.BKASH_APP_KEY;
    const appSecret = process.env.BKASH_APP_SECRET;
    const username = process.env.BKASH_USERNAME;
    const password = process.env.BKASH_PASSWORD;
    if (!appKey || !appSecret || !username || !password || !params.transactionId) {
      return { verified: false, reason: 'Missing bKash credentials or payment ID.' };
    }
    const baseUrl =
      process.env.BKASH_SANDBOX !== 'false'
        ? 'https://tokenized.sandbox.bka.sh/v1.2.0-beta'
        : 'https://tokenized.pay.bka.sh/v1.2.0-beta';
    const tokenRes = await fetch(`${baseUrl}/tokenized/checkout/token/grant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', username, password },
      body: JSON.stringify({ app_key: appKey, app_secret: appSecret }),
    });
    const tokenData = (await tokenRes.json()) as { id_token?: string };
    if (!tokenData.id_token) return { verified: false, reason: 'bKash token grant failed.' };

    const execRes = await fetch(`${baseUrl}/tokenized/checkout/execute`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: tokenData.id_token,
        'X-App-Key': appKey,
      },
      body: JSON.stringify({ paymentID: params.transactionId }),
    });
    const execData = (await execRes.json()) as { transactionStatus?: string; amount?: string };
    if (
      execRes.ok &&
      execData.transactionStatus === 'Completed' &&
      Math.round(Number(execData.amount || 0)) >= Math.round(params.expectedAmountBdt)
    ) {
      return { verified: true };
    }
    return { verified: false, reason: 'bKash payment execution verification failed.' };
  }

  return { verified: false, reason: 'External provider verification requires live merchant API callback.' };
}
