'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Check,
  Copy,
  Database,
  Eye,
  EyeOff,
  HardDrive,
  KeyRound,
  Loader2,
  Mail,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Truck,
  Webhook,
} from 'lucide-react';
import { authFetch } from '@/lib/auth-client';
import type {
  ApiKeyRecord,
  CourierIntegrationConfig,
  Lang,
  SmtpDeliveryLog,
  WebhookDeliveryLog,
  WebhookEventType,
} from '@/types/fashion';
import type { GatewayCapability } from '@/lib/server/payments';
import type { SmtpProviderPreset, SmtpPublicView } from '@/lib/server/smtp';

type ApiKeyScope = ApiKeyRecord['scopes'][number];

interface IntegrationApiKeyView {
  id: number;
  name: string;
  prefix: string;
  scopes: ApiKeyScope[];
  isActive: boolean;
  requestCount: number;
  lastUsedAt: string | null;
  createdAt: string;
}

interface IntegrationWebhookView {
  id: number;
  name: string;
  url: string;
  secretPreview: string;
  events: WebhookEventType[];
  isActive: boolean;
  lastStatus: number | null;
  lastTriggeredAt: string | null;
  createdAt: string;
}

interface IntegrationCourierView extends CourierIntegrationConfig {
  envConfigured: boolean;
}

interface IntegrationsOverviewPayload {
  storage: {
    filePath: string;
    exists: boolean;
    sizeBytes: number;
    updatedAt: string | null;
    counts: {
      products: number;
      orders: number;
      customers: number;
      apiKeys: number;
      webhooks: number;
    };
  };
  ai: {
    configured: boolean;
    model: string;
  };
  apiKeys: IntegrationApiKeyView[];
  webhooks: IntegrationWebhookView[];
  webhookLogs: WebhookDeliveryLog[];
  couriers: IntegrationCourierView[];
  paymentGateways: GatewayCapability[];
  smtp: SmtpPublicView;
  smtpLogs: SmtpDeliveryLog[];
}

const SMTP_PRESETS: Array<{
  id: SmtpProviderPreset;
  label: string;
  host: string;
  port: number;
  secure: boolean;
  hint: string;
  hintBn: string;
}> = [
  {
    id: 'gmail',
    label: 'Gmail',
    host: 'smtp.gmail.com',
    port: 587,
    secure: false,
    hint: 'Use a 16-character Google App Password (with 2FA enabled).',
    hintBn: 'Google Account-এ 2FA চালু করে ১৬ অক্ষরের App Password ব্যবহার করুন।',
  },
  {
    id: 'brevo',
    label: 'Brevo',
    host: 'smtp-relay.brevo.com',
    port: 587,
    secure: false,
    hint: 'Use your Brevo SMTP login & SMTP key.',
    hintBn: 'Brevo SMTP login ও SMTP key দিন।',
  },
  {
    id: 'zoho',
    label: 'Zoho Mail',
    host: 'smtp.zoho.com',
    port: 465,
    secure: true,
    hint: 'Use your Zoho business email and App-Specific Password.',
    hintBn: 'Zoho বিজনেস ইমেইল ও App-Specific Password ব্যবহার করুন।',
  },
  {
    id: 'mailgun',
    label: 'Mailgun',
    host: 'smtp.mailgun.org',
    port: 587,
    secure: false,
    hint: 'Use your Mailgun domain SMTP username & password.',
    hintBn: 'Mailgun ডোমেইনের SMTP ইউজারনেম ও পাসওয়ার্ড দিন।',
  },
  {
    id: 'resend',
    label: 'Resend',
    host: 'smtp.resend.com',
    port: 465,
    secure: true,
    hint: 'Username is "resend" and password is your Resend API key.',
    hintBn: 'Username হবে "resend" এবং Password হবে আপনার Resend API key।',
  },
  {
    id: 'custom',
    label: 'Custom SMTP',
    host: '',
    port: 587,
    secure: false,
    hint: 'Enter your cPanel, hosting, or custom mail server details.',
    hintBn: 'আপনার cPanel, হোস্টিং বা কাস্টম মেইল সার্ভারের তথ্য দিন।',
  },
];

export function AdminIntegrationsPanel({
  lang,
  originUrl,
  showToast,
}: {
  lang: Lang;
  originUrl: string;
  showToast: (msg: string) => void;
}) {
  const [loading, setLoading] = useState(true);
  const [payload, setPayload] = useState<IntegrationsOverviewPayload | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  // Create API key state
  const [newKeyName, setNewKeyName] = useState('');
  const [newKeyScopes, setNewKeyScopes] = useState<ApiKeyScope[]>([
    'read:catalog',
    'read:orders',
    'write:orders',
  ]);
  const [revealedPlainKey, setRevealedPlainKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  // Create Webhook state
  const [whName, setWhName] = useState('');
  const [whUrl, setWhUrl] = useState('');
  const [whEvents, setWhEvents] = useState<WebhookEventType[]>([
    'order.created',
    'order.status_changed',
  ]);

  // Courier drafts
  const [courierDrafts, setCourierDrafts] = useState<Record<string, IntegrationCourierView>>({});

  // SMTP integration drafts
  const [smtpEnabled, setSmtpEnabled] = useState(false);
  const [smtpProvider, setSmtpProvider] = useState<SmtpProviderPreset>('custom');
  const [smtpHost, setSmtpHost] = useState('');
  const [smtpPort, setSmtpPort] = useState(587);
  const [smtpSecure, setSmtpSecure] = useState(false);
  const [smtpUsername, setSmtpUsername] = useState('');
  const [smtpPassword, setSmtpPassword] = useState('');
  const [showSmtpPassword, setShowSmtpPassword] = useState(false);
  const [smtpFromName, setSmtpFromName] = useState('STYLEORA');
  const [smtpFromEmail, setSmtpFromEmail] = useState('');
  const [smtpAdminAlertEmail, setSmtpAdminAlertEmail] = useState('');
  const [smtpNotifyOrder, setSmtpNotifyOrder] = useState(true);
  const [smtpNotifyMessage, setSmtpNotifyMessage] = useState(true);
  const [smtpTestEmail, setSmtpTestEmail] = useState('');
  const [smtpTestFeedback, setSmtpTestFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const hydrateSmtpDraft = (smtp: SmtpPublicView) => {
    setSmtpEnabled(smtp.enabled);
    setSmtpProvider(smtp.provider);
    setSmtpHost(smtp.host);
    setSmtpPort(smtp.port);
    setSmtpSecure(smtp.secure);
    setSmtpUsername(smtp.username);
    setSmtpFromName(smtp.fromName);
    setSmtpFromEmail(smtp.fromEmail);
    setSmtpAdminAlertEmail(smtp.adminAlertEmail);
    setSmtpNotifyOrder(smtp.notifyOnOrder);
    setSmtpNotifyMessage(smtp.notifyOnMessage);
    setSmtpPassword('');
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authFetch('/api/admin/integrations', { cache: 'no-store' });
      if (!res.ok) return;
      const json = (await res.json()) as IntegrationsOverviewPayload;
      setPayload(json);
      const draftMap: Record<string, IntegrationCourierView> = {};
      for (const c of json.couriers) {
        draftMap[c.provider] = { ...c };
      }
      setCourierDrafts(draftMap);
      if (json.smtp) {
        hydrateSmtpDraft(json.smtp);
        setSmtpTestEmail((prev) => prev || json.smtp.adminAlertEmail || '');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreateApiKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyName.trim()) return;
    setBusyAction('create_api_key');
    try {
      const res = await authFetch('/api/admin/integrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_api_key',
          name: newKeyName.trim(),
          scopes: newKeyScopes,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || 'Failed to create API key');
        return;
      }
      setRevealedPlainKey(data.plainKey || null);
      setNewKeyName('');
      showToast(lang === 'bn' ? 'নতুন API Key তৈরি হয়েছে' : 'API key created');
      await loadData();
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleOrDeleteKey = async (action: 'toggle_api_key' | 'delete_api_key', id: number) => {
    setBusyAction(`${action}-${id}`);
    try {
      const res = await authFetch('/api/admin/integrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, id }),
      });
      if (res.ok) {
        await loadData();
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!whName.trim() || !whUrl.trim()) return;
    setBusyAction('save_webhook');
    try {
      const res = await authFetch('/api/admin/integrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_webhook',
          name: whName.trim(),
          url: whUrl.trim(),
          events: whEvents,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || 'Could not register webhook');
        return;
      }
      setWhName('');
      setWhUrl('');
      showToast(lang === 'bn' ? 'ওয়েববুক যুক্ত হয়েছে' : 'Webhook registered');
      await loadData();
    } finally {
      setBusyAction(null);
    }
  };

  const handleWebhookAction = async (
    action: 'toggle_webhook' | 'delete_webhook' | 'test_webhook',
    id: number
  ) => {
    setBusyAction(`${action}-${id}`);
    try {
      const res = await authFetch('/api/admin/integrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, id }),
      });
      const data = await res.json().catch(() => ({}));
      if (action === 'test_webhook') {
        showToast(
          data.log?.success
            ? lang === 'bn'
              ? `টেস্ট পিং সফল (${data.log.statusCode})`
              : `Test ping succeeded (${data.log.statusCode})`
            : lang === 'bn'
            ? `পিং ব্যর্থ: ${data.log?.responseSnippet || 'Error'}`
            : `Ping failed: ${data.log?.responseSnippet || 'Error'}`
        );
      }
      await loadData();
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveCourier = async (provider: string) => {
    const draft = courierDrafts[provider];
    if (!draft) return;
    setBusyAction(`courier-${provider}`);
    try {
      const res = await authFetch('/api/admin/integrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_courier',
          provider: draft.provider,
          enabled: draft.enabled,
          sandbox: draft.sandbox,
          autoSyncOnShip: draft.autoSyncOnShip,
          merchantCode: draft.merchantCode,
          pickupHub: draft.pickupHub,
        }),
      });
      if (res.ok) {
        showToast(
          lang === 'bn'
            ? `${draft.displayName} সেটিংস সেভ হয়েছে`
            : `${draft.displayName} integration saved`
        );
        await loadData();
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleApplySmtpPreset = (presetId: SmtpProviderPreset) => {
    setSmtpProvider(presetId);
    const preset = SMTP_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    if (preset.host) {
      setSmtpHost(preset.host);
      setSmtpPort(preset.port);
      setSmtpSecure(preset.secure);
    }
    if (presetId === 'resend') {
      setSmtpUsername('resend');
    }
  };

  const handleSaveSmtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction('save_smtp');
    setSmtpTestFeedback(null);
    try {
      const res = await authFetch('/api/admin/integrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_smtp',
          enabled: smtpEnabled,
          provider: smtpProvider,
          host: smtpHost.trim(),
          port: Number(smtpPort),
          secure: smtpSecure,
          username: smtpUsername.trim(),
          password: smtpPassword,
          fromName: smtpFromName.trim(),
          fromEmail: smtpFromEmail.trim(),
          adminAlertEmail: smtpAdminAlertEmail.trim(),
          notifyOnOrder: smtpNotifyOrder,
          notifyOnMessage: smtpNotifyMessage,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || (lang === 'bn' ? 'SMTP সেভ করা যায়নি' : 'Failed to save SMTP settings'));
        setSmtpTestFeedback({
          ok: false,
          message: data.error || 'Failed to save SMTP settings.',
        });
        return;
      }
      showToast(lang === 'bn' ? 'SMTP সেটিংস সেভ হয়েছে' : 'SMTP configuration saved');
      if (data.smtp) {
        hydrateSmtpDraft(data.smtp);
        setPayload((prev) => (prev ? { ...prev, smtp: data.smtp } : prev));
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleTestSmtp = async () => {
    setBusyAction('test_smtp');
    setSmtpTestFeedback(null);
    try {
      const res = await authFetch('/api/admin/integrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'test_smtp',
          toEmail: smtpTestEmail.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      const ok = Boolean(data.ok);
      const msg = data.message || data.error || (ok ? 'SMTP verified' : 'SMTP test failed');
      setSmtpTestFeedback({ ok, message: msg });
      showToast(ok ? (lang === 'bn' ? 'SMTP টেস্ট সফল!' : msg) : (lang === 'bn' ? `টেস্ট ব্যর্থ: ${msg}` : msg));
      if (data.smtp) {
        setPayload((prev) =>
          prev
            ? {
                ...prev,
                smtp: data.smtp,
                smtpLogs: Array.isArray(data.smtpLogs) ? data.smtpLogs : prev.smtpLogs,
              }
            : prev
        );
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleClearSmtp = async () => {
    setBusyAction('clear_smtp');
    setSmtpTestFeedback(null);
    try {
      const res = await authFetch('/api/admin/integrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'clear_smtp' }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.smtp) {
        hydrateSmtpDraft(data.smtp);
        setPayload((prev) => (prev ? { ...prev, smtp: data.smtp } : prev));
        showToast(lang === 'bn' ? 'SMTP সেটিংস রিসেট হয়েছে' : 'SMTP configuration cleared');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleForceBackup = async () => {
    setBusyAction('force_backup');
    try {
      const res = await authFetch('/api/admin/integrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'force_backup' }),
      });
      if (res.ok) {
        showToast(
          lang === 'bn'
            ? 'ডিস্ক ব্যাকআপ সফলভাবে আপডেট হয়েছে'
            : 'Disk database snapshot saved'
        );
        await loadData();
      }
    } finally {
      setBusyAction(null);
    }
  };

  if (loading && !payload) {
    return (
      <div className="rounded-3xl border border-[#F1DCE6] bg-white p-10 text-center text-xs font-semibold text-[#D70F64] flex items-center justify-center gap-2">
        <Loader2 className="w-4 h-4 animate-spin" />
        <span>
          {lang === 'bn'
            ? 'ব্যাকএন্ড, API ও ইন্টিগ্রেশন তথ্য লোড হচ্ছে...'
            : 'Loading backend, APIs & integrations...'}
        </span>
      </div>
    );
  }

  if (!payload) return null;

  const sizeKb = (payload.storage.sizeBytes / 1024).toFixed(1);

  return (
    <div className="space-y-6" data-testid="admin-integrations-panel">
      {/* Row 1: Persistent Disk Backend & Gemini AI Status */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-3xl border border-[#F1DCE6] bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#D70F64] flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5" />
                <span>
                  {lang === 'bn'
                    ? 'পারসিস্টেন্ট ব্যাকএন্ড স্টোরেজ'
                    : 'Persistent Backend Database'}
                </span>
              </p>
              <h3 className="font-editorial text-xl text-[#111827] mt-0.5">
                {lang === 'bn'
                  ? 'অ্যাটমিক ডিস্ক স্টোর ও লাইভ ব্যাকআপ'
                  : 'Atomic Disk Store & Snapshot Persistence'}
              </h3>
            </div>
            <button
              type="button"
              data-testid="force-backup-btn"
              disabled={busyAction === 'force_backup'}
              onClick={() => void handleForceBackup()}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#111827] hover:bg-[#D70F64] text-white px-4 py-2 text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
            >
              {busyAction === 'force_backup' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <HardDrive className="w-3.5 h-3.5 text-[#F9C823]" />
              )}
              <span>{lang === 'bn' ? 'ফোর্স ডিস্ক স্ন্যাপশট' : 'Force Disk Snapshot'}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="rounded-2xl bg-[#FFF5F9] border border-[#F1DCE6] p-3">
              <p className="text-[#64748B] font-semibold">
                {lang === 'bn' ? 'ডিস্ক ফাইল' : 'Disk File'}
              </p>
              <p className="font-mono font-extrabold text-[#111827] mt-1">
                {payload.storage.exists ? `${sizeKb} KB` : 'Pending'}
              </p>
            </div>
            <div className="rounded-2xl bg-[#FFF5F9] border border-[#F1DCE6] p-3">
              <p className="text-[#64748B] font-semibold">
                {lang === 'bn' ? 'পণ্য / অর্ডার' : 'Products / Orders'}
              </p>
              <p className="font-mono font-extrabold text-[#111827] mt-1">
                {payload.storage?.counts?.products ?? 0} / {payload.storage?.counts?.orders ?? 0}
              </p>
            </div>
            <div className="rounded-2xl bg-[#FFF5F9] border border-[#F1DCE6] p-3">
              <p className="text-[#64748B] font-semibold">
                {lang === 'bn' ? 'সক্রিয় API কী' : 'Active API Keys'}
              </p>
              <p className="font-mono font-extrabold text-[#D70F64] mt-1">
                {payload.storage?.counts?.apiKeys ?? payload.apiKeys?.filter((k) => k.isActive).length ?? 0}
              </p>
            </div>
            <div className="rounded-2xl bg-[#FFF5F9] border border-[#F1DCE6] p-3">
              <p className="text-[#64748B] font-semibold">
                {lang === 'bn' ? 'ওয়েববুক' : 'Webhooks'}
              </p>
              <p className="font-mono font-extrabold text-[#111827] mt-1">
                {payload.storage?.counts?.webhooks ?? payload.webhooks?.length ?? 0}
              </p>
            </div>
          </div>

          <p className="text-[11px] font-mono text-[#475569] bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 truncate">
            {payload.storage.filePath}
            {payload.storage.updatedAt ? ` · Saved ${new Date(payload.storage.updatedAt).toLocaleString()}` : ''}
          </p>
        </div>

        <div className="lg:col-span-5 rounded-3xl border border-[#F1DCE6] bg-white p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#D70F64] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'AI ইঞ্জিন স্ট্যাটাস' : 'Gemini AI Engine'}</span>
              </p>
              <h3 className="font-editorial text-xl text-[#111827] mt-0.5">
                {lang === 'bn' ? 'AI স্টাইলিস্ট ও কপি অ্যাসিস্ট্যান্ট' : 'AI Stylist & Admin Copywriter'}
              </h3>
            </div>
            <span
              className={`px-3 py-1 rounded-full text-[11px] font-extrabold ${
                payload.ai.configured
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border border-amber-200'
              }`}
            >
              {payload.ai.configured
                ? lang === 'bn'
                  ? 'সক্রিয়'
                  : 'Connected'
                : lang === 'bn'
                ? 'কী সেট করা নেই'
                : 'API Key Needed'}
            </span>
          </div>

          <div className="space-y-2 text-xs text-[#475569]">
            <p>
              <strong className="text-[#111827]">Model:</strong>{' '}
              <span className="font-mono text-[#D70F64]">{payload.ai.model}</span>
            </p>
            <p>
              {lang === 'bn'
                ? 'ক্রেতাদের জন্য লাইভ AI ফ্যাশন স্টাইলিস্ট (/api/ai/stylist) এবং অ্যাডমিনে প্রোডাক্ট কপি জেনারেটর (/api/ai/admin-assist) যুক্ত রয়েছে।'
                : 'Powers the storefront AI Fashion Stylist (/api/ai/stylist) and Admin bilingual product copywriter (/api/ai/admin-assist).'}
            </p>
            {!payload.ai.configured ? (
              <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
                {lang === 'bn'
                  ? 'AI ফিচার চালু করতে অ্যাপ সেটিংসের Secrets-এ GEMINI_API_KEY যোগ করুন।'
                  : 'Set GEMINI_API_KEY in project environment secrets to activate AI responses.'}
              </p>
            ) : null}
          </div>
        </div>
      </div>

      {/* Row 1.5: Outbound SMTP Email Integration */}
      <div
        className="rounded-3xl border border-[#F1DCE6] bg-white p-6 space-y-5"
        data-testid="admin-smtp-card"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#D70F64] flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'SMTP ইমেইল ইন্টিগ্রেশন' : 'SMTP Email Integration'}</span>
            </p>
            <h3 className="font-editorial text-xl text-[#111827] mt-0.5">
              {lang === 'bn'
                ? 'অর্ডার কনফার্মেশন ও অ্যালার্ট ইমেইল সেটআপ'
                : 'Outbound Order & Alert Email Server (SMTP)'}
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <span
              data-testid="smtp-status-badge"
              className={`px-3 py-1 rounded-full text-[11px] font-extrabold border ${
                payload.smtp?.source === 'admin'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : payload.smtp?.source === 'env'
                  ? 'bg-sky-50 text-sky-700 border-sky-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              {payload.smtp?.source === 'admin'
                ? lang === 'bn'
                  ? 'অ্যাডমিন SMTP চালু'
                  : 'Admin SMTP Active'
                : payload.smtp?.source === 'env'
                ? lang === 'bn'
                  ? `Env Ready (${payload.smtp.envHostPreview})`
                  : `Env Ready (${payload.smtp.envHostPreview})`
                : lang === 'bn'
                ? 'সেটআপ বাকি'
                : 'Not Configured'}
            </span>
          </div>
        </div>

        {/* Provider Presets */}
        <div className="space-y-2">
          <p className="text-[11px] font-bold text-[#475569]">
            {lang === 'bn' ? 'প্রোভাইডার প্রিসেট বেছে নিন:' : 'Quick Provider Presets:'}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {SMTP_PRESETS.map((preset) => {
              const active = smtpProvider === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  data-testid={`smtp-preset-${preset.id}`}
                  onClick={() => handleApplySmtpPreset(preset.id)}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#D70F64] text-white border-[#D70F64]'
                      : 'bg-[#FFF5F9] text-[#334155] border-[#F1DCE6] hover:border-[#D70F64]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
          {(() => {
            const currentPreset = SMTP_PRESETS.find((p) => p.id === smtpProvider);
            return currentPreset ? (
              <p className="text-[11px] text-[#64748B]">
                {lang === 'bn' ? currentPreset.hintBn : currentPreset.hint}
              </p>
            ) : null;
          })()}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* SMTP Configuration Form */}
          <form
            onSubmit={handleSaveSmtp}
            className="lg:col-span-7 rounded-2xl bg-[#FFF5F9] border border-[#F1DCE6] p-4 space-y-3.5 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-[#F1DCE6]">
              <label className="inline-flex items-center gap-2 font-extrabold text-[#111827] cursor-pointer">
                <input
                  type="checkbox"
                  data-testid="smtp-enabled-toggle"
                  checked={smtpEnabled}
                  onChange={(e) => setSmtpEnabled(e.target.checked)}
                  className="accent-[#D70F64] w-4 h-4"
                />
                <span>
                  {lang === 'bn'
                    ? 'অ্যাডমিন SMTP ইমেইল সিস্টেম চালু রাখুন'
                    : 'Enable Admin SMTP Outbound Mail'}
                </span>
              </label>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                <ShieldCheck className="w-3 h-3" />
                <span>{lang === 'bn' ? 'পাসওয়ার্ড এনক্রিপ্টেড' : 'Encrypted at rest'}</span>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-8 space-y-1">
                <label className="font-bold text-[#334155] block">
                  {lang === 'bn' ? 'SMTP হোস্ট' : 'SMTP Host'}
                </label>
                <input
                  type="text"
                  data-testid="smtp-host-input"
                  value={smtpHost}
                  onChange={(e) => setSmtpHost(e.target.value)}
                  placeholder="smtp.gmail.com"
                  className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-xs font-mono outline-none focus:border-[#D70F64]"
                />
              </div>
              <div className="sm:col-span-4 space-y-1">
                <label className="font-bold text-[#334155] block">
                  {lang === 'bn' ? 'পোর্ট' : 'Port'}
                </label>
                <input
                  type="number"
                  min={1}
                  max={65535}
                  data-testid="smtp-port-input"
                  value={smtpPort}
                  onChange={(e) => setSmtpPort(Number(e.target.value) || 587)}
                  className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-xs font-mono outline-none focus:border-[#D70F64]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="font-bold text-[#334155] block">
                  {lang === 'bn' ? 'SMTP ইউজারনেম / ইমেইল' : 'SMTP Username'}
                </label>
                <input
                  type="text"
                  autoComplete="off"
                  data-testid="smtp-username-input"
                  value={smtpUsername}
                  onChange={(e) => setSmtpUsername(e.target.value)}
                  placeholder="you@gmail.com"
                  className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-xs font-mono outline-none focus:border-[#D70F64]"
                />
              </div>
              <div className="space-y-1">
                <label className="font-bold text-[#334155] block">
                  {lang === 'bn' ? 'SMTP পাসওয়ার্ড / App Password' : 'SMTP Password / App Key'}
                  {payload.smtp?.hasPassword ? (
                    <span className="ml-1.5 text-[10px] font-bold text-emerald-700">
                      ({lang === 'bn' ? 'সেভ করা আছে' : 'Saved'})
                    </span>
                  ) : null}
                </label>
                <div className="relative">
                  <input
                    type={showSmtpPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    data-testid="smtp-password-input"
                    value={smtpPassword}
                    onChange={(e) => setSmtpPassword(e.target.value)}
                    placeholder={
                      payload.smtp?.hasPassword
                        ? lang === 'bn'
                          ? 'পরিবর্তন না করতে ফাঁকা রাখুন'
                          : 'Leave blank to keep saved password'
                        : '••••••••••••••••'
                    }
                    className="w-full rounded-xl border border-[#F1DCE6] bg-white pl-3 pr-9 py-2 text-xs font-mono outline-none focus:border-[#D70F64]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSmtpPassword((v) => !v)}
                    aria-label={showSmtpPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#D70F64] cursor-pointer"
                  >
                    {showSmtpPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="font-bold text-[#334155] block">
                  {lang === 'bn' ? 'প্রেরকের নাম' : 'From Name'}
                </label>
                <input
                  type="text"
                  data-testid="smtp-from-name-input"
                  value={smtpFromName}
                  onChange={(e) => setSmtpFromName(e.target.value)}
                  placeholder="STYLEORA"
                  className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-xs outline-none focus:border-[#D70F64]"
                />
              </div>
              <div className="space-y-1">
                <label className="font-bold text-[#334155] block">
                  {lang === 'bn' ? 'প্রেরকের ইমেইল' : 'From Email'}
                </label>
                <input
                  type="email"
                  data-testid="smtp-from-email-input"
                  value={smtpFromEmail}
                  onChange={(e) => setSmtpFromEmail(e.target.value)}
                  placeholder="orders@yourdomain.com"
                  className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-xs font-mono outline-none focus:border-[#D70F64]"
                />
              </div>
              <div className="space-y-1">
                <label className="font-bold text-[#334155] block">
                  {lang === 'bn' ? 'অ্যাডমিন অ্যালার্ট ইমেইল' : 'Admin Alert Email'}
                </label>
                <input
                  type="email"
                  data-testid="smtp-admin-email-input"
                  value={smtpAdminAlertEmail}
                  onChange={(e) => setSmtpAdminAlertEmail(e.target.value)}
                  placeholder="owner@yourdomain.com"
                  className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-xs font-mono outline-none focus:border-[#D70F64]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
              <label className="flex items-center justify-between bg-white rounded-xl px-3 py-2 border border-[#F1DCE6] cursor-pointer">
                <span className="font-semibold text-[#334155]">
                  {lang === 'bn' ? 'SSL/TLS (465)' : 'Use SSL/TLS'}
                </span>
                <input
                  type="checkbox"
                  checked={smtpSecure}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setSmtpSecure(checked);
                    if (checked && smtpPort === 587) setSmtpPort(465);
                    if (!checked && smtpPort === 465) setSmtpPort(587);
                  }}
                  className="accent-[#D70F64]"
                />
              </label>
              <label className="flex items-center justify-between bg-white rounded-xl px-3 py-2 border border-[#F1DCE6] cursor-pointer">
                <span className="font-semibold text-[#334155]">
                  {lang === 'bn' ? 'অর্ডার ইমেইল' : 'Order Emails'}
                </span>
                <input
                  type="checkbox"
                  checked={smtpNotifyOrder}
                  onChange={(e) => setSmtpNotifyOrder(e.target.checked)}
                  className="accent-[#D70F64]"
                />
              </label>
              <label className="flex items-center justify-between bg-white rounded-xl px-3 py-2 border border-[#F1DCE6] cursor-pointer">
                <span className="font-semibold text-[#334155]">
                  {lang === 'bn' ? 'মেসেজ অ্যালার্ট' : 'Contact Alerts'}
                </span>
                <input
                  type="checkbox"
                  checked={smtpNotifyMessage}
                  onChange={(e) => setSmtpNotifyMessage(e.target.checked)}
                  className="accent-[#D70F64]"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="submit"
                data-testid="smtp-save-btn"
                disabled={busyAction === 'save_smtp'}
                className="flex-1 min-w-[160px] rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white py-2.5 px-5 text-xs font-extrabold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {busyAction === 'save_smtp' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Check className="w-3.5 h-3.5" />
                )}
                <span>{lang === 'bn' ? 'SMTP সেভ করুন' : 'Save SMTP Settings'}</span>
              </button>
              <button
                type="button"
                disabled={busyAction === 'clear_smtp'}
                onClick={() => void handleClearSmtp()}
                className="rounded-full border border-[#F1DCE6] bg-white hover:border-[#D70F64] text-[#475569] hover:text-[#D70F64] py-2.5 px-4 text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {lang === 'bn' ? 'রিসেট' : 'Reset'}
              </button>
            </div>
          </form>

          {/* Test SMTP & Delivery Logs */}
          <div className="lg:col-span-5 space-y-3 text-xs">
            <div className="rounded-2xl border border-[#F1DCE6] bg-white p-4 space-y-3">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#111827]">
                {lang === 'bn' ? 'কানেকশন ও টেস্ট ইমেইল' : 'Verify & Send Test Email'}
              </h4>
              <p className="text-[11px] text-[#64748B]">
                {lang === 'bn'
                  ? 'আগে SMTP সেটিংস সেভ করুন, তারপর নিচে একটি ইমেইল দিয়ে লাইভ টেস্ট করুন।'
                  : 'Save your SMTP configuration first, then run a live handshake & test email.'}
              </p>
              <input
                type="email"
                data-testid="smtp-test-email-input"
                value={smtpTestEmail}
                onChange={(e) => setSmtpTestEmail(e.target.value)}
                placeholder="test@example.com"
                className="w-full rounded-xl border border-[#F1DCE6] bg-[#FFF5F9]/50 px-3 py-2 text-xs font-mono outline-none focus:border-[#D70F64]"
              />
              <button
                type="button"
                data-testid="smtp-test-btn"
                disabled={busyAction === 'test_smtp'}
                onClick={() => void handleTestSmtp()}
                className="w-full rounded-full bg-[#111827] hover:bg-[#D70F64] text-white py-2.5 text-xs font-extrabold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {busyAction === 'test_smtp' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5 text-[#F9C823]" />
                )}
                <span>{lang === 'bn' ? 'টেস্ট ইমেইল পাঠান' : 'Verify & Send Test'}</span>
              </button>

              {smtpTestFeedback ? (
                <div
                  data-testid="smtp-test-feedback"
                  className={`rounded-xl px-3 py-2 text-[11px] font-semibold border ${
                    smtpTestFeedback.ok
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-rose-50 text-rose-700 border-rose-200'
                  }`}
                >
                  {smtpTestFeedback.message}
                </div>
              ) : payload.smtp?.lastTestedAt ? (
                <div
                  className={`rounded-xl px-3 py-2 text-[11px] border ${
                    payload.smtp.lastTestStatus === 'ok'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-rose-50 text-rose-700 border-rose-200'
                  }`}
                >
                  <strong>{lang === 'bn' ? 'সর্বশেষ টেস্ট:' : 'Last test:'}</strong>{' '}
                  {payload.smtp.lastTestMessage}
                </div>
              ) : null}
            </div>

            <div className="rounded-2xl border border-[#F1DCE6] bg-[#FFF5F9]/40 p-3.5 space-y-2">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#475569] flex items-center gap-1.5">
                <Activity className="w-3 h-3 text-[#D70F64]" />
                <span>{lang === 'bn' ? 'সাম্প্রতিক ইমেইল লগ' : 'Recent SMTP Delivery Logs'}</span>
              </p>
              {!payload.smtpLogs || payload.smtpLogs.length === 0 ? (
                <p className="text-[11px] text-[#64748B]">
                  {lang === 'bn'
                    ? 'এখনো কোনো ইমেইল পাঠানো হয়নি।'
                    : 'No outbound SMTP emails logged yet.'}
                </p>
              ) : (
                <div className="space-y-1.5 max-h-40 overflow-y-auto text-[11px] font-mono">
                  {payload.smtpLogs.slice(0, 8).map((log) => (
                    <div
                      key={log.id}
                      className="rounded-lg border border-[#F1DCE6] bg-white px-2.5 py-1.5 space-y-0.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-semibold text-[#111827]">
                          [{log.kind}] {log.to}
                        </span>
                        <span
                          className={
                            log.success
                              ? 'text-emerald-700 font-bold shrink-0'
                              : 'text-[#D70F64] font-bold shrink-0'
                          }
                        >
                          {log.success ? 'SENT' : 'FAIL'} ({log.durationMs}ms)
                        </span>
                      </div>
                      {log.error ? (
                        <p className="text-[10px] text-rose-600 truncate">{log.error}</p>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Row 2: External REST API v1 Keys */}
      <div className="rounded-3xl border border-[#F1DCE6] bg-white p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#D70F64] flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'এক্সটার্নাল REST API v1' : 'External REST API v1'}</span>
            </p>
            <h3 className="font-editorial text-xl text-[#111827] mt-0.5">
              {lang === 'bn'
                ? 'API কী ম্যানেজমেন্ট ও এন্ডপয়েন্ট ডকুমেন্টেশন'
                : 'API Keys & Headless Storefront Endpoints'}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#F1DCE6] hover:border-[#D70F64] px-3.5 py-1.5 text-xs font-bold cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handleCreateApiKey} className="lg:col-span-5 rounded-2xl bg-[#FFF5F9] border border-[#F1DCE6] p-4 space-y-3">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#111827]">
              {lang === 'bn' ? 'নতুন API Key তৈরি করুন' : 'Generate New API Key'}
            </h4>
            <input
              type="text"
              required
              data-testid="new-api-key-name"
              value={newKeyName}
              onChange={(e) => setNewKeyName(e.target.value)}
              placeholder={lang === 'bn' ? 'যেমন: Mobile App / ERP Sync' : 'e.g. Mobile App / ERP Sync'}
              className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-xs outline-none focus:border-[#D70F64]"
            />
            <div className="flex flex-wrap gap-1.5">
              {(['read:catalog', 'read:orders', 'write:orders', 'write:webhooks'] as ApiKeyScope[]).map(
                (scope) => {
                  const active = newKeyScopes.includes(scope);
                  return (
                    <button
                      key={scope}
                      type="button"
                      onClick={() =>
                        setNewKeyScopes((prev) =>
                          prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]
                        )
                      }
                      className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold border cursor-pointer ${
                        active
                          ? 'bg-[#D70F64] text-white border-[#D70F64]'
                          : 'bg-white text-[#475569] border-[#F1DCE6]'
                      }`}
                    >
                      {scope}
                    </button>
                  );
                }
              )}
            </div>
            <button
              type="submit"
              data-testid="create-api-key-btn"
              disabled={busyAction === 'create_api_key'}
              className="w-full rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white py-2.5 text-xs font-extrabold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'API Key তৈরি করুন' : 'Create API Key'}</span>
            </button>

            {revealedPlainKey ? (
              <div
                data-testid="revealed-api-key"
                className="rounded-xl bg-[#111827] text-white p-3 space-y-1.5 text-xs"
              >
                <p className="text-[10px] uppercase tracking-wider text-[#F9C823] font-bold">
                  {lang === 'bn'
                    ? 'এই কী-টি একবারই দেখা যাবে — কপি করে রাখুন:'
                    : 'Copy this secret key now (shown once):'}
                </p>
                <div className="flex items-center justify-between gap-2">
                  <code className="font-mono text-[11px] break-all select-all">
                    {revealedPlainKey}
                  </code>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(revealedPlainKey).catch(() => {});
                      setCopiedKey(true);
                      window.setTimeout(() => setCopiedKey(false), 2000);
                    }}
                    className="shrink-0 rounded-lg bg-white/15 hover:bg-white/25 px-2.5 py-1 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedKey ? <Check className="w-3 h-3 text-[#F9C823]" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedKey ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>
            ) : null}
          </form>

          <div className="lg:col-span-7 space-y-3">
            <div className="rounded-2xl bg-[#111827] text-white p-3.5 text-[11px] font-mono space-y-1 overflow-x-auto">
              <p className="text-[#F9C823] font-bold uppercase tracking-wider text-[10px]">
                REST API v1 Endpoints
              </p>
              <p>GET {originUrl}/api/v1/catalog</p>
              <p>GET {originUrl}/api/v1/orders -H &quot;x-api-key: sty_live_...&quot;</p>
              <p>POST {originUrl}/api/v1/orders -H &quot;x-api-key: sty_live_...&quot;</p>
            </div>

            {payload.apiKeys.length === 0 ? (
              <p className="text-xs text-[#64748B] rounded-2xl border border-dashed border-[#F1DCE6] p-4 text-center">
                {lang === 'bn'
                  ? 'এখনো কোনো এক্সটার্নাল API Key তৈরি করা হয়নি।'
                  : 'No external API keys created yet.'}
              </p>
            ) : (
              <div className="space-y-2">
                {payload.apiKeys.map((k) => (
                  <div
                    key={k.id}
                    className="rounded-2xl border border-[#F1DCE6] p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <p className="font-bold text-[#111827]">
                        {k.name}{' '}
                        <span className="font-mono text-[11px] text-[#D70F64] ml-1">
                          {k.prefix}...
                        </span>
                      </p>
                      <p className="text-[11px] text-[#64748B] font-mono mt-0.5">
                        {k.scopes.join(', ')} · {k.requestCount} requests
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleToggleOrDeleteKey('toggle_api_key', k.id)}
                        className={`px-3 py-1 rounded-full text-[10px] font-bold border cursor-pointer ${
                          k.isActive
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-slate-100 text-slate-600 border-slate-200'
                        }`}
                      >
                        {k.isActive ? 'Active' : 'Paused'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggleOrDeleteKey('delete_api_key', k.id)}
                        className="p-1.5 text-[#475569] hover:text-[#D70F64] cursor-pointer"
                        aria-label={`Delete ${k.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Row 3: Outbound Webhooks */}
      <div className="rounded-3xl border border-[#F1DCE6] bg-white p-6 space-y-5">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#D70F64] flex items-center gap-1.5">
            <Webhook className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'লাইভ ওয়েববুক সিস্টেম' : 'HMAC-Signed Outbound Webhooks'}</span>
          </p>
          <h3 className="font-editorial text-xl text-[#111827] mt-0.5">
            {lang === 'bn'
              ? 'রিয়েল-টাইম অর্ডার ও ইনভেন্টরি ইভেন্ট'
              : 'Real-Time Order, Inventory & Customer Event Webhooks'}
          </h3>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handleCreateWebhook} className="lg:col-span-5 rounded-2xl bg-[#FFF5F9] border border-[#F1DCE6] p-4 space-y-3">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#111827]">
              {lang === 'bn' ? 'নতুন ওয়েববুক যুক্ত করুন' : 'Register Webhook Endpoint'}
            </h4>
            <input
              type="text"
              required
              value={whName}
              onChange={(e) => setWhName(e.target.value)}
              placeholder={lang === 'bn' ? 'নাম (যেমন: CRM Sync)' : 'Name (e.g. CRM Order Hook)'}
              className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-xs outline-none focus:border-[#D70F64]"
            />
            <input
              type="url"
              required
              value={whUrl}
              onChange={(e) => setWhUrl(e.target.value)}
              placeholder="https://example.com/webhooks/styleora"
              className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-xs font-mono outline-none focus:border-[#D70F64]"
            />
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  'order.created',
                  'order.status_changed',
                  'customer.message',
                  'product.low_stock',
                ] as WebhookEventType[]
              ).map((ev) => {
                const active = whEvents.includes(ev);
                return (
                  <button
                    key={ev}
                    type="button"
                    onClick={() =>
                      setWhEvents((prev) =>
                        prev.includes(ev) ? prev.filter((x) => x !== ev) : [...prev, ev]
                      )
                    }
                    className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold border cursor-pointer ${
                      active
                        ? 'bg-[#D70F64] text-white border-[#D70F64]'
                        : 'bg-white text-[#475569] border-[#F1DCE6]'
                    }`}
                  >
                    {ev}
                  </button>
                );
              })}
            </div>
            <button
              type="submit"
              disabled={busyAction === 'save_webhook'}
              className="w-full rounded-full bg-[#111827] hover:bg-[#D70F64] text-white py-2.5 text-xs font-extrabold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'ওয়েববুক সেভ করুন' : 'Add Webhook'}</span>
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {payload.webhooks.length === 0 ? (
              <p className="text-xs text-[#64748B] rounded-2xl border border-dashed border-[#F1DCE6] p-4 text-center">
                {lang === 'bn'
                  ? 'কোনো ওয়েববুক এন্ডপয়েন্ট এখনো যুক্ত হয়নি।'
                  : 'No webhook endpoints registered yet.'}
              </p>
            ) : (
              <div className="space-y-2">
                {payload.webhooks.map((w) => (
                  <div
                    key={w.id}
                    className="rounded-2xl border border-[#F1DCE6] p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-[#111827]">{w.name}</p>
                      <p className="text-[11px] font-mono text-[#475569] truncate">{w.url}</p>
                      <p className="text-[10px] font-mono text-[#D70F64] mt-0.5">
                        {w.events.join(', ')} · Secret {w.secretPreview}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busyAction === `test_webhook-${w.id}`}
                        onClick={() => void handleWebhookAction('test_webhook', w.id)}
                        className="px-2.5 py-1 rounded-full bg-[#FFF5F9] border border-[#F1DCE6] hover:border-[#D70F64] text-[#D70F64] text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Send className="w-3 h-3" />
                        <span>Ping</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleWebhookAction('toggle_webhook', w.id)}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold border cursor-pointer ${
                          w.isActive
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-slate-100 text-slate-600 border-slate-200'
                        }`}
                      >
                        {w.isActive ? 'On' : 'Off'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleWebhookAction('delete_webhook', w.id)}
                        className="p-1.5 text-[#475569] hover:text-[#D70F64] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {payload.webhookLogs.length > 0 ? (
              <div className="rounded-2xl border border-[#F1DCE6] bg-[#FFF5F9]/40 p-3 space-y-1.5">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#475569] flex items-center gap-1.5">
                  <Activity className="w-3 h-3 text-[#D70F64]" />
                  <span>{lang === 'bn' ? 'সাম্প্রতিক ওয়েববুক লগ' : 'Recent Delivery Logs'}</span>
                </p>
                <div className="space-y-1 max-h-36 overflow-y-auto text-[11px] font-mono">
                  {payload.webhookLogs.slice(0, 8).map((log) => (
                    <div key={log.id} className="flex items-center justify-between gap-2 bg-white px-2.5 py-1 rounded-lg border border-[#F1DCE6]">
                      <span className="truncate">
                        [{log.event}] {log.targetUrl}
                      </span>
                      <span className={log.success ? 'text-emerald-700 font-bold' : 'text-[#D70F64] font-bold'}>
                        {log.statusCode ?? 'ERR'} ({log.durationMs}ms)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* Row 4: Bangladesh Courier API Integrations */}
      <div className="rounded-3xl border border-[#F1DCE6] bg-white p-6 space-y-4">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#D70F64] flex items-center gap-1.5">
            <Truck className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'বাংলাদেশ কুরিয়ার ইন্টিগ্রেশন' : 'Bangladesh Courier APIs'}</span>
          </p>
          <h3 className="font-editorial text-xl text-[#111827] mt-0.5">
            Steadfast, Pathao & RedX Parcel Sync
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {payload.couriers.map((c) => {
            const draft = courierDrafts[c.provider] || c;
            return (
              <div
                key={c.provider}
                className="rounded-2xl border border-[#F1DCE6] bg-[#FFF5F9] p-4 space-y-3 text-xs"
              >
                <div className="flex items-center justify-between">
                  <strong className="text-sm text-[#111827]">{c.displayName}</strong>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      c.envConfigured
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-white text-[#64748B] border border-[#F1DCE6]'
                    }`}
                  >
                    {c.envConfigured ? 'Env Ready' : 'Env Optional'}
                  </span>
                </div>

                <label className="flex items-center justify-between bg-white rounded-xl px-3 py-2 border border-[#F1DCE6] cursor-pointer">
                  <span>{lang === 'bn' ? 'চালু রাখুন' : 'Enabled'}</span>
                  <input
                    type="checkbox"
                    checked={draft.enabled}
                    onChange={(e) =>
                      setCourierDrafts((prev) => ({
                        ...prev,
                        [c.provider]: { ...draft, enabled: e.target.checked },
                      }))
                    }
                    className="accent-[#D70F64]"
                  />
                </label>

                <label className="flex items-center justify-between bg-white rounded-xl px-3 py-2 border border-[#F1DCE6] cursor-pointer">
                  <span>{lang === 'bn' ? 'শিপড হলে অটো-বুক' : 'Auto-book on Shipped'}</span>
                  <input
                    type="checkbox"
                    checked={draft.autoSyncOnShip}
                    onChange={(e) =>
                      setCourierDrafts((prev) => ({
                        ...prev,
                        [c.provider]: { ...draft, autoSyncOnShip: e.target.checked },
                      }))
                    }
                    className="accent-[#D70F64]"
                  />
                </label>

                <input
                  type="text"
                  value={draft.merchantCode}
                  onChange={(e) =>
                    setCourierDrafts((prev) => ({
                      ...prev,
                      [c.provider]: { ...draft, merchantCode: e.target.value },
                    }))
                  }
                  placeholder="Merchant / Store ID"
                  className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-xs outline-none focus:border-[#D70F64]"
                />

                <input
                  type="text"
                  value={draft.pickupHub}
                  onChange={(e) =>
                    setCourierDrafts((prev) => ({
                      ...prev,
                      [c.provider]: { ...draft, pickupHub: e.target.value },
                    }))
                  }
                  placeholder="Pickup Hub"
                  className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-xs outline-none focus:border-[#D70F64]"
                />

                <button
                  type="button"
                  disabled={busyAction === `courier-${c.provider}`}
                  onClick={() => void handleSaveCourier(c.provider)}
                  className="w-full rounded-full bg-[#111827] hover:bg-[#D70F64] text-white py-2 text-[11px] font-extrabold uppercase tracking-wider cursor-pointer"
                >
                  {lang === 'bn' ? 'কুরিয়ার সেভ' : 'Save Courier'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
