'use client';

import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, QrCode } from 'lucide-react';
import { useStore } from '@/components/StoreProvider';

interface QrCodeCardProps {
  value: string;
  title?: string;
  titleBn?: string;
  subtitle?: string;
  subtitleBn?: string;
  downloadFileName?: string;
  size?: number;
  compact?: boolean;
  className?: string;
}

export function QrCodeCard({
  value,
  title,
  titleBn,
  subtitle,
  subtitleBn,
  downloadFileName = 'styleora-qr.png',
  size = 180,
  compact = false,
  className = '',
}: QrCodeCardProps) {
  const { lang, showToast } = useStore();
  const [dataUrl, setDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!value) return;
    QRCode.toDataURL(value, {
      width: Math.max(160, size * 2),
      margin: 1,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#111827',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (!cancelled) setDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setDataUrl('');
      });

    return () => {
      cancelled = true;
    };
  }, [value, size]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      showToast(lang === 'bn' ? 'লিঙ্ক কপি হয়েছে' : 'Link copied to clipboard');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast(lang === 'bn' ? 'লিঙ্ক কপি করা যায়নি' : 'Could not copy link');
    }
  };

  const handleDownload = () => {
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = downloadFileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(lang === 'bn' ? 'QR কোড ডাউনলোড হচ্ছে' : 'QR code PNG downloaded');
  };

  const displayTitle =
    lang === 'bn'
      ? titleBn || title || 'স্ক্যান করে সরাসরি দেখুন'
      : title || 'Scan QR Code';
  const displaySubtitle =
    lang === 'bn'
      ? subtitleBn || subtitle || 'মোবাইল ক্যামেরা দিয়ে স্ক্যান করুন বা শেয়ার করুন'
      : subtitle || 'Scan with any phone camera to open instantly';

  return (
    <div
      className={`rounded-3xl border border-[#F1DCE6] bg-white ${
        compact ? 'p-4' : 'p-5'
      } shadow-xs ${className}`}
    >
      <div className={`flex ${compact ? 'items-center gap-4' : 'flex-col sm:flex-row items-center gap-4'}`}>
        <div className="shrink-0 rounded-2xl border-2 border-[#D70F64]/15 bg-[#FFF5F9] p-2.5 flex items-center justify-center">
          {dataUrl ? (
            <img
              src={dataUrl}
              alt={displayTitle}
              width={size}
              height={size}
              data-testid="qr-code-image"
              className="rounded-xl bg-white object-contain"
              style={{ width: compact ? 112 : size, height: compact ? 112 : size }}
            />
          ) : (
            <div
              className="rounded-xl bg-white flex items-center justify-center text-[#D70F64]/40"
              style={{ width: compact ? 112 : size, height: compact ? 112 : size }}
            >
              <QrCode className="w-10 h-10 animate-pulse" />
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-2 text-center sm:text-left">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FFF5F9] text-[#D70F64] text-[10px] font-extrabold uppercase tracking-wider">
            <QrCode className="w-3 h-3" />
            <span>{lang === 'bn' ? 'স্মার্ট QR' : 'Smart QR'}</span>
          </div>
          <h4 className="font-editorial text-base sm:text-lg text-[#111827] leading-snug">
            {displayTitle}
          </h4>
          <p className="text-xs text-[#475569] leading-relaxed">{displaySubtitle}</p>

          <p className="text-[11px] font-mono text-[#64748B] bg-[#FFF5F9] rounded-xl px-2.5 py-1.5 truncate border border-[#F1DCE6]">
            {value}
          </p>

          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1 no-print">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#F1DCE6] bg-white hover:border-[#D70F64] hover:text-[#D70F64] px-3.5 py-1.5 text-[11px] font-bold transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>
                {copied
                  ? lang === 'bn'
                    ? 'কপি হয়েছে'
                    : 'Copied'
                  : lang === 'bn'
                  ? 'লিঙ্ক কপি'
                  : 'Copy Link'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleDownload}
              disabled={!dataUrl}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#D70F64] hover:bg-[#B80B54] disabled:opacity-50 text-white px-3.5 py-1.5 text-[11px] font-bold transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'ডাউনলোড PNG' : 'Save PNG'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
