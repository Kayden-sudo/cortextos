import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import type { ProxyMessageTemplate, ProxyNiche } from '@/lib/types';

export const dynamic = 'force-dynamic';

const VALID_NICHES: ProxyNiche[] = [
  'festivals', 'camping', 'resort-clubs', 'holiday-parks', 'esports-cons', 'fan-expos',
];

// ---------------------------------------------------------------------------
// GET /api/proxy/templates
// ---------------------------------------------------------------------------

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const niche = searchParams.get('niche') || undefined;

  try {
    let query = 'SELECT * FROM proxy_message_templates WHERE 1=1';
    const args: string[] = [];

    if (niche) {
      query += ' AND niche = ?';
      args.push(niche);
    }
    query += ' ORDER BY created_at DESC';

    const rows = db.prepare(query).all(...args) as ProxyMessageTemplate[];
    return Response.json(rows);
  } catch (err) {
    console.error('[api/proxy/templates] GET error:', err);
    return Response.json({ error: 'Failed to fetch templates' }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// POST /api/proxy/templates
// ---------------------------------------------------------------------------

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { niche, name, body: templateBody } = body as Record<string, unknown>;

  if (!niche || !VALID_NICHES.includes(niche as ProxyNiche)) {
    return Response.json({ error: `niche must be one of: ${VALID_NICHES.join(', ')}` }, { status: 400 });
  }
  if (!name || typeof name !== 'string' || name.trim().length === 0) {
    return Response.json({ error: 'name is required' }, { status: 400 });
  }
  if (!templateBody || typeof templateBody !== 'string' || templateBody.trim().length === 0) {
    return Response.json({ error: 'body is required' }, { status: 400 });
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const subject = body.subject && typeof body.subject === 'string' ? body.subject.trim() : null;

  try {
    db.prepare(`
      INSERT INTO proxy_message_templates (id, niche, name, subject, body, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(id, niche as string, (name as string).trim(), subject, (templateBody as string).trim(), now, now);

    const created = db.prepare('SELECT * FROM proxy_message_templates WHERE id = ?').get(id) as ProxyMessageTemplate;
    return Response.json(created, { status: 201 });
  } catch (err) {
    console.error('[api/proxy/templates] POST error:', err);
    return Response.json({ error: 'Failed to create template' }, { status: 500 });
  }
}
