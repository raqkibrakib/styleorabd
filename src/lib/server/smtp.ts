import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import { getStoreDb, persistStoreDb } from '@/lib/server/store';
import type {
  CustomerMessage,
  Order,
  SmtpDeliveryLog,
  SmtpIntegrationConfig,
} from '@/types/fashion';

export type SmtpProviderPreset = SmtpIntegrationConfig['provider'];

export interface SmtpPublicView {
  enabled: boolean;
  provider: SmtpProviderPreset;
  host: string;
  port: number;
  secure: boolean;
  username: string;
  hasPassword: boolean;
  fromName: string;
  fromEmail: string;
  adminAlertEmail: string;
  notifyOnOrder: boolean;
  notifyOnMessage: boolean;
  source: 'admin' | 'env' | 'none';
  envConfigured: boolean;
  envHostPreview: string | null;
  lastTestedAt: string | null;
  lastTestStatus: 'ok' | 'error' | null;
  lastTestMessage: string | null;
  updatedAt: string | null;
}

interface EffectiveSmtpSettings {
  source: 'admin' | 'env' | 'none';
  host: string;
  port: number;
  secure: boolean;
  username: string;
  password: string;
  fromName: string;
  fromEmail: string;
  adminAlertEmail: string;
  notifyOnOrder: boolean;
  notifyOnMessage: boolean;
}

const VALID_PROVIDERS: SmtpProviderPreset[] = [
  'custom',
  'gmail',
  'brevo',
  'zoho',
  'mailgun',
  'resend',
];

function getEncryptionKey(): Buffer {
  const secret =
    process.env.SMTP_ENCRYPTION_KEY ||
    process.env.SESSION_SIGNING_SECRET ||
    `${process.cwd()}:styleora_smtp_vault_v1`;
  return crypto.createHash('sha256').update(secret).digest();
}

export function encryptSmtpPassword(plain: string): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`;
}

export function decryptSmtpPassword(payload: string | null | undefined): string {
  if (!payload || !payload.startsWith('v1:')) return '';
  try {
    const parts = payload.split(':');
    if (parts.length !== 4) return '';
    const [, ivB64, tagB64, dataB64] = parts;
    const key = getEncryptionKey();
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      key,
      Buffer.from(ivB64, 'base64')
    );
    decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataB64, 'base64')),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  } catch {
    return '';
  }
}

export function stripHeaderNewlines(value: string, maxLen = 120): string {
  return value.replace(/[\r\n\0]+/g, ' ').trim().slice(0, maxLen);
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function isValidEmail(raw: string): boolean {
  const value = raw.trim();
  if (!value || value.length > 254 || /[\r\n\s]/.test(value)) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

export function isValidProviderPreset(raw: unknown): SmtpProviderPreset {
  const val = String(raw || 'custom') as SmtpProviderPreset;
  return VALID_PROVIDERS.includes(val) ? val : 'custom';
}

export function validateSmtpHost(rawHost: string): {
  valid: boolean;
  host?: string;
  error?: string;
} {
  const host = stripHeaderNewlines(rawHost, 253).toLowerCase();
  if (!host) {
    return { valid: false, error: 'SMTP host is required.' };
  }
  if (/^https?:\/\//.test(host) || /[/?#@:\s]/.test(host)) {
    return {
      valid: false,
      error: 'Enter hostname only (e.g. smtp.gmail.com), without http:// or port.',
    };
  }
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host === '0.0.0.0' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'metadata.google.internal'
  ) {
    return { valid: false, error: 'Localhost and internal SMTP hosts are not permitted.' };
  }
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (
      a > 255 ||
      b > 255 ||
      Number(ipv4Match[3]) > 255 ||
      Number(ipv4Match[4]) > 255 ||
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
  if (!/^[a-z0-9.-]+$/.test(host) || !host.includes('.')) {
    return { valid: false, error: 'Please enter a valid SMTP server hostname.' };
  }
  return { valid: true, host };
}

function getEnvSmtpFallback(): {
  configured: boolean;
  host: string;
  port: number;
  secure: boolean;
  username: string;
  password: string;
  fromEmail: string;
} {
  const host = (process.env.SMTP_HOST || '').trim();
  const portRaw = Number(process.env.SMTP_PORT || 587);
  const port = Number.isFinite(portRaw) && portRaw >= 1 && portRaw <= 65535 ? portRaw : 587;
  const secure =
    String(process.env.SMTP_SECURE || '').toLowerCase() === 'true' || port === 465;
  const username = (process.env.SMTP_USER || '').trim();
  const password = process.env.SMTP_PASS || '';
  const fromEmail = (process.env.SMTP_FROM || username).trim();
  return {
    configured: Boolean(host && (username || fromEmail)),
    host,
    port,
    secure,
    username,
    password,
    fromEmail,
  };
}

export function getSmtpPublicView(): SmtpPublicView {
  const db = getStoreDb();
  const cfg = db.smtpConfig;
  const env = getEnvSmtpFallback();
  const adminReady = Boolean(cfg.enabled && cfg.host && cfg.fromEmail);
  const source: 'admin' | 'env' | 'none' = adminReady
    ? 'admin'
    : env.configured
    ? 'env'
    : 'none';

  return {
    enabled: cfg.enabled,
    provider: cfg.provider,
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    username: cfg.username,
    hasPassword: Boolean(cfg.passwordEncrypted),
    fromName: cfg.fromName || db.settings.brandName || 'STYLEORA',
    fromEmail: cfg.fromEmail,
    adminAlertEmail: cfg.adminAlertEmail || db.settings.supportEmail || '',
    notifyOnOrder: cfg.notifyOnOrder,
    notifyOnMessage: cfg.notifyOnMessage,
    source,
    envConfigured: env.configured,
    envHostPreview: env.configured ? env.host : null,
    lastTestedAt: cfg.lastTestedAt,
    lastTestStatus: cfg.lastTestStatus,
    lastTestMessage: cfg.lastTestMessage,
    updatedAt: cfg.updatedAt,
  };
}

function getEffectiveSmtpConfig(): EffectiveSmtpSettings | null {
  const db = getStoreDb();
  const cfg = db.smtpConfig;
  if (cfg.enabled && cfg.host && cfg.fromEmail) {
    return {
      source: 'admin',
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      username: cfg.username,
      password: decryptSmtpPassword(cfg.passwordEncrypted),
      fromName: stripHeaderNewlines(cfg.fromName || db.settings.brandName || 'STYLEORA', 80),
      fromEmail: cfg.fromEmail,
      adminAlertEmail: cfg.adminAlertEmail || db.settings.supportEmail || '',
      notifyOnOrder: cfg.notifyOnOrder,
      notifyOnMessage: cfg.notifyOnMessage,
    };
  }

  const env = getEnvSmtpFallback();
  if (env.configured && isValidEmail(env.fromEmail)) {
    return {
      source: 'env',
      host: env.host,
      port: env.port,
      secure: env.secure,
      username: env.username,
      password: env.password,
      fromName: stripHeaderNewlines(db.settings.brandName || 'STYLEORA', 80),
      fromEmail: env.fromEmail,
      adminAlertEmail: cfg.adminAlertEmail || db.settings.supportEmail || '',
      notifyOnOrder: cfg.notifyOnOrder,
      notifyOnMessage: cfg.notifyOnMessage,
    };
  }

  return null;
}

function recordSmtpLog(entry: Omit<SmtpDeliveryLog, 'id' | 'createdAt'>): SmtpDeliveryLog {
  const db = getStoreDb();
  const log: SmtpDeliveryLog = {
    id: ++db.seq.smtpLog,
    ...entry,
    createdAt: new Date().toISOString(),
  };
  db.smtpLogs.unshift(log);
  if (db.smtpLogs.length > 30) {
    db.smtpLogs = db.smtpLogs.slice(0, 30);
  }
  persistStoreDb();
  return log;
}

function createTransport(cfg: EffectiveSmtpSettings) {
  return nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    auth:
      cfg.username && cfg.password
        ? { user: cfg.username, pass: cfg.password }
        : undefined,
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000,
    tls: {
      rejectUnauthorized: true,
    },
  });
}

function formatFromAddress(fromName: string, fromEmail: string): string {
  const safeName = stripHeaderNewlines(fromName, 80).replace(/["<>]/g, '');
  return safeName ? `"${safeName}" <${fromEmail}>` : fromEmail;
}

export async function verifyAndTestSmtp(targetEmail?: string): Promise<{
  ok: boolean;
  message: string;
  log: SmtpDeliveryLog;
}> {
  const db = getStoreDb();
  const cfg = getEffectiveSmtpConfig();
  const recipient = (targetEmail || '').trim();
  const started = Date.now();

  if (!cfg) {
    const msg = 'SMTP is not enabled or configured yet. Save host & sender email first.';
    db.smtpConfig.lastTestedAt = new Date().toISOString();
    db.smtpConfig.lastTestStatus = 'error';
    db.smtpConfig.lastTestMessage = msg;
    const log = recordSmtpLog({
      kind: 'test',
      to: recipient || '(verify only)',
      subject: 'SMTP Connection Test',
      success: false,
      messageId: null,
      error: msg,
      durationMs: Date.now() - started,
    });
    return { ok: false, message: msg, log };
  }

  const hostCheck = validateSmtpHost(cfg.host);
  if (!hostCheck.valid) {
    const msg = hostCheck.error || 'Invalid SMTP host.';
    db.smtpConfig.lastTestedAt = new Date().toISOString();
    db.smtpConfig.lastTestStatus = 'error';
    db.smtpConfig.lastTestMessage = msg;
    const log = recordSmtpLog({
      kind: 'test',
      to: recipient || '(verify only)',
      subject: 'SMTP Connection Test',
      success: false,
      messageId: null,
      error: msg,
      durationMs: Date.now() - started,
    });
    return { ok: false, message: msg, log };
  }

  const subject = stripHeaderNewlines(`${cfg.fromName} — SMTP Test Email`, 120);
  try {
    const transporter = createTransport(cfg);
    await transporter.verify();

    let messageId: string | null = null;
    if (recipient) {
      if (!isValidEmail(recipient)) {
        const msg = 'Please enter a valid recipient email address for the test email.';
        db.smtpConfig.lastTestedAt = new Date().toISOString();
        db.smtpConfig.lastTestStatus = 'error';
        db.smtpConfig.lastTestMessage = msg;
        const log = recordSmtpLog({
          kind: 'test',
          to: recipient,
          subject,
          success: false,
          messageId: null,
          error: msg,
          durationMs: Date.now() - started,
        });
        return { ok: false, message: msg, log };
      }

      const info = await transporter.sendMail({
        from: formatFromAddress(cfg.fromName, cfg.fromEmail),
        to: recipient,
        subject,
        text: `Success! Your SMTP integration for ${cfg.fromName} (${cfg.host}:${cfg.port}) is working properly.`,
        html: `<div style="font-family:system-ui,-apple-system,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #f1dce6;border-radius:16px;background:#fff;">
          <h2 style="margin:0 0 8px;color:#d70f64;">${escapeHtml(cfg.fromName)} SMTP Connected</h2>
          <p style="margin:0 0 12px;color:#334155;font-size:14px;line-height:1.6;">
            Your outbound email server <strong>${escapeHtml(cfg.host)}:${cfg.port}</strong> verified successfully and sent this test email.
          </p>
          <p style="margin:0;color:#64748b;font-size:12px;">
            TLS Encryption: ${cfg.secure ? 'SSL/TLS (465)' : 'STARTTLS'} · Sent at ${escapeHtml(new Date().toISOString())}
          </p>
        </div>`,
      });
      messageId = info.messageId || null;
    }

    const okMsg = recipient
      ? `Test email sent to ${recipient}`
      : `SMTP handshake verified (${cfg.host}:${cfg.port})`;
    db.smtpConfig.lastTestedAt = new Date().toISOString();
    db.smtpConfig.lastTestStatus = 'ok';
    db.smtpConfig.lastTestMessage = okMsg;
    const log = recordSmtpLog({
      kind: 'test',
      to: recipient || '(verify only)',
      subject,
      success: true,
      messageId,
      error: null,
      durationMs: Date.now() - started,
    });
    return { ok: true, message: okMsg, log };
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : 'SMTP connection failed.';
    const safeMsg = stripHeaderNewlines(rawMsg, 220);
    db.smtpConfig.lastTestedAt = new Date().toISOString();
    db.smtpConfig.lastTestStatus = 'error';
    db.smtpConfig.lastTestMessage = safeMsg;
    const log = recordSmtpLog({
      kind: 'test',
      to: recipient || '(verify only)',
      subject,
      success: false,
      messageId: null,
      error: safeMsg,
      durationMs: Date.now() - started,
    });
    return { ok: false, message: safeMsg, log };
  }
}

async function sendSingleMail(
  cfg: EffectiveSmtpSettings,
  kind: SmtpDeliveryLog['kind'],
  to: string,
  subject: string,
  text: string,
  html: string
): Promise<void> {
  if (!isValidEmail(to)) return;
  const hostCheck = validateSmtpHost(cfg.host);
  if (!hostCheck.valid) return;

  const started = Date.now();
  const safeSubject = stripHeaderNewlines(subject, 160);
  try {
    const transporter = createTransport(cfg);
    const info = await transporter.sendMail({
      from: formatFromAddress(cfg.fromName, cfg.fromEmail),
      to,
      subject: safeSubject,
      text,
      html,
    });
    recordSmtpLog({
      kind,
      to,
      subject: safeSubject,
      success: true,
      messageId: info.messageId || null,
      error: null,
      durationMs: Date.now() - started,
    });
  } catch (err) {
    recordSmtpLog({
      kind,
      to,
      subject: safeSubject,
      success: false,
      messageId: null,
      error: stripHeaderNewlines(
        err instanceof Error ? err.message : 'Email send failed',
        200
      ),
      durationMs: Date.now() - started,
    });
  }
}

export async function sendOrderNotificationEmails(order: Order): Promise<void> {
  const cfg = getEffectiveSmtpConfig();
  if (!cfg || !cfg.notifyOnOrder) return;

  const totalFormatted = `BDT ${order.totalBdt.toLocaleString('en-US')}`;
  const itemsHtml = order.items
    .map(
      (item) =>
        `<tr><td style="padding:6px 0;color:#111827;">${escapeHtml(item.productName)} (${escapeHtml(item.size)} / ${escapeHtml(item.color)}) × ${item.quantity}</td><td style="padding:6px 0;text-align:right;font-weight:700;color:#111827;">৳${item.lineTotalBdt.toLocaleString('en-US')}</td></tr>`
    )
    .join('');

  if (cfg.adminAlertEmail && isValidEmail(cfg.adminAlertEmail)) {
    await sendSingleMail(
      cfg,
      'order_admin',
      cfg.adminAlertEmail,
      `New Order ${order.orderNumber} — ${totalFormatted}`,
      `New order ${order.orderNumber} from ${order.customerName} (${order.customerPhone}). Area: ${order.area}, ${order.district}. Total: ${totalFormatted}.`,
      `<div style="font-family:system-ui,-apple-system,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #f1dce6;border-radius:16px;">
        <h2 style="margin:0 0 8px;color:#d70f64;">New Order ${escapeHtml(order.orderNumber)}</h2>
        <p style="margin:0 0 12px;color:#334155;font-size:14px;"><strong>${escapeHtml(order.customerName)}</strong> · ${escapeHtml(order.customerPhone)}<br/>${escapeHtml(order.deliveryAddress)}, ${escapeHtml(order.area)}, ${escapeHtml(order.district)}</p>
        <table style="width:100%;border-collapse:collapse;font-size:13px;border-top:1px solid #f1dce6;border-bottom:1px solid #f1dce6;margin:12px 0;">${itemsHtml}</table>
        <p style="margin:0;font-size:15px;font-weight:800;color:#111827;">Total: ৳${order.totalBdt.toLocaleString('en-US')} (${escapeHtml(order.paymentMethod.toUpperCase())})</p>
      </div>`
    );
  }

  if (order.customerEmail && isValidEmail(order.customerEmail)) {
    await sendSingleMail(
      cfg,
      'order_customer',
      order.customerEmail,
      `Order Confirmed: ${order.orderNumber} — ${cfg.fromName}`,
      `Thank you for your order ${order.orderNumber} with ${cfg.fromName}. Total payable: ${totalFormatted}. We will deliver to ${order.deliveryAddress}, ${order.area}, ${order.district}.`,
      `<div style="font-family:system-ui,-apple-system,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #f1dce6;border-radius:16px;">
        <h2 style="margin:0 0 8px;color:#d70f64;">Thank you for your order!</h2>
        <p style="margin:0 0 12px;color:#334155;font-size:14px;">Hi ${escapeHtml(order.customerName)}, your order <strong>${escapeHtml(order.orderNumber)}</strong> is confirmed.</p>
        <table style="width:100%;border-collapse:collapse;font-size:13px;border-top:1px solid #f1dce6;border-bottom:1px solid #f1dce6;margin:12px 0;">${itemsHtml}</table>
        <p style="margin:0 0 8px;font-size:15px;font-weight:800;color:#111827;">Total: ৳${order.totalBdt.toLocaleString('en-US')} (${escapeHtml(order.paymentMethod.toUpperCase())})</p>
        <p style="margin:0;font-size:12px;color:#64748b;">Delivery Address: ${escapeHtml(order.deliveryAddress)}, ${escapeHtml(order.area)}, ${escapeHtml(order.district)}</p>
      </div>`
    );
  }
}

export async function sendCustomerMessageAlertEmail(entry: CustomerMessage): Promise<void> {
  const cfg = getEffectiveSmtpConfig();
  if (!cfg || !cfg.notifyOnMessage || !cfg.adminAlertEmail || !isValidEmail(cfg.adminAlertEmail)) {
    return;
  }

  await sendSingleMail(
    cfg,
    'contact_admin',
    cfg.adminAlertEmail,
    `Customer Message: ${stripHeaderNewlines(entry.topic, 80)} (${stripHeaderNewlines(entry.name, 50)})`,
    `From: ${entry.name}\nPhone: ${entry.phone}\nEmail: ${entry.email}\nTopic: ${entry.topic}\n\n${entry.message}`,
    `<div style="font-family:system-ui,-apple-system,sans-serif;max-width:540px;margin:0 auto;padding:24px;border:1px solid #f1dce6;border-radius:16px;">
      <h2 style="margin:0 0 8px;color:#d70f64;">New Customer Inquiry</h2>
      <p style="margin:0 0 12px;color:#334155;font-size:13px;">
        <strong>Name:</strong> ${escapeHtml(entry.name)}<br/>
        <strong>Phone:</strong> ${escapeHtml(entry.phone || '—')}<br/>
        <strong>Email:</strong> ${escapeHtml(entry.email || '—')}<br/>
        <strong>Topic:</strong> ${escapeHtml(entry.topic)}
      </p>
      <div style="background:#fff5f9;border-radius:12px;padding:12px;color:#111827;font-size:14px;white-space:pre-wrap;">${escapeHtml(entry.message)}</div>
    </div>`
  );
}
