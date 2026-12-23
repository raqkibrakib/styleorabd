import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'STYLEORA — Contemporary Fashion Store in Bangladesh',
    short_name: 'STYLEORA',
    description:
      'Shop seasonal menswear, womenswear, kids outfits, denim, and hand-embroidered Panjabis across Bangladesh with bKash, Nagad, Cards & Cash on Delivery.',
    start_url: '/',
    display: 'standalone',
    background_color: '#FFFFFF',
    theme_color: '#D70F64',
    lang: 'bn-BD',
    categories: ['shopping', 'fashion', 'lifestyle'],
    icons: [
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
    ],
  };
}
