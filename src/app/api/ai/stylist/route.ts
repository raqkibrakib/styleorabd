import { NextRequest, NextResponse } from 'next/server';
import { Type } from '@google/genai';
import { z } from 'zod';
import { getStoreDb } from '@/lib/server/store';
import { getGeminiServerClient } from '@/lib/server/gemini';

export const dynamic = 'force-dynamic';

const stylistSchema = z.object({
  message: z.string().min(2).max(600),
  lang: z.enum(['bn', 'en']).optional().default('bn'),
  district: z.string().max(80).optional().default('Dhaka'),
  area: z.string().max(100).optional().default('Banani'),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        text: z.string().max(600),
      })
    )
    .max(6)
    .optional()
    .default([]),
});

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = stylistSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Please enter your styling question.' },
      { status: 400 }
    );
  }

  const { ai, error: keyError } = getGeminiServerClient();
  if (!ai) {
    return NextResponse.json({ error: keyError }, { status: 503 });
  }

  const db = getStoreDb();
  const published = db.products.filter((p) => p.isPublished);
  const catalogContext = published.map((p) => ({
    id: p.id,
    name: p.name,
    nameBn: p.nameBn,
    category: p.categorySlug,
    audience: p.audience,
    priceBdt: p.discountedPrice ?? p.originalPrice,
    material: p.material,
    sizes: Array.from(
      new Set(p.variants.filter((v) => v.isActive && v.stockQuantity > 0).map((v) => v.size))
    ),
    colors: Array.from(new Set(p.variants.map((v) => v.color))),
    shortDescription: p.shortDescription,
  }));

  const { message, lang, district, area, history } = parsed.data;
  const historyText = history
    .map((h) => `${h.role === 'user' ? 'Customer' : 'Stylist'}: ${h.text}`)
    .join('\n');

  const systemInstruction =
    lang === 'bn'
      ? `আপনি STYLEORA বাংলাদেশের AI ফ্যাশন স্টাইলিস্ট। ক্রেতার লোকেশন (${area}, ${district}), বাজেট ও উপলক্ষ বিবেচনা করে শুধুমাত্র প্রদত্ত ক্যাটালগ থেকে সেরা ১-৪টি পোশাক সাজেস্ট করুন। সাবলীল ও আন্তরিক বাংলায় সংক্ষেপে উত্তর দিন।`
      : `You are STYLEORA Bangladesh's personal AI fashion stylist. Recommend 1 to 4 matching products strictly from the provided STYLEORA catalog considering the customer's location (${area}, ${district}), budget, fabric comfort, and occasion. Keep advice concise and practical.`;

  const prompt = [
    `Catalog JSON:\n${JSON.stringify(catalogContext)}`,
    historyText ? `Recent Conversation:\n${historyText}` : '',
    `Customer Request: ${message}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reply: {
              type: Type.STRING,
              description: 'Helpful fashion styling advice and answer in the requested language.',
            },
            recommendedProductIds: {
              type: Type.ARRAY,
              items: { type: Type.INTEGER },
              description: 'Up to 4 matching product IDs strictly from the provided catalog.',
            },
            stylingTip: {
              type: Type.STRING,
              description: 'Short outfit pairing or size/fabric tip.',
            },
          },
          required: ['reply', 'recommendedProductIds', 'stylingTip'],
        },
      },
    });

    const rawText = (response.text ?? '{}').trim();
    const parsedJson = JSON.parse(rawText) as {
      reply?: string;
      recommendedProductIds?: number[];
      stylingTip?: string;
    };

    const recIds = Array.isArray(parsedJson.recommendedProductIds)
      ? parsedJson.recommendedProductIds.slice(0, 4)
      : [];
    const recommendedProducts = recIds
      .map((id) => published.find((p) => p.id === id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));

    return NextResponse.json({
      ok: true,
      reply: parsedJson.reply || '',
      stylingTip: parsedJson.stylingTip || '',
      recommendedProducts,
      model: 'gemini-4-hydrogen',
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'AI stylist request failed.';
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
