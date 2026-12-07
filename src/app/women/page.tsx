import CollectionSlugPage, { generateMetadata as genMeta } from '@/app/collections/[slug]/page';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  return genMeta({ params: Promise.resolve({ slug: 'women' }) });
}

export default function WomenCollectionPage() {
  return <CollectionSlugPage params={Promise.resolve({ slug: 'women' })} />;
}
