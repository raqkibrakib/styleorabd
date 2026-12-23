import { ImageResponse } from 'next/og';

export const runtime = 'nodejs';
export const alt = 'STYLEORA — Contemporary Fashion Store in Bangladesh';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '64px 72px',
          background:
            'linear-gradient(135deg, #0B1D2E 0%, #8E0840 42%, #D70F64 78%, #E21B70 100%)',
          color: '#FFFFFF',
          fontFamily: 'sans-serif',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '18px' }}>
            <div
              style={{
                width: '64px',
                height: '64px',
                borderRadius: '18px',
                background: '#FFFFFF',
                color: '#D70F64',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '36px',
                fontWeight: 900,
              }}
            >
              S
            </div>
            <div
              style={{
                fontSize: '42px',
                fontWeight: 800,
                letterSpacing: '0.2em',
                color: '#FFFFFF',
              }}
            >
              STYLEORA
            </div>
          </div>

          <div
            style={{
              background: '#F9C823',
              color: '#111827',
              padding: '10px 24px',
              borderRadius: '999px',
              fontSize: '20px',
              fontWeight: 800,
              letterSpacing: '0.06em',
            }}
          >
            BANGLADESH · 64 DISTRICTS
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', maxWidth: '940px' }}>
          <div
            style={{
              fontSize: '74px',
              fontWeight: 900,
              lineHeight: 1.05,
              color: '#F9C823',
            }}
          >
            Contemporary Fashion Delivered Nationwide
          </div>
          <div
            style={{
              fontSize: '28px',
              fontWeight: 500,
              color: 'rgba(255, 255, 255, 0.92)',
              lineHeight: 1.35,
            }}
          >
            Hand-embroidered Panjabis, Menswear, Womenswear, Denim &amp; Kids Outfits — 24-48H
            Express Delivery inside Dhaka.
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTop: '2px solid rgba(255, 255, 255, 0.22)',
            paddingTop: '24px',
            fontSize: '22px',
            fontWeight: 600,
            color: 'rgba(255, 255, 255, 0.95)',
          }}
        >
          <div style={{ display: 'flex', gap: '20px' }}>
            <span>Cash on Delivery</span>
            <span>·</span>
            <span>bKash</span>
            <span>·</span>
            <span>Nagad</span>
            <span>·</span>
            <span>SSLCommerz</span>
          </div>
          <div style={{ color: '#F9C823', fontWeight: 800 }}>styleorabd.vercel.app</div>
        </div>
      </div>
    ),
    { ...size }
  );
}
