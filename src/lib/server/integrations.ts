import crypto from 'node:crypto';
import type { NextRequest } from 'next/server';
import { getStoreDb, persistStoreDb } from '@/lib/server/store';
import type {
  ApiKeyRecord,
  WebhookDeliveryLog,
  WebhookEndpoint,
  WebhookEventType,
} from '@/types/fashion';

function hashApiKey(rawKey: string): string {
  return crypto.createHash('sha256').update(rawKey).digest('hex');
}

export function validateWebhookTargetUrl(rawUrl: string): {
  valid: boolean;
  normalized?: string;
  error?: string;
} {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { valid: false, error: 'Please enter a valid URL (https://...).' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { valid: false, error: 'Webhook URL must use https:// or http://.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host === '0.0.0.0' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'metadata.google.internal'
  ) {
    return { valid: false, error: 'Localhost and internal hostnames are not permitted.' };
  }

  // Block private and link-local IPv4 ranges
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      a === 0
    ) {
      return { valid: false, error: 'Private or link-local IP addresses are not permitted.' };
    }
  }

  return { valid: true, normalized: parsed.toString() };
}

export function createExternalApiKey(
  name: string,
  scopes: ApiKeyRecord['scopes']
): { record: ApiKeyRecord; plainKey: string } {
  const db = getStoreDb();
  const rawSecret = crypto.randomBytes(20).toString('hex');
  const plainKey = `sty_live_${rawSecret}`;
  const prefix = plainKey.slice(0, 16);
  const record: ApiKeyRecord = {
    id: ++db.seq.apiKey,
    name: name.trim().slice(0, 80),
    prefix,
    keyHash: hashApiKey(plainKey),
    scopes: scopes.length > 0 ? scopes : ['read:catalog', 'read:orders'],
    isActive: true,
    requestCount: 0,
    lastUsedAt: null,
    createdAt: new Date().toISOString(),
  };
  db.apiKeys.unshift(record);
  persistStoreDb();
  return { record, plainKey };
}

export function verifyExternalApiKey(
  req: NextRequest,
  requiredScope?: ApiKeyRecord['scopes'][number]
): {
  authorized: boolean;
  record?: ApiKeyRecord;
  error?: string;
} {
  const headerKey = req.headers.get('x-api-key')?.trim() || '';
  const authHeader = req.headers.get('authorization')?.trim() || '';
  const bearerKey = authHeader.toLowerCase().startsWith('bearer sty_live_')
    ? authHeader.slice(7).trim()
    : '';
  const rawKey = headerKey || bearerKey;
  if (!rawKey) {
    return { authorized: false, error: 'Missing x-api-key header.' };
  }

  const incomingHash = Buffer.from(hashApiKey(rawKey), 'hex');
  const db = getStoreDb();

  for (const keyRec of db.apiKeys) {
    if (!keyRec.isActive) continue;
    const storedHash = Buffer.from(keyRec.keyHash, 'hex');
    if (
      storedHash.length === incomingHash.length &&
      crypto.timingSafeEqual(storedHash, incomingHash)
    ) {
      if (requiredScope && !keyRec.scopes.includes(requiredScope)) {
        return { authorized: false, error: `API key lacks required scope: ${requiredScope}` };
      }
      keyRec.requestCount += 1;
      keyRec.lastUsedAt = new Date().toISOString();
      persistStoreDb();
      return { authorized: true, record: keyRec };
    }
  }

  return { authorized: false, error: 'Invalid or revoked API key.' };
}

export async function dispatchWebhookEvent(
  event: WebhookEventType,
  payload: Record<string, unknown>,
  onlyWebhookId?: number
): Promise<WebhookDeliveryLog[]> {
  const db = getStoreDb();
  const targets = db.webhooks.filter(
    (w) =>
      w.isActive &&
      (onlyWebhookId ? w.id === onlyWebhookId : w.events.includes(event))
  );
  if (targets.length === 0) return [];

  const createdAt = new Date().toISOString();
  const bodyString = JSON.stringify({
    event,
    timestamp: createdAt,
    store: db.settings.brandName,
    data: payload,
  });

  const logs: WebhookDeliveryLog[] = [];

  await Promise.all(
    targets.map(async (wh: WebhookEndpoint) => {
      const check = validateWebhookTargetUrl(wh.url);
      if (!check.valid || !check.normalized) {
        const log: WebhookDeliveryLog = {
          id: ++db.seq.webhookLog,
          webhookId: wh.id,
          webhookName: wh.name,
          event,
          targetUrl: wh.url,
          success: false,
          statusCode: null,
          durationMs: 0,
          responseSnippet: check.error || 'Blocked URL',
          createdAt,
        };
        db.webhookLogs.unshift(log);
        logs.push(log);
        return;
      }

      const signature = crypto
        .createHmac('sha256', wh.secret)
        .update(bodyString)
        .digest('hex');

      const started = Date.now();
      let statusCode: number | null = null;
      let success = false;
      let responseSnippet = '';

      try {
        const res = await fetch(check.normalized, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'User-Agent': 'STYLEORA-Webhook/1.0',
            'X-Styleora-Event': event,
            'X-Styleora-Timestamp': createdAt,
            'X-Styleora-Signature': `sha256=${signature}`,
          },
          body: bodyString,
          signal: AbortSignal.timeout(6000),
        });
        statusCode = res.status;
        success = res.ok;
        const text = await res.text().catch(() => '');
        responseSnippet = text.slice(0, 180) || res.statusText;
      } catch (err) {
        responseSnippet = err instanceof Error ? err.message.slice(0, 180) : 'Request failed';
      }

      const durationMs = Date.now() - started;
      wh.lastStatus = statusCode;
      wh.lastTriggeredAt = createdAt;

      const log: WebhookDeliveryLog = {
        id: ++db.seq.webhookLog,
        webhookId: wh.id,
        webhookName: wh.name,
        event,
        targetUrl: wh.url,
        success,
        statusCode,
        durationMs,
        responseSnippet,
        createdAt,
      };
      db.webhookLogs.unshift(log);
      logs.push(log);
    })
  );

  if (db.webhookLogs.length > 100) {
    db.webhookLogs = db.webhookLogs.slice(0, 100);
  }
  persistStoreDb();
  return logs;
}

export function getCourierIntegrationStatus() {
  const db = getStoreDb();
  return db.courierIntegrations.map((c) => {
    const envConfigured =
      c.provider === 'steadfast'
        ? Boolean(process.env.STEADFAST_API_KEY && process.env.STEADFAST_SECRET_KEY)
        : c.provider === 'pathao'
        ? Boolean(process.env.PATHAO_CLIENT_ID && process.env.PATHAO_CLIENT_SECRET)
        : false;
    return {
      ...c,
      envConfigured,
    };
  });
}
