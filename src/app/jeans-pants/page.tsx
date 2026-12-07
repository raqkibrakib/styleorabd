import CollectionSlugPage, { generateMetadata as genMeta } from '@/app/collections/[slug]/page';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  return genMeta({ params: Promise.resolve({ slug: 'jeans-pants' }) });
}

export default function JeansPantsCollectionPage() {
  return <CollectionSlugPage params={Promise.resolve({ slug: 'jeans-pants' })} />;
}
