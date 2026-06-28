'use client';

import { useState, useEffect } from 'react';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ContactStatusBadge } from './contact-status-badge';
import type { ProxyContact, ProxyNiche, ProxyContactStatus, ProxyChannel, ProxyOperatorSize } from '@/lib/types';

const NICHES: ProxyNiche[] = ['festivals', 'camping', 'resort-clubs', 'holiday-parks', 'esports-cons', 'fan-expos'];
const STATUSES: ProxyContactStatus[] = ['researched', 'ready', 'sent', 'engaged', 'call-booked', 'decision', 'closed-won', 'closed-lost', 'archived'];
const CHANNELS: ProxyChannel[] = ['linkedin-dm', 'email', 'contact-form', 'phone', 'in-person'];
const SIZES: ProxyOperatorSize[] = ['small', 'mid', 'large', 'mega'];

interface EditContactSheetProps {
  contact: ProxyContact | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdated: (contact: ProxyContact) => void;
  onDeleted: (id: string) => void;
}

export function EditContactSheet({ contact, open, onOpenChange, onUpdated, onDeleted }: EditContactSheetProps) {
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Editable fields
  const [operator, setOperator] = useState('');
  const [niche, setNiche] = useState<ProxyNiche>('festivals');
  const [contactRole, setContactRole] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactLinkedin, setContactLinkedin] = useState('');
  const [operatorUrl, setOperatorUrl] = useState('');
  const [operatorSize, setOperatorSize] = useState<ProxyOperatorSize | ''>('');
  const [operatorGeo, setOperatorGeo] = useState('');
  const [parentCompany, setParentCompany] = useState('');
  const [channel, setChannel] = useState<ProxyChannel>('linkedin-dm');
  const [status, setStatus] = useState<ProxyContactStatus>('researched');
  const [nextAction, setNextAction] = useState('');
  const [nextActionDate, setNextActionDate] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (contact) {
      setOperator(contact.operator);
      setNiche(contact.niche);
      setContactRole(contact.contact_role ?? '');
      setContactName(contact.contact_name ?? '');
      setContactEmail(contact.contact_email ?? '');
      setContactLinkedin(contact.contact_linkedin ?? '');
      setOperatorUrl(contact.operator_url ?? '');
      setOperatorSize((contact.operator_size as ProxyOperatorSize) ?? '');
      setOperatorGeo(contact.operator_geography ?? '');
      setParentCompany(contact.parent_company ?? '');
      setChannel(contact.channel ?? 'linkedin-dm');
      setStatus(contact.status);
      setNextAction(contact.next_action ?? '');
      setNextActionDate(contact.next_action_date ?? '');
      setNotes(contact.notes ?? '');
      setError(null);
      setConfirmDelete(false);
    }
  }, [contact]);

  async function handleSave() {
    if (!contact) return;
    setSaving(true);
    setError(null);

    try {
      const res = await fetch(`/api/proxy/contacts/${contact.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          operator: operator.trim(),
          niche,
          contact_role: contactRole.trim(),
          contact_name: contactName.trim() || '',
          contact_email: contactEmail.trim() || '',
          contact_linkedin: contactLinkedin.trim() || '',
          operator_url: operatorUrl.trim() || '',
          operator_size: operatorSize || '',
          operator_geography: operatorGeo.trim() || '',
          parent_company: parentCompany.trim() || '',
          channel,
          status,
          next_action: nextAction.trim() || '',
          next_action_date: nextActionDate || '',
          notes: notes.trim() || '',
        }),
      });

      if (res.ok) {
        const updated: ProxyContact = await res.json();
        onUpdated(updated);
        onOpenChange(false);
      } else {
        const data = await res.json().catch(() => ({}));
        setError((data as { error?: string }).error || 'Failed to save');
      }
    } catch {
      setError('Network error');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!contact) return;
    if (!confirmDelete) { setConfirmDelete(true); return; }
    setDeleting(true);

    try {
      const res = await fetch(`/api/proxy/contacts/${contact.id}`, { method: 'DELETE' });
      if (res.ok) {
        onDeleted(contact.id);
        onOpenChange(false);
      } else {
        setError('Failed to delete');
      }
    } catch {
      setError('Network error');
    } finally {
      setDeleting(false);
      setConfirmDelete(false);
    }
  }

  if (!contact) return null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
        <SheetHeader className="pb-2">
          <SheetTitle>{contact.operator}</SheetTitle>
          <SheetDescription className="flex items-center gap-2">
            <ContactStatusBadge status={contact.status} />
            <span>{contact.niche}</span>
          </SheetDescription>
        </SheetHeader>

        <div className="grid gap-4 px-4 pb-4">
          {error && (
            <div className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">{error}</div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="ec-operator">Operator</Label>
              <Input id="ec-operator" value={operator} onChange={(e) => setOperator(e.target.value)} maxLength={200} />
            </div>
            <div className="grid gap-1.5">
              <Label>Niche</Label>
              <Select value={niche} onValueChange={(v) => { if (v) setNiche(v as ProxyNiche); }}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {NICHES.map((n) => <SelectItem key={n} value={n}>{n}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>Status</Label>
              <Select value={status} onValueChange={(v) => { if (v) setStatus(v as ProxyContactStatus); }}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label>Channel</Label>
              <Select value={channel} onValueChange={(v) => { if (v) setChannel(v as ProxyChannel); }}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CHANNELS.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="ec-name">Contact Name</Label>
              <Input id="ec-name" value={contactName} onChange={(e) => setContactName(e.target.value)} maxLength={200} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="ec-role">Contact Role</Label>
              <Input id="ec-role" value={contactRole} onChange={(e) => setContactRole(e.target.value)} maxLength={200} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="ec-email">Email</Label>
              <Input id="ec-email" type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} maxLength={200} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="ec-linkedin">LinkedIn</Label>
              <Input id="ec-linkedin" placeholder="https://..." value={contactLinkedin} onChange={(e) => setContactLinkedin(e.target.value)} maxLength={500} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="ec-url">Operator URL</Label>
              <Input id="ec-url" placeholder="https://..." value={operatorUrl} onChange={(e) => setOperatorUrl(e.target.value)} maxLength={500} />
            </div>
            <div className="grid gap-1.5">
              <Label>Size</Label>
              <Select value={operatorSize || ''} onValueChange={(v) => setOperatorSize(v as ProxyOperatorSize | '')}>
                <SelectTrigger><SelectValue placeholder="Select size" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Unknown</SelectItem>
                  {SIZES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="ec-geo">Geography</Label>
              <Input id="ec-geo" value={operatorGeo} onChange={(e) => setOperatorGeo(e.target.value)} maxLength={200} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="ec-parent">Parent Company</Label>
              <Input id="ec-parent" value={parentCompany} onChange={(e) => setParentCompany(e.target.value)} maxLength={200} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="ec-next-action">Next Action</Label>
              <Input id="ec-next-action" value={nextAction} onChange={(e) => setNextAction(e.target.value)} maxLength={300} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="ec-next-date">Next Action Date</Label>
              <Input id="ec-next-date" type="date" value={nextActionDate} onChange={(e) => setNextActionDate(e.target.value)} />
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="ec-notes">Notes</Label>
            <Textarea id="ec-notes" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} rows={4} />
          </div>
        </div>

        <SheetFooter className="flex-row justify-between">
          <Button
            variant="destructive"
            size="sm"
            onClick={handleDelete}
            disabled={deleting}
          >
            {deleting ? 'Deleting...' : confirmDelete ? 'Confirm delete?' : 'Delete'}
          </Button>
          <Button onClick={handleSave} disabled={saving} size="sm">
            {saving ? 'Saving...' : 'Save Changes'}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
