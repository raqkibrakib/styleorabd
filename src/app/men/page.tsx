import CollectionSlugPage, { generateMetadata as genMeta } from '@/app/collections/[slug]/page';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  return genMeta({ params: Promise.resolve({ slug: 'men' }) });
}

export default function MenCollectionPage() {
  return <CollectionSlugPage params={Promise.resolve({ slug: 'men' })} />;
}
