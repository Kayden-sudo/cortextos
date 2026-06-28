'use client';

import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogTrigger,
} from '@/components/ui/dialog';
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
import { IconPlus } from '@tabler/icons-react';
import type { ProxyContact, ProxyNiche, ProxyContactStatus, ProxyChannel } from '@/lib/types';

const NICHES: ProxyNiche[] = ['festivals', 'camping', 'resort-clubs', 'holiday-parks', 'esports-cons', 'fan-expos'];
const STATUSES: ProxyContactStatus[] = ['researched', 'ready', 'sent', 'engaged', 'call-booked', 'decision', 'closed-won', 'closed-lost', 'archived'];
const CHANNELS: ProxyChannel[] = ['linkedin-dm', 'email', 'contact-form', 'phone', 'in-person'];

interface AddContactDialogProps {
  onCreated: (contact: ProxyContact) => void;
  defaultNiche?: ProxyNiche;
}

export function AddContactDialog({ onCreated, defaultNiche }: AddContactDialogProps) {
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [operator, setOperator] = useState('');
  const [niche, setNiche] = useState<ProxyNiche>(defaultNiche ?? 'festivals');
  const [contactRole, setContactRole] = useState('');
  const [channel, setChannel] = useState<ProxyChannel>('linkedin-dm');
  const [status, setStatus] = useState<ProxyContactStatus>('researched');
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [operatorUrl, setOperatorUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [nextAction, setNextAction] = useState('');
  const [nextActionDate, setNextActionDate] = useState('');

  function reset() {
    setOperator('');
    setNiche(defaultNiche ?? 'festivals');
    setContactRole('');
    setChannel('linkedin-dm');
    setStatus('researched');
    setContactName('');
    setContactEmail('');
    setOperatorUrl('');
    setNotes('');
    setNextAction('');
    setNextActionDate('');
    setError(null);
  }

  async function handleSubmit() {
    if (!operator.trim()) { setError('Operator name is required'); return; }
    if (!contactRole.trim()) { setError('Contact role is required'); return; }

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch('/api/proxy/contacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          operator: operator.trim(),
          niche,
          contact_role: contactRole.trim(),
          channel,
          status,
          contact_name: contactName.trim() || undefined,
          contact_email: contactEmail.trim() || undefined,
          operator_url: operatorUrl.trim() || undefined,
          notes: notes.trim() || undefined,
          next_action: nextAction.trim() || undefined,
          next_action_date: nextActionDate || undefined,
        }),
      });

      if (res.ok) {
        const created: ProxyContact = await res.json();
        reset();
        setOpen(false);
        onCreated(created);
      } else {
        const data = await res.json().catch(() => ({}));
        setError((data as { error?: string }).error || 'Failed to create contact');
      }
    } catch {
      setError('Network error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
      <DialogTrigger render={<Button size="sm" />}>
        <IconPlus className="size-4" />
        Add Contact
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add Contact</DialogTitle>
          <DialogDescription>Add a new outreach contact to the CRM.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-2">
          {error && (
            <div className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">{error}</div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="pc-operator">Operator *</Label>
              <Input id="pc-operator" placeholder="e.g. Download Festival" value={operator} onChange={(e) => setOperator(e.target.value)} maxLength={200} />
            </div>
            <div className="grid gap-1.5">
              <Label>Niche *</Label>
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
              <Label htmlFor="pc-role">Contact Role *</Label>
              <Input id="pc-role" placeholder="e.g. Head of Partnerships" value={contactRole} onChange={(e) => setContactRole(e.target.value)} maxLength={200} />
            </div>
            <div className="grid gap-1.5">
              <Label>Channel *</Label>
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
              <Label htmlFor="pc-name">Contact Name</Label>
              <Input id="pc-name" placeholder="Optional" value={contactName} onChange={(e) => setContactName(e.target.value)} maxLength={200} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="pc-email">Contact Email</Label>
              <Input id="pc-email" type="email" placeholder="Optional" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} maxLength={200} />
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
              <Label htmlFor="pc-url">Operator URL</Label>
              <Input id="pc-url" placeholder="https://..." value={operatorUrl} onChange={(e) => setOperatorUrl(e.target.value)} maxLength={500} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="pc-next-action">Next Action</Label>
              <Input id="pc-next-action" placeholder="e.g. Send intro email" value={nextAction} onChange={(e) => setNextAction(e.target.value)} maxLength={300} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="pc-next-date">Next Action Date</Label>
              <Input id="pc-next-date" type="date" value={nextActionDate} onChange={(e) => setNextActionDate(e.target.value)} />
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="pc-notes">Notes</Label>
            <Textarea id="pc-notes" placeholder="Optional notes..." value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} />
          </div>
        </div>

        <DialogFooter>
          <Button onClick={handleSubmit} disabled={!operator.trim() || !contactRole.trim() || submitting}>
            {submitting ? 'Saving...' : 'Add Contact'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
