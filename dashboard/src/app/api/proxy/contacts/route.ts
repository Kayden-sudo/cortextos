import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import type { ProxyContact, ProxyNiche, ProxyContactStatus, ProxyChannel, ProxyOperatorSize } from '@/lib/types';

export const dynamic = 'force-dynamic';

const VALID_NICHES: ProxyNiche[] = [
  'festivals', 'camping', 'resort-clubs', 'holiday-parks', 'esports-cons', 'fan-expos',
];
const VALID_STATUSES: ProxyContactStatus[] = [
  'researched', 'ready', 'sent', 'engaged', 'call-booked', 'decision', 'closed-won', 'closed-lost', 'archived',
];
const VALID_CHANNELS: ProxyChannel[] = [
  'linkedin-dm', 'email', 'contact-form', 'phone', 'in-person',
];
const VALID_SIZES: ProxyOperatorSize[] = ['small', 'mid', 'large', 'mega'];

// ---------------------------------------------------------------------------
// GET /api/proxy/contacts - List contacts with optional filters
// ---------------------------------------------------------------------------

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const niche = searchParams.get('niche') || undefined;
  const status = searchParams.get('status') || undefined;
  const parent = searchParams.get('parent_company') || undefined;

  try {
    let query = 'SELECT * FROM proxy_contacts WHERE 1=1';
    const args: string[] = [];

    if (niche) {
      query += ' AND niche = ?';
      args.push(niche);
    }
    if (status) {
      query += ' AND status = ?';
      args.push(status);
    }
    if (parent) {
      query += ' AND parent_company = ?';
      args.push(parent);
    }

    query += ' ORDER BY created_at DESC';

    const rows = db.prepare(query).all(...args) as ProxyContact[];
    return Response.json(rows);
  } catch (err) {
    console.error('[api/proxy/contacts] GET error:', err);
    return Response.json({ error: 'Failed to fetch contacts' }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// POST /api/proxy/contacts - Create a new contact
// ---------------------------------------------------------------------------

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { operator, niche, contact_role, channel, status } = body as Record<string, unknown>;

  if (!operator || typeof operator !== 'string' || operator.trim().length === 0) {
    return Response.json({ error: 'operator is required' }, { status: 400 });
  }
  if (!niche || !VALID_NICHES.includes(niche as ProxyNiche)) {
    return Response.json({ error: `niche must be one of: ${VALID_NICHES.join(', ')}` }, { status: 400 });
  }
  if (!contact_role || typeof contact_role !== 'string' || contact_role.trim().length === 0) {
    return Response.json({ error: 'contact_role is required' }, { status: 400 });
  }
  if (!channel || !VALID_CHANNELS.includes(channel as ProxyChannel)) {
    return Response.json({ error: `channel must be one of: ${VALID_CHANNELS.join(', ')}` }, { status: 400 });
  }

  const resolvedStatus = (status && VALID_STATUSES.includes(status as ProxyContactStatus))
    ? (status as ProxyContactStatus)
    : 'researched';

  const optStr = (key: string) => {
    const v = body[key];
    return (v && typeof v === 'string') ? v.trim() : null;
  };
  const optEnum = <T extends string>(key: string, valid: T[]): T | null => {
    const v = body[key];
    return (v && valid.includes(v as T)) ? (v as T) : null;
  };

  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  try {
    db.prepare(`
      INSERT INTO proxy_contacts (
        id, niche, operator, operator_url, operator_size, operator_geography,
        parent_company, contact_name, contact_role, contact_linkedin, contact_email,
        channel, status, sent_date, last_contact_date, next_action, next_action_date,
        notes, message_template_id, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, niche as string, (operator as string).trim(),
      optStr('operator_url'), optEnum('operator_size', VALID_SIZES), optStr('operator_geography'),
      optStr('parent_company'), optStr('contact_name'), (contact_role as string).trim(),
      optStr('contact_linkedin'), optStr('contact_email'),
      channel as string, resolvedStatus,
      optStr('sent_date'), optStr('last_contact_date'),
      optStr('next_action'), optStr('next_action_date'),
      optStr('notes'), optStr('message_template_id'),
      now, now,
    );

    const created = db.prepare('SELECT * FROM proxy_contacts WHERE id = ?').get(id) as ProxyContact;
    return Response.json(created, { status: 201 });
  } catch (err) {
    console.error('[api/proxy/contacts] POST error:', err);
    return Response.json({ error: 'Failed to create contact' }, { status: 500 });
  }
}
