import { createHash, createHmac } from 'node:crypto';
import { neon } from '@neondatabase/serverless';

export const voterCookie = 'jv_skin_voter';
export const voterMaxAge = 60 * 60 * 24 * 365;

function databaseUrl() {
  return process.env.DATABASE_URL || process.env.POSTGRES_URL;
}

export function skinLikesConfigured() {
  return Boolean(databaseUrl());
}

export function voterKey(token?: string) {
  return token && /^[a-f0-9]{64}$/.test(token)
    ? createHash('sha256').update(token).digest('hex')
    : null;
}

export async function skinLikeSnapshot(voter: string | null, slug: string | null = null) {
  const url = databaseUrl();
  if (!url) return null;

  try {
    const sql = neon(url, { fetchOptions: { signal: AbortSignal.timeout(2500) } });
    const rows = await sql`
      SELECT skin_slug, count(*)::int AS count,
        coalesce(bool_or(voter_key = ${voter}), false) AS liked
      FROM skin_likes
      WHERE ${slug}::text IS NULL OR skin_slug = ${slug}
      GROUP BY skin_slug
    `;
    return new Map(rows.map(row => [String(row.skin_slug), {
      count: Number(row.count),
      liked: Boolean(row.liked),
    }]));
  } catch {
    console.error('Unable to read skin votes.');
    return null;
  }
}

export async function saveSkinLike(slug: string, voter: string, liked: boolean, address: string | null) {
  const url = databaseUrl();
  if (!url) throw new Error('Skin voting database is not configured');

  const sql = neon(url, { fetchOptions: { signal: AbortSignal.timeout(7000) } });
  const key = createHmac('sha256', url).update(address ? `ip:${address}` : `voter:${voter}`).digest('hex');
  const mutation = liked
    ? sql`WITH allowed AS (
        SELECT requests FROM skin_vote_limits WHERE client_key = ${key} AND requests <= 40
      )
      INSERT INTO skin_likes (skin_slug, voter_key) SELECT ${slug}, ${voter} FROM allowed
      ON CONFLICT (skin_slug, voter_key) DO NOTHING`
    : sql`DELETE FROM skin_likes WHERE skin_slug = ${slug} AND voter_key = ${voter}
      AND EXISTS (SELECT 1 FROM skin_vote_limits WHERE client_key = ${key} AND requests <= 40)`;

  const [, , , rows] = await sql.transaction([
    sql`DELETE FROM skin_vote_limits WHERE window_start < now() - interval '1 day'`,
    sql`INSERT INTO skin_vote_limits (client_key, window_start, requests)
        VALUES (${key}, date_trunc('minute', now()), 1)
        ON CONFLICT (client_key) DO UPDATE SET
          requests = CASE WHEN skin_vote_limits.window_start = EXCLUDED.window_start
            THEN least(skin_vote_limits.requests + 1, 41) ELSE 1 END,
          window_start = EXCLUDED.window_start`,
    mutation,
    sql`SELECT count(*)::int AS count, coalesce(bool_or(voter_key = ${voter}), false) AS liked,
        (SELECT requests > 40 FROM skin_vote_limits WHERE client_key = ${key}) AS limited
        FROM skin_likes WHERE skin_slug = ${slug}`,
  ]);

  return { count: Number(rows[0].count), liked: Boolean(rows[0].liked), limited: Boolean(rows[0].limited) };
}
