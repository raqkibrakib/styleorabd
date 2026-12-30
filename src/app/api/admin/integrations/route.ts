import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUser, hasRole } from '@/lib/server/auth';
import { getStoreDb, getStoreStorageStats, persistStoreDb } from '@/lib/server/store';
import {
  createExternalApiKey,
  dispatchWebhookEvent,
  getCourierIntegrationStatus,
  validateWebhookTargetUrl,
} from '@/lib/server/integrations';
import { getPaymentGatewayCapabilities } from '@/lib/server/payments';
import {
  encryptSmtpPassword,
  getSmtpPublicView,
  isValidEmail,
  isValidProviderPreset,
  stripHeaderNewlines,
  validateSmtpHost,
  verifyAndTestSmtp,
} from '@/lib/server/smtp';
import type { ApiKeyRecord, WebhookEventType } from '@/types/fashion';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!hasRole(user, ['super_admin', 'admin'])) {
    return NextResponse.json({ error: 'Admin authorization required.' }, { status: 403 });
  }

  const db = getStoreDb();
  return NextResponse.json({
    storage: getStoreStorageStats(),
    ai: {
      configured: Boolean(process.env.GEMINI_API_KEY),
      model: 'gemini-4-hydrogen',
    },
    apiKeys: db.apiKeys.map((k) => ({
      id: k.id,
      name: k.name,
      prefix: k.prefix,
      scopes: k.scopes,
      isActive: k.isActive,
      requestCount: k.requestCount,
      lastUsedAt: k.lastUsedAt,
      createdAt: k.createdAt,
    })),
    webhooks: db.webhooks.map((w) => ({
      ...w,
      secretPreview: `${w.secret.slice(0, 8)}...`,
    })),
    webhookLogs: db.webhookLogs.slice(0, 30),
    couriers: getCourierIntegrationStatus(),
    paymentGateways: getPaymentGatewayCapabilities(),
    smtp: getSmtpPublicView(),
    smtpLogs: db.smtpLogs.slice(0, 20),
  });
}

export async function POST(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!hasRole(user, ['super_admin', 'admin'])) {
    return NextResponse.json({ error: 'Admin authorization required.' }, { status: 403 });
  }

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const action = String(body.action || '');
  const db = getStoreDb();

  if (action === 'create_api_key') {
    const name = String(body.name || '').trim();
    if (!name) {
      return NextResponse.json({ error: 'API key name is required.' }, { status: 400 });
    }
    const validScopes: ApiKeyRecord['scopes'] = [
      'read:catalog',
      'read:orders',
      'write:orders',
      'write:webhooks',
    ];
    const requestedScopes = Array.isArray(body.scopes)
      ? body.scopes.filter((s): s is ApiKeyRecord['scopes'][number] =>
          validScopes.includes(s as ApiKeyRecord['scopes'][number])
        )
      : validScopes;

    const { record, plainKey } = createExternalApiKey(name, requestedScopes);
    return NextResponse.json(
      {
        apiKey: {
          id: record.id,
          name: record.name,
          prefix: record.prefix,
          scopes: record.scopes,
          isActive: record.isActive,
          requestCount: record.requestCount,
          lastUsedAt: record.lastUsedAt,
          createdAt: record.createdAt,
        },
        plainKey,
      },
      { status: 201 }
    );
  }

  if (action === 'toggle_api_key') {
    const id = Number(body.id);
    const keyRec = db.apiKeys.find((k) => k.id === id);
    if (!keyRec) return NextResponse.json({ error: 'API key not found.' }, { status: 404 });
    keyRec.isActive = !keyRec.isActive;
    persistStoreDb();
    return NextResponse.json({ isActive: keyRec.isActive });
  }

  if (action === 'delete_api_key') {
    const id = Number(body.id);
    const idx = db.apiKeys.findIndex((k) => k.id === id);
    if (idx < 0) return NextResponse.json({ error: 'API key not found.' }, { status: 404 });
    db.apiKeys.splice(idx, 1);
    persistStoreDb();
    return NextResponse.json({ deleted: true });
  }

  if (action === 'save_webhook') {
    const name = String(body.name || '').trim();
    const url = String(body.url || '').trim();
    if (!name) {
      return NextResponse.json({ error: 'Webhook name is required.' }, { status: 400 });
    }
    const urlCheck = validateWebhookTargetUrl(url);
    if (!urlCheck.valid || !urlCheck.normalized) {
      return NextResponse.json({ error: urlCheck.error }, { status: 400 });
    }
    const allowedEvents: WebhookEventType[] = [
      'order.created',
      'order.status_changed',
      'customer.message',
      'product.low_stock',
      'test.ping',
    ];
    const events = Array.isArray(body.events)
      ? body.events.filter((e): e is WebhookEventType =>
          allowedEvents.includes(e as WebhookEventType)
        )
      : (['order.created', 'order.status_changed'] as WebhookEventType[]);

    const webhook = {
      id: ++db.seq.webhook,
      name: name.slice(0, 80),
      url: urlCheck.normalized,
      secret: `whsec_${crypto.randomBytes(16).toString('hex')}`,
      events: events.length > 0 ? events : (['order.created'] as WebhookEventType[]),
      isActive: true,
      lastStatus: null,
      lastTriggeredAt: null,
      createdAt: new Date().toISOString(),
    };
    db.webhooks.unshift(webhook);
    persistStoreDb();
    return NextResponse.json({ webhook }, { status: 201 });
  }

  if (action === 'toggle_webhook') {
    const id = Number(body.id);
    const wh = db.webhooks.find((w) => w.id === id);
    if (!wh) return NextResponse.json({ error: 'Webhook not found.' }, { status: 404 });
    wh.isActive = !wh.isActive;
    persistStoreDb();
    return NextResponse.json({ isActive: wh.isActive });
  }

  if (action === 'delete_webhook') {
    const id = Number(body.id);
    const idx = db.webhooks.findIndex((w) => w.id === id);
    if (idx < 0) return NextResponse.json({ error: 'Webhook not found.' }, { status: 404 });
    db.webhooks.splice(idx, 1);
    persistStoreDb();
    return NextResponse.json({ deleted: true });
  }

  if (action === 'test_webhook') {
    const id = Number(body.id);
    const wh = db.webhooks.find((w) => w.id === id);
    if (!wh) return NextResponse.json({ error: 'Webhook not found.' }, { status: 404 });
    const wasActive = wh.isActive;
    wh.isActive = true;
    const logs = await dispatchWebhookEvent(
      'test.ping',
      {
        message: 'STYLEORA live webhook handshake test',
        webhookId: wh.id,
        store: db.settings.brandName,
      },
      wh.id
    );
    wh.isActive = wasActive;
    persistStoreDb();
    return NextResponse.json({ log: logs[0] || null });
  }

  if (action === 'save_courier') {
    const provider = String(body.provider || '');
    const target = db.courierIntegrations.find((c) => c.provider === provider);
    if (!target) {
      return NextResponse.json({ error: 'Courier provider not found.' }, { status: 404 });
    }
    if (typeof body.enabled === 'boolean') target.enabled = body.enabled;
    if (typeof body.sandbox === 'boolean') target.sandbox = body.sandbox;
    if (typeof body.autoSyncOnShip === 'boolean') target.autoSyncOnShip = body.autoSyncOnShip;
    if (typeof body.merchantCode === 'string') target.merchantCode = body.merchantCode.trim().slice(0, 60);
    if (typeof body.pickupHub === 'string') target.pickupHub = body.pickupHub.trim().slice(0, 80);
    persistStoreDb();
    return NextResponse.json({ courier: target });
  }

  if (action === 'save_smtp') {
    const enabled = Boolean(body.enabled);
    const provider = isValidProviderPreset(body.provider);
    const rawHost = String(body.host || '').trim();
    const portNum = Number(body.port ?? 587);
    const secure = Boolean(body.secure);
    const username = stripHeaderNewlines(String(body.username || ''), 160);
    const rawPassword = typeof body.password === 'string' ? body.password : '';
    const fromName = stripHeaderNewlines(String(body.fromName || db.settings.brandName || 'STYLEORA'), 80);
    const fromEmail = String(body.fromEmail || '').trim();
    const adminAlertEmail = String(body.adminAlertEmail || '').trim();
    const notifyOnOrder = typeof body.notifyOnOrder === 'boolean' ? body.notifyOnOrder : true;
    const notifyOnMessage = typeof body.notifyOnMessage === 'boolean' ? body.notifyOnMessage : true;

    if (!Number.isInteger(portNum) || portNum < 1 || portNum > 65535) {
      return NextResponse.json({ error: 'SMTP port must be between 1 and 65535.' }, { status: 400 });
    }

    if (enabled || rawHost) {
      const hostCheck = validateSmtpHost(rawHost);
      if (!hostCheck.valid || !hostCheck.host) {
        return NextResponse.json({ error: hostCheck.error || 'Invalid SMTP host.' }, { status: 400 });
      }
      db.smtpConfig.host = hostCheck.host;
    } else {
      db.smtpConfig.host = '';
    }

    if ((enabled || fromEmail) && !isValidEmail(fromEmail)) {
      return NextResponse.json({ error: 'Please enter a valid Sender (From) email address.' }, { status: 400 });
    }

    if (adminAlertEmail && !isValidEmail(adminAlertEmail)) {
      return NextResponse.json({ error: 'Please enter a valid Admin Alert email address.' }, { status: 400 });
    }

    db.smtpConfig.enabled = enabled;
    db.smtpConfig.provider = provider;
    db.smtpConfig.port = portNum;
    db.smtpConfig.secure = secure;
    db.smtpConfig.username = username;
    if (rawPassword.length > 0) {
      db.smtpConfig.passwordEncrypted = encryptSmtpPassword(rawPassword);
    }
    db.smtpConfig.fromName = fromName;
    db.smtpConfig.fromEmail = fromEmail;
    db.smtpConfig.adminAlertEmail = adminAlertEmail;
    db.smtpConfig.notifyOnOrder = notifyOnOrder;
    db.smtpConfig.notifyOnMessage = notifyOnMessage;
    db.smtpConfig.updatedAt = new Date().toISOString();

    persistStoreDb();
    return NextResponse.json({ ok: true, smtp: getSmtpPublicView() });
  }

  if (action === 'test_smtp') {
    const recipient = String(body.toEmail || '').trim();
    const result = await verifyAndTestSmtp(recipient || undefined);
    return NextResponse.json({
      ok: result.ok,
      message: result.message,
      log: result.log,
      smtp: getSmtpPublicView(),
      smtpLogs: db.smtpLogs.slice(0, 20),
    });
  }

  if (action === 'clear_smtp') {
    db.smtpConfig = {
      enabled: false,
      provider: 'custom',
      host: '',
      port: 587,
      secure: false,
      username: '',
      passwordEncrypted: null,
      fromName: db.settings.brandName || 'STYLEORA',
      fromEmail: '',
      adminAlertEmail: db.settings.supportEmail || '',
      notifyOnOrder: true,
      notifyOnMessage: true,
      lastTestedAt: null,
      lastTestStatus: null,
      lastTestMessage: null,
      updatedAt: new Date().toISOString(),
    };
    persistStoreDb();
    return NextResponse.json({ ok: true, smtp: getSmtpPublicView() });
  }

  if (action === 'force_backup') {
    persistStoreDb();
    return NextResponse.json({ ok: true, storage: getStoreStorageStats() });
  }

  return NextResponse.json({ error: 'Unsupported integration action.' }, { status: 400 });
}
