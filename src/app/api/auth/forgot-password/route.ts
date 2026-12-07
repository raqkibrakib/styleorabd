import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createServerSupabaseClient, isSupabaseServerConfigured } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

const forgotSchema = z.object({
  email: z.string().email(),
});

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = forgotSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
  }

  const origin = req.nextUrl.origin;

  if (isSupabaseServerConfigured()) {
    try {
      const supabase = await createServerSupabaseClient();
      if (supabase) {
        const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email.trim().toLowerCase(), {
          redirectTo: `${origin}/auth/callback?next=/account`,
        });
        if (error) {
          return NextResponse.json({ error: error.message }, { status: 400 });
        }
        return NextResponse.json({
          sent: true,
          message: 'Password reset instructions have been emailed via Supabase Auth.',
        });
      }
    } catch {
      // fall through
    }
  }

  return NextResponse.json({
    sent: true,
    message:
      'If an account exists for this email, password recovery instructions will be delivered once SMTP / Supabase Auth is configured.',
  });
}
