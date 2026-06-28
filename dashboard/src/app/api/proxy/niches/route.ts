import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import type { ProxyNicheConfig, ProxyNiche } from '@/lib/types';

export const dynamic = 'force-dynamic';

const VALID_NICHES: ProxyNiche[] = [
  'festivals', 'camping', 'resort-clubs', 'holiday-parks', 'esports-cons', 'fan-expos',
];

// ---------------------------------------------------------------------------
// GET /api/proxy/niches - List niche configs
// ---------------------------------------------------------------------------

export async function GET() {
  try {
    const rows = db.prepare('SELECT * FROM proxy_niche_configs ORDER BY niche').all() as ProxyNicheConfig[];
    return Response.json(rows);
  } catch (err) {
    console.error('[api/proxy/niches] GET error:', err);
    return Response.json({ error: 'Failed to fetch niche configs' }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// POST /api/proxy/niches - Upsert a niche config
// ---------------------------------------------------------------------------

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { niche } = body as Record<string, unknown>;

  if (!niche || !VALID_NICHES.includes(niche as ProxyNiche)) {
    return Response.json({ error: `niche must be one of: ${VALID_NICHES.join(', ')}` }, { status: 400 });
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  const optStr = (key: string) => {
    const v = body[key];
    return (v && typeof v === 'string') ? v.trim() : null;
  };

  try {
    db.prepare(`
      INSERT INTO proxy_niche_configs (id, niche, value_prop, offer, pain_points, tone, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(niche) DO UPDATE SET
        value_prop = excluded.value_prop,
        offer = excluded.offer,
        pain_points = excluded.pain_points,
        tone = excluded.tone,
        updated_at = excluded.updated_at
    `).run(
      id, niche as string,
      optStr('value_prop'), optStr('offer'), optStr('pain_points'), optStr('tone'),
      now,
    );

    const result = db.prepare('SELECT * FROM proxy_niche_configs WHERE niche = ?').get(niche as string) as ProxyNicheConfig;
    return Response.json(result, { status: 200 });
  } catch (err) {
    console.error('[api/proxy/niches] POST error:', err);
    return Response.json({ error: 'Failed to upsert niche config' }, { status: 500 });
  }
}
