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

function isValidId(id: string): boolean {
  return /^[a-zA-Z0-9_-]+$/.test(id);
}

// ---------------------------------------------------------------------------
// GET /api/proxy/contacts/[id]
// ---------------------------------------------------------------------------

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!isValidId(id)) return Response.json({ error: 'Invalid ID' }, { status: 400 });

  try {
    const row = db.prepare('SELECT * FROM proxy_contacts WHERE id = ?').get(id) as ProxyContact | undefined;
    if (!row) return Response.json({ error: 'Not found' }, { status: 404 });
    return Response.json(row);
  } catch (err) {
    console.error('[api/proxy/contacts/[id]] GET error:', err);
    return Response.json({ error: 'Failed to fetch contact' }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// PATCH /api/proxy/contacts/[id]
// ---------------------------------------------------------------------------

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!isValidId(id)) return Response.json({ error: 'Invalid ID' }, { status: 400 });

  const existing = db.prepare('SELECT * FROM proxy_contacts WHERE id = ?').get(id) as ProxyContact | undefined;
  if (!existing) return Response.json({ error: 'Not found' }, { status: 404 });

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  // Validate any provided enum fields
  if (body.niche !== undefined && !VALID_NICHES.includes(body.niche as ProxyNiche)) {
    return Response.json({ error: 'Invalid niche' }, { status: 400 });
  }
  if (body.status !== undefined && !VALID_STATUSES.includes(body.status as ProxyContactStatus)) {
    return Response.json({ error: 'Invalid status' }, { status: 400 });
  }
  if (body.channel !== undefined && !VALID_CHANNELS.includes(body.channel as ProxyChannel)) {
    return Response.json({ error: 'Invalid channel' }, { status: 400 });
  }
  if (body.operator_size !== undefined && !VALID_SIZES.includes(body.operator_size as ProxyOperatorSize)) {
    return Response.json({ error: 'Invalid operator_size' }, { status: 400 });
  }

  const patchable = [
    'niche', 'operator', 'operator_url', 'operator_size', 'operator_geography',
    'parent_company', 'contact_name', 'contact_role', 'contact_linkedin', 'contact_email',
    'channel', 'status', 'sent_date', 'last_contact_date', 'next_action', 'next_action_date',
    'notes', 'message_template_id',
  ] as const;

  const setClauses: string[] = [];
  const args: unknown[] = [];

  for (const field of patchable) {
    if (body[field] !== undefined) {
      setClauses.push(`${field} = ?`);
      args.push(body[field] === '' ? null : body[field]);
    }
  }

  if (setClauses.length === 0) {
    return Response.json({ error: 'No fields to update' }, { status: 400 });
  }

  setClauses.push('updated_at = ?');
  args.push(new Date().toISOString());
  args.push(id);

  try {
    db.prepare(`UPDATE proxy_contacts SET ${setClauses.join(', ')} WHERE id = ?`).run(...args);
    const updated = db.prepare('SELECT * FROM proxy_contacts WHERE id = ?').get(id) as ProxyContact;
    return Response.json(updated);
  } catch (err) {
    console.error('[api/proxy/contacts/[id]] PATCH error:', err);
    return Response.json({ error: 'Failed to update contact' }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// DELETE /api/proxy/contacts/[id]
// ---------------------------------------------------------------------------

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!isValidId(id)) return Response.json({ error: 'Invalid ID' }, { status: 400 });

  const existing = db.prepare('SELECT id FROM proxy_contacts WHERE id = ?').get(id);
  if (!existing) return Response.json({ error: 'Not found' }, { status: 404 });

  try {
    db.prepare('DELETE FROM proxy_contacts WHERE id = ?').run(id);
    return Response.json({ success: true });
  } catch (err) {
    console.error('[api/proxy/contacts/[id]] DELETE error:', err);
    return Response.json({ error: 'Failed to delete contact' }, { status: 500 });
  }
}
