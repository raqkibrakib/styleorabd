import { permanentRedirect } from 'next/navigation';

export default function LegacyProductsIndexRedirect() {
  permanentRedirect('/shop');
}
