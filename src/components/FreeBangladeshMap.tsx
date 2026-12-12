'use client';

import React, { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { Check, Clock, ExternalLink, MapPin, Navigation, Store, Truck } from 'lucide-react';
import { useStore } from '@/components/StoreProvider';
import {
  BANGLADESH_DELIVERY_HUBS,
  formatBdt,
  resolveBangladeshCoordinates,
  type DeliveryHubPoint,
} from '@/lib/bangladesh';

const FreeBangladeshMapCanvas = dynamic(() => import('@/components/FreeBangladeshMapCanvas'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[320px] sm:h-[360px] rounded-2xl bg-[#FFF5F9] border border-[#F1DCE6] flex items-center justify-center text-xs font-semibold text-[#D70F64]">
      Loading interactive map...
    </div>
  ),
});

interface FreeBangladeshMapProps {
  district?: string;
  area?: string;
  compact?: boolean;
  showHubSelector?: boolean;
  className?: string;
}

export function FreeBangladeshMap({
  district,
  area,
  compact = false,
  showHubSelector = true,
  className = '',
}: FreeBangladeshMapProps) {
  const { lang, settings, deliveryLocation, setDeliveryLocation, showToast } = useStore();

  const initialHub = useMemo(() => {
    const targetArea = (area || deliveryLocation.area || '').toLowerCase();
    const targetDist = (district || deliveryLocation.district || '').toLowerCase();
    return (
      BANGLADESH_DELIVERY_HUBS.find(
        (h) =>
          (targetArea && h.area.toLowerCase().includes(targetArea)) ||
          (targetDist && h.district.toLowerCase() === targetDist)
      ) || BANGLADESH_DELIVERY_HUBS[0]
    );
  }, [area, deliveryLocation.area, deliveryLocation.district, district]);

  const [selectedHub, setSelectedHub] = useState<DeliveryHubPoint>(initialHub);
  const [explicitHubPick, setExplicitHubPick] = useState(false);

  const flagshipLat = settings?.storeLat || 23.7937;
  const flagshipLng = settings?.storeLng || 90.4066;
  const flagshipLabel =
    lang === 'bn'
      ? settings?.storeMapLabelBn || 'স্টাইলোরা অনলাইন শপ — ৬৪ জেলায় হোম ডেলিভারি'
      : settings?.storeMapLabel || 'STYLEORA Online Store — 64-District Bangladesh Delivery';
  const flagshipAddress =
    lang === 'bn'
      ? settings?.storeAddressBn || '১০০% অনলাইন ফ্যাশন শপ · ডিসপ্যাচ হাব: ঢাকা (সারাদেশে হোম ডেলিভারি)'
      : settings?.storeAddress || '100% Online Fashion Store · Dispatch Hub: Dhaka (Delivery Across 64 Districts)';
  const storeHours =
    lang === 'bn'
      ? settings?.storeHoursBn || 'অনলাইন অর্ডার ২৪/৭ · লাইভ সাপোর্ট: সকাল ৯টা – রাত ১১টা'
      : settings?.storeHours || 'Online Orders 24/7 · Live Message Support: 9:00 AM – 11:00 PM';

  const activeCoords = useMemo(() => {
    if (explicitHubPick) {
      return { lat: selectedHub.lat, lng: selectedHub.lng };
    }
    if (district || area) {
      return resolveBangladeshCoordinates(district || 'Dhaka', area);
    }
    return { lat: selectedHub.lat, lng: selectedHub.lng };
  }, [area, district, explicitHubPick, selectedHub]);

  const activeHubForInfo = explicitHubPick ? selectedHub : initialHub;
  const destinationLabel = district
    ? `${area ? `${area}, ` : ''}${district}`
    : `${activeHubForInfo.area}, ${activeHubForInfo.district}`;

  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${activeCoords.lat},${activeCoords.lng}`;

  const handleSetDeliveryArea = () => {
    setDeliveryLocation({
      district: activeHubForInfo.district,
      area: activeHubForInfo.area,
    });
    showToast(
      lang === 'bn'
        ? `ডেলিভারি এলাকা সেট হয়েছে: ${activeHubForInfo.area}, ${activeHubForInfo.district}`
        : `Delivery area set to ${activeHubForInfo.area}, ${activeHubForInfo.district}`
    );
  };

  return (
    <div
      className={`rounded-3xl border border-[#F1DCE6] bg-white shadow-xs overflow-hidden ${className}`}
    >
      <div className="p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#D70F64] flex items-center gap-1.5">
              <Navigation className="w-3.5 h-3.5" />
              <span>
                {lang === 'bn'
                  ? '১০০% অনলাইন শপ · ৬৪ জেলা ডেলিভারি ম্যাপ'
                  : '100% Online Store · 64-District Delivery Map'}
              </span>
            </p>
            <h3 className="font-editorial text-xl sm:text-2xl text-[#111827] mt-0.5">
              {flagshipLabel}
            </h3>
          </div>

          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#F1DCE6] bg-[#FFF5F9] hover:border-[#D70F64] text-[#D70F64] px-4 py-2 text-xs font-bold transition-colors shrink-0"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'ম্যাপে দিকনির্দেশনা' : 'Directions on Google Maps'}</span>
          </a>
        </div>

        {showHubSelector ? (
          <div className="flex flex-wrap gap-1.5">
            {BANGLADESH_DELIVERY_HUBS.map((hub) => {
              const active = activeHubForInfo.id === hub.id;
              return (
                <button
                  key={hub.id}
                  type="button"
                  onClick={() => {
                    setSelectedHub(hub);
                    setExplicitHubPick(true);
                  }}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                    active
                      ? 'bg-[#D70F64] text-white shadow-xs'
                      : 'bg-[#FFF5F9] text-[#475569] hover:text-[#111827] border border-[#F1DCE6]'
                  }`}
                >
                  <MapPin className="w-3 h-3" />
                  <span>{hub.area}</span>
                </button>
              );
            })}
          </div>
        ) : null}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className={compact ? 'lg:col-span-12' : 'lg:col-span-8'}>
            <FreeBangladeshMapCanvas
              lang={lang}
              hubs={BANGLADESH_DELIVERY_HUBS}
              flagshipLat={flagshipLat}
              flagshipLng={flagshipLng}
              flagshipLabel={flagshipLabel}
              flagshipAddress={flagshipAddress}
              focusLat={activeCoords.lat}
              focusLng={activeCoords.lng}
              destinationLabel={destinationLabel}
              selectedHubId={activeHubForInfo.id}
              onSelectHub={(hub) => {
                setSelectedHub(hub);
                setExplicitHubPick(true);
              }}
              heightClassName={compact ? 'h-[250px]' : 'h-[320px] sm:h-[360px]'}
            />
          </div>

          {!compact ? (
            <div className="lg:col-span-4 rounded-2xl bg-[#FFF5F9] border border-[#F1DCE6] p-4 sm:p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="rounded-2xl bg-white p-3.5 border border-[#F1DCE6] space-y-1.5">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#D70F64] flex items-center gap-1.5">
                    <Store className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? 'অনলাইন ডিসপ্যাচ হাব' : 'Online Dispatch Hub'}</span>
                  </p>
                  <p className="text-xs font-bold text-[#111827]">{flagshipAddress}</p>
                  <p className="text-[11px] text-[#475569] flex items-center gap-1">
                    <Clock className="w-3 h-3 text-[#D70F64]" />
                    <span>{storeHours}</span>
                  </p>
                </div>

                <div className="rounded-2xl bg-white p-3.5 border border-[#F1DCE6] space-y-1.5">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#111827] flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-[#D70F64]" />
                    <span>
                      {lang === 'bn'
                        ? activeHubForInfo.nameBn
                        : activeHubForInfo.nameEn}
                    </span>
                  </p>
                  <p className="text-xs text-[#475569]">
                    {lang === 'bn'
                      ? activeHubForInfo.addressBn
                      : activeHubForInfo.addressEn}
                  </p>
                  <div className="flex items-center justify-between pt-1 text-xs">
                    <span className="font-bold text-[#D70F64]">
                      {lang === 'bn' ? activeHubForInfo.etaBn : activeHubForInfo.etaEn}
                    </span>
                    <span className="font-mono font-bold text-[#111827]">
                      {formatBdt(activeHubForInfo.feeBdt, lang)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={handleSetDeliveryArea}
                  className="w-full rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white py-2.5 px-4 text-xs font-extrabold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>
                    {lang === 'bn'
                      ? `${activeHubForInfo.area}-কে ডেলিভারি এলাকা সেট করুন`
                      : `Set ${activeHubForInfo.area} as My Area`}
                  </span>
                </button>
                <p className="text-[10px] text-center text-[#64748B]">
                  {lang === 'bn'
                    ? 'ফ্রি OpenStreetMap · কোনো চার্জ বা কী ছাড়াই লাইভ লোকেশন'
                    : 'Powered by OpenStreetMap · Free live Bangladesh coverage'}
                </p>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
