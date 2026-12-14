import { randomBytes } from 'node:crypto';
import { isIP } from 'node:net';
import { NextResponse, type NextRequest } from 'next/server';
import { findSkin } from '@/lib/content';
import { saveSkinLike, skinLikesConfigured, voterCookie, voterKey, voterMaxAge } from '@/lib/skin-likes';

function json(body: object, status = 200, headers?: Record<string, string>) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
}

function sameOrigin(request: NextRequest) {
  return request.headers.get('origin') === request.nextUrl.origin;
}

export function POST(request: NextRequest) {
  if (!sameOrigin(request)) return json({ error: 'Invalid origin' }, 403);
  if (!skinLikesConfigured()) return json({ error: 'Voting is unavailable' }, 503);

  const response = json({ ready: true });
  if (!voterKey(request.cookies.get(voterCookie)?.value)) {
    response.cookies.set(voterCookie, randomBytes(32).toString('hex'), {
      httpOnly: true,
      secure: request.nextUrl.protocol === 'https:',
      sameSite: 'lax',
      path: '/',
      maxAge: voterMaxAge,
    });
  }
  return response;
}

export async function PUT(request: NextRequest) {
  if (!sameOrigin(request)) return json({ error: 'Invalid origin' }, 403);
  if (!skinLikesConfigured()) return json({ error: 'Voting is unavailable' }, 503);
  const voter = voterKey(request.cookies.get(voterCookie)?.value);
  if (!voter) return json({ error: 'Voting requires the site cookie' }, 428);

  const body = await request.json().catch(() => null);
  if (typeof body?.slug !== 'string' || typeof body?.liked !== 'boolean') {
    return json({ error: 'Provide a skin slug and a vote state' }, 400);
  }
  if (!findSkin(body.slug)) return json({ error: 'Skin not found' }, 404);

  const ip = process.env.VERCEL ? request.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim() : null;
  try {
    const result = await saveSkinLike(body.slug, voter, body.liked, ip && isIP(ip) ? ip : null);
    if (result.limited) return json({ error: 'Too many votes. Try again in a minute.' }, 429, { 'Retry-After': '60' });
    return json({ count: result.count, liked: result.liked });
  } catch {
    console.error('Unable to write skin vote.');
    return json({ error: 'Voting is temporarily unavailable' }, 503);
  }
}
