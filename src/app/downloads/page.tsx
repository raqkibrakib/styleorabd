'use client';

import React, { useState } from 'react';
import { Download, Film, Headphones, Loader2, CheckCircle2 } from 'lucide-react';

interface MediaItem {
  id: string;
  title: string;
  subtitle: string;
  file: string;
  sizeLabel: string;
  duration: string;
  kind: 'video' | 'audio';
  badge?: string;
}

const ITEMS: MediaItem[] = [
  {
    id: 'order-guide-hd',
    title: 'কীভাবে অর্ডার করবেন — নতুন HD 1080p বাংলা গাইড',
    subtitle: 'ইন্ট্রো/আউট্রো, আপডেটেড কার্ড, লাইভ ম্যাপ ও GPS রিটার্ন, কার্ট, বিকাশ/নগদ/COD ও নাইট মোড',
    file: '/videos/styleora-order-guide-bn-hd.mp4',
    sizeLabel: '২২.৬ MB',
    duration: '১:১৩',
    kind: 'video',
    badge: 'নতুন · YouTube Ready',
  },
  {
    id: 'promo-ad',
    title: 'STYLEORA প্রোমো অ্যাড ভিডিও (1080p)',
    subtitle: 'ফ্যাশন ক্যাম্পেইন ও ব্র্যান্ড প্রমোশন ভিডিও',
    file: '/videos/styleora-promo-ad-1080p.mp4',
    sizeLabel: '২৩ MB',
    duration: '১:১২',
    kind: 'video',
  },
  {
    id: 'old-tutorial',
    title: 'আগের টিউটোরিয়াল ভিডিও (1080p ব্যাকআপ)',
    subtitle: 'আগের ভার্সনের বাংলা অর্ডার গাইড',
    file: '/videos/styleora-tutorial-bn-1080p.mp4',
    sizeLabel: '১২ MB',
    duration: '১:১০',
    kind: 'video',
  },
  {
    id: 'voiceover',
    title: 'বাংলা ভয়েসওভার অডিও (MP3)',
    subtitle: '৪৮kHz স্টুডিও কোয়ালিটি বাংলা ন্যারেশন',
    file: '/videos/styleora-bangla-voiceover.mp3',
    sizeLabel: '১.৭ MB',
    duration: '১:১৩',
    kind: 'audio',
  },
];

export default function DownloadsPage() {
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [doneIds, setDoneIds] = useState<Record<string, boolean>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSafeDownload = async (item: MediaItem) => {
    setErrorMsg(null);
    setDownloadingId(item.id);
    setProgress((p) => ({ ...p, [item.id]: 0 }));

    try {
      const head = await fetch(item.file, { method: 'HEAD' });
      const total = Number(head.headers.get('content-length') || 0);
      const chunks: Uint8Array[] = [];

      if (total > 0) {
        const chunkSize = 2 * 1024 * 1024; // 2 MB Range chunks (always proxy-safe)
        let offset = 0;
        while (offset < total) {
          const end = Math.min(offset + chunkSize - 1, total - 1);
          const res = await fetch(item.file, {
            headers: { Range: `bytes=${offset}-${end}` },
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const buf = new Uint8Array(await res.arrayBuffer());
          chunks.push(buf);
          offset += buf.byteLength;
          setProgress((p) => ({
            ...p,
            [item.id]: Math.min(100, Math.round((offset / total) * 100)),
          }));
        }
      } else {
        const res = await fetch(item.file);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        chunks.push(new Uint8Array(await res.arrayBuffer()));
        setProgress((p) => ({ ...p, [item.id]: 100 }));
      }

      const blob = new Blob(chunks as BlobPart[], {
        type: item.kind === 'video' ? 'video/mp4' : 'audio/mpeg',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = item.file.split('/').pop() || 'styleora-media';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      setDoneIds((d) => ({ ...d, [item.id]: true }));
    } catch {
      setErrorMsg('ডাউনলোড করতে সমস্যা হয়েছে — নিচের প্লেয়ারের ⋮ মেনু থেকে Save / Download চেষ্টা করুন।');
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F9] dark:bg-[#0B0F19] text-[#111827] dark:text-[#F1F5F9] py-10 px-4 sm:px-6 transition-colors">
      <div className="mx-auto max-w-5xl space-y-8">
        <div className="space-y-2">
          <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-[#D70F64]">
            STYLEORA Media Hub
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            ভিডিও ও অডিও প্রিভিউ ও ডাউনলোড
          </h1>
          <p className="text-sm text-[#64748B] dark:text-[#94A3B8]">
            YouTube-এ আপলোড করার জন্য নিচ থেকে সরাসরি প্লে করে দেখুন এবং এক ক্লিকেই ডাউনলোড করুন।
          </p>
        </div>

        {errorMsg ? (
          <div className="rounded-2xl border border-rose-300 bg-rose-50 dark:bg-rose-950/40 dark:border-rose-800 px-4 py-3 text-sm text-rose-700 dark:text-rose-200">
            {errorMsg}
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-6">
          {ITEMS.map((item) => {
            const isBusy = downloadingId === item.id;
            const pct = progress[item.id] ?? 0;
            const isDone = doneIds[item.id];
            return (
              <div
                key={item.id}
                className="rounded-3xl bg-white dark:bg-[#131A2A] border border-[#EFE2EA] dark:border-white/10 p-5 sm:p-6 shadow-sm space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {item.kind === 'video' ? (
                        <Film className="w-4 h-4 text-[#D70F64] shrink-0" />
                      ) : (
                        <Headphones className="w-4 h-4 text-[#D70F64] shrink-0" />
                      )}
                      <h2 className="text-base sm:text-lg font-extrabold leading-snug">
                        {item.title}
                      </h2>
                      {item.badge ? (
                        <span className="rounded-full bg-[#D70F64] text-white text-[10px] font-bold px-2.5 py-0.5 whitespace-nowrap">
                          {item.badge}
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#94A3B8]">
                      {item.subtitle} · {item.duration} · {item.sizeLabel}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleSafeDownload(item)}
                    className="inline-flex items-center gap-2 rounded-full bg-[#D70F64] hover:bg-[#B80B54] disabled:opacity-70 text-white text-xs sm:text-sm font-bold px-5 py-2.5 shadow-sm transition-colors cursor-pointer shrink-0"
                  >
                    {isBusy ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>ডাউনলোড হচ্ছে {pct}%</span>
                      </>
                    ) : isDone ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>আবার ডাউনলোড</span>
                      </>
                    ) : (
                      <>
                        <Download className="w-4 h-4" />
                        <span>ডাউনলোড করুন</span>
                      </>
                    )}
                  </button>
                </div>

                {item.kind === 'video' ? (
                  <div className="rounded-2xl overflow-hidden bg-black aspect-video border border-black/10 dark:border-white/10">
                    <video
                      controls
                      preload="metadata"
                      playsInline
                      className="w-full h-full object-contain"
                      src={item.file}
                    />
                  </div>
                ) : (
                  <div className="rounded-2xl bg-[#FAF8F9] dark:bg-[#0B0F19] border border-[#EFE2EA] dark:border-white/10 p-4">
                    <audio controls preload="metadata" className="w-full" src={item.file} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
