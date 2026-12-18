import type { PaymentMethod } from '@/types/fashion';
import { validateManualMfsInput } from '@/lib/payments-ui';

export interface GatewayCapability {
  code: PaymentMethod;
  name: string;
  nameBn: string;
  configured: boolean;
  liveApiConfigured: boolean;
  mode: 'cod' | 'gateway' | 'manual';
  sandbox: boolean;
  instructions: string;
  instructionsBn: string;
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
      name: 'Cash on Delivery (COD)',
      nameBn: 'ক্যাশ অন ডেলিভারি (COD)',
      configured: true,
      liveApiConfigured: true,
      mode: 'cod',
      sandbox: false,
      instructions: 'Pay in cash to the delivery rider upon receiving your parcel.',
      instructionsBn: 'পণ্য হাতে পাওয়ার পর ডেলিভারি রাইডারের কাছে নগদ টাকা পরিশোধ করুন।',
    },
    {
      code: 'bkash',
      name: 'bKash',
      nameBn: 'বিকাশ (bKash)',
      configured: true,
      liveApiConfigured: bkashConfigured,
      mode: bkashConfigured ? 'gateway' : 'manual',
      sandbox: bkashConfigured ? process.env.BKASH_SANDBOX !== 'false' : false,
      instructions: bkashConfigured
        ? 'Pay securely via official bKash Tokenized Checkout.'
        : 'Send Money via bKash app or *247#, then enter your sender number & TrxID.',
      instructionsBn: bkashConfigured
        ? 'অফিশিয়াল বিকাশ চেকআউটে নিরাপদে পেমেন্ট করুন।'
        : 'বিকাশ অ্যাপ বা *247# থেকে সেন্ড মানি করে আপনার নম্বর ও TrxID দিন।',
    },
    {
      code: 'nagad',
      name: 'Nagad',
      nameBn: 'নগদ (Nagad)',
      configured: true,
      liveApiConfigured: nagadConfigured,
      mode: nagadConfigured ? 'gateway' : 'manual',
      sandbox: nagadConfigured ? process.env.NAGAD_SANDBOX !== 'false' : false,
      instructions: nagadConfigured
        ? 'Pay securely via official Nagad Merchant Checkout.'
        : 'Send Money via Nagad app or *167#, then enter your sender number & TrxID.',
      instructionsBn: nagadConfigured
        ? 'অফিশিয়াল নগদ চেকআউটে নিরাপদে পেমেন্ট করুন।'
        : 'নগদ অ্যাপ বা *167# থেকে সেন্ড মানি করে আপনার নম্বর ও TrxID দিন।',
    },
    {
      code: 'rocket',
      name: 'DBBL Rocket',
      nameBn: 'রকেট (Rocket)',
      configured: true,
      liveApiConfigured: false,
      mode: 'manual',
      sandbox: false,
      instructions: 'Send Money via Rocket app or *322#, then enter your sender number & TrxID.',
      instructionsBn: 'রকেট অ্যাপ বা *322# থেকে সেন্ড মানি করে আপনার নম্বর ও TrxID দিন।',
    },
    {
      code: 'upay',
      name: 'Upay',
      nameBn: 'উপায় (Upay)',
      configured: true,
      liveApiConfigured: false,
      mode: 'manual',
      sandbox: false,
      instructions: 'Send Money via Upay app or *268#, then enter your sender number & TrxID.',
      instructionsBn: 'উপায় অ্যাপ বা *268# থেকে সেন্ড মানি করে আপনার নম্বর ও TrxID দিন।',
    },
    {
      code: 'sslcommerz',
      name: 'Cards / SSLCommerz',
      nameBn: 'কার্ড / SSLCommerz',
      configured: sslConfigured,
      liveApiConfigured: sslConfigured,
      mode: 'gateway',
      sandbox: sslConfigured ? process.env.SSLCOMMERZ_SANDBOX !== 'false' : false,
      instructions: sslConfigured
        ? 'Visa, Mastercard, AMEX & Net Banking via SSLCommerz.'
        : 'Add SSLCOMMERZ_STORE_ID & SSLCOMMERZ_STORE_PASSWORD to enable online card payments.',
      instructionsBn: sslConfigured
        ? 'ভিসা, মাস্টারকার্ড, অ্যামেক্স ও নেট ব্যাংকিং পেমেন্ট।'
        : 'কার্ড পেমেন্ট চালু করতে সার্ভারে SSLCommerz কী সেট করতে হবে; এখন বিকাশ/নগদ/রকেট/উপায় বা COD ব্যবহার করুন।',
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
  senderPhone?: string;
  trxId?: string;
}): Promise<{
  ok: boolean;
  mode?: 'cod' | 'gateway' | 'manual';
  transactionId?: string;
  senderNumber?: string;
  isSandbox?: boolean;
  redirectUrl?: string;
  error?: string;
}> {
  if (params.method === 'cod') {
    return {
      ok: true,
      mode: 'cod',
      transactionId: `COD-${params.orderNumber}`,
      isSandbox: false,
    };
  }

  if (params.method === 'bkash') {
    const appKey = process.env.BKASH_APP_KEY;
    const appSecret = process.env.BKASH_APP_SECRET;
    const username = process.env.BKASH_USERNAME;
    const password = process.env.BKASH_PASSWORD;

    if (appKey && appSecret && username && password) {
      const isSandbox = process.env.BKASH_SANDBOX !== 'false';
      const baseUrl = isSandbox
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
          return {
            ok: false,
            error: createData.statusMessage || 'Failed to create bKash payment session.',
          };
        }
        return {
          ok: true,
          mode: 'gateway',
          transactionId: createData.paymentID,
          redirectUrl: createData.bkashURL,
          isSandbox,
        };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Unable to reach bKash API.',
        };
      }
    }

    const check = validateManualMfsInput('bkash', params.senderPhone || '', params.trxId || '');
    if (!check.valid) {
      return { ok: false, error: check.error };
    }
    return {
      ok: true,
      mode: 'manual',
      transactionId: check.normalizedTrxId,
      senderNumber: check.normalizedPhone,
      isSandbox: false,
    };
  }

  if (params.method === 'nagad' || params.method === 'rocket' || params.method === 'upay') {
    const check = validateManualMfsInput(
      params.method,
      params.senderPhone || '',
      params.trxId || ''
    );
    if (!check.valid) {
      return { ok: false, error: check.error };
    }
    return {
      ok: true,
      mode: 'manual',
      transactionId: check.normalizedTrxId,
      senderNumber: check.normalizedPhone,
      isSandbox: false,
    };
  }

  if (params.method === 'sslcommerz') {
    const storeId = process.env.SSLCOMMERZ_STORE_ID;
    const storePassword = process.env.SSLCOMMERZ_STORE_PASSWORD;
    if (!storeId || !storePassword) {
      return {
        ok: false,
        error:
          'Online card payments (SSLCommerz) are not configured on the server yet. Please choose bKash, Nagad, Rocket, Upay, or Cash on Delivery.',
      };
    }

    const isSandbox = process.env.SSLCOMMERZ_SANDBOX !== 'false';
    const endpoint = isSandbox
      ? 'https://sandbox.sslcommerz.com/gwprocess/v4/api.php'
      : 'https://securepay.sslcommerz.com/gwprocess/v4/api.php';

    try {
      const form = new URLSearchParams({
        store_id: storeId,
        store_passwd: storePassword,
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
        product_name: `STYLEORA Order ${params.orderNumber}`,
        product_category: 'Fashion',
        product_profile: 'general',
      });

      const res = await fetch(endpoint, { method: 'POST', body: form });
      const data = (await res.json()) as {
        status?: string;
        GatewayPageURL?: string;
        sessionkey?: string;
        failedreason?: string;
      };
      if (!res.ok || data.status !== 'SUCCESS' || !data.GatewayPageURL) {
        return {
          ok: false,
          error: data.failedreason || 'SSLCommerz session initiation failed.',
        };
      }
      return {
        ok: true,
        mode: 'gateway',
        transactionId: data.sessionkey || params.orderNumber,
        redirectUrl: data.GatewayPageURL,
        isSandbox,
      };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to reach SSLCommerz API.',
      };
    }
  }

  return { ok: false, error: 'Unsupported payment method.' };
}

export async function verifyExternalGatewayTransaction(params: {
  provider: PaymentMethod;
  transactionId?: string;
  valId?: string;
  expectedAmountBdt: number;
}): Promise<{
  verified: boolean;
  reason?: string;
}> {
  if (params.provider === 'bkash') {
    const appKey = process.env.BKASH_APP_KEY;
    const appSecret = process.env.BKASH_APP_SECRET;
    const username = process.env.BKASH_USERNAME;
    const password = process.env.BKASH_PASSWORD;
    if (!appKey || !appSecret || !username || !password || !params.transactionId) {
      return { verified: false, reason: 'Missing bKash server credentials or payment ID.' };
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
      const tokenData = (await tokenRes.json()) as { id_token?: string };
      if (!tokenRes.ok || !tokenData.id_token) {
        return { verified: false, reason: 'bKash token grant failed.' };
      }

      const execRes = await fetch(`${baseUrl}/tokenized/checkout/execute`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: tokenData.id_token,
          'X-App-Key': appKey,
        },
        body: JSON.stringify({ paymentID: params.transactionId }),
      });
      const execData = (await execRes.json()) as {
        statusCode?: string;
        transactionStatus?: string;
        amount?: string;
      };
      const paidAmount = Number(execData.amount || 0);
      if (
        execRes.ok &&
        execData.statusCode === '0000' &&
        execData.transactionStatus === 'Completed' &&
        Number.isFinite(paidAmount) &&
        paidAmount >= params.expectedAmountBdt
      ) {
        return { verified: true };
      }
      return { verified: false, reason: 'bKash payment execution verification failed.' };
    } catch {
      return { verified: false, reason: 'Network error verifying bKash payment.' };
    }
  }

  if (params.provider === 'sslcommerz') {
    const storeId = process.env.SSLCOMMERZ_STORE_ID;
    const storePassword = process.env.SSLCOMMERZ_STORE_PASSWORD;
    if (!storeId || !storePassword || !params.valId) {
      return { verified: false, reason: 'Missing SSLCommerz credentials or validation ID.' };
    }

    const baseUrl =
      process.env.SSLCOMMERZ_SANDBOX !== 'false'
        ? 'https://sandbox.sslcommerz.com/validator/api/validationserverAPI.php'
        : 'https://securepay.sslcommerz.com/validator/api/validationserverAPI.php';

    try {
      const qs = new URLSearchParams({
        val_id: params.valId,
        store_id: storeId,
        store_passwd: storePassword,
        format: 'json',
      });
      const res = await fetch(`${baseUrl}?${qs.toString()}`);
      const data = (await res.json()) as { status?: string; amount?: string };
      const paidAmount = Number(data.amount || 0);
      if (
        res.ok &&
        (data.status === 'VALID' || data.status === 'VALIDATED') &&
        Number.isFinite(paidAmount) &&
        paidAmount >= params.expectedAmountBdt
      ) {
        return { verified: true };
      }
      return { verified: false, reason: 'SSLCommerz validation failed.' };
    } catch {
      return { verified: false, reason: 'Network error verifying SSLCommerz payment.' };
    }
  }

  return {
    verified: false,
    reason: 'Manual wallet transfers must be verified by an administrator.',
  };
}
