import { NextRequest, NextResponse } from 'next/server';
import { Type } from '@google/genai';
import { z } from 'zod';
import { getAuthenticatedUser, hasRole } from '@/lib/server/auth';
import { getGeminiServerClient } from '@/lib/server/gemini';

export const dynamic = 'force-dynamic';

const assistSchema = z.object({
  productName: z.string().min(2).max(160),
  category: z.string().max(80).optional().default('Fashion'),
  material: z.string().max(80).optional().default('100% Cotton'),
  priceBdt: z.number().nonnegative().optional().default(1890),
});

export async function POST(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!hasRole(user, ['super_admin', 'admin'])) {
    return NextResponse.json({ error: 'Admin authorization required.' }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const parsed = assistSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Product title is required.' },
      { status: 400 }
    );
  }

  const { ai, error: keyError } = getGeminiServerClient();
  if (!ai) {
    return NextResponse.json({ error: keyError }, { status: 503 });
  }

  const { productName, category, material, priceBdt } = parsed.data;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Generate bilingual e-commerce product merchandising copy for a Bangladesh fashion store.\nProduct Name: ${productName}\nCategory: ${category}\nMaterial: ${material}\nPrice (BDT): ${priceBdt}`,
      config: {
        systemInstruction:
          'You are a fashion e-commerce copywriter for Bangladesh. Return concise, conversion-ready English and natural Bengali product fields.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            nameBn: { type: Type.STRING },
            shortDescription: { type: Type.STRING },
            description: { type: Type.STRING },
            seoTitle: { type: Type.STRING },
          },
          required: ['nameBn', 'shortDescription', 'description', 'seoTitle'],
        },
      },
    });

    const data = JSON.parse((response.text ?? '{}').trim()) as {
      nameBn?: string;
      shortDescription?: string;
      description?: string;
      seoTitle?: string;
    };

    return NextResponse.json({
      ok: true,
      nameBn: data.nameBn || productName,
      shortDescription: data.shortDescription || '',
      description: data.description || '',
      seoTitle: data.seoTitle || `${productName} | STYLEORA Bangladesh`,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'AI assistant failed.' },
      { status: 502 }
    );
  }
}
