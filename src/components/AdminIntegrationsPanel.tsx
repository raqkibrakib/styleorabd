'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Check,
  Copy,
  Database,
  HardDrive,
  KeyRound,
  Loader2,
  Plus,
  RefreshCw,
  Send,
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
  WebhookDeliveryLog,
  WebhookEventType,
} from '@/types/fashion';
import type { GatewayCapability } from '@/lib/server/payments';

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
}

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
