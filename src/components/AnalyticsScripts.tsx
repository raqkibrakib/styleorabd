import React from 'react';
import Script from 'next/script';
import { sanitizeGa4Id, sanitizeGtmId, sanitizeMetaPixelId } from '@/lib/seo-integrations';

export function AnalyticsScripts({
  gaMeasurementId,
  gtmId,
  metaPixelId,
}: {
  gaMeasurementId?: string;
  gtmId?: string;
  metaPixelId?: string;
}) {
  const safeGa4 = sanitizeGa4Id(gaMeasurementId);
  const safeGtm = sanitizeGtmId(gtmId);
  const safePixel = sanitizeMetaPixelId(metaPixelId);

  if (!safeGa4 && !safeGtm && !safePixel) return null;

  return (
    <>
      {safeGtm ? (
        <Script id="styleora-gtm" strategy="afterInteractive">
          {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${safeGtm}');`}
        </Script>
      ) : null}

      {safeGa4 ? (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${safeGa4}`}
            strategy="afterInteractive"
          />
          <Script id="styleora-ga4" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${safeGa4}');`}
          </Script>
        </>
      ) : null}

      {safePixel ? (
        <Script id="styleora-meta-pixel" strategy="afterInteractive">
          {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${safePixel}');fbq('track','PageView');`}
        </Script>
      ) : null}
    </>
  );
}

