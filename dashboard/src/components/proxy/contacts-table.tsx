'use client';

import { useState, useCallback, useEffect } from 'react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ContactStatusBadge } from './contact-status-badge';
import { AddContactDialog } from './add-contact-dialog';
import { EditContactSheet } from './edit-contact-sheet';
import { IconUser, IconExternalLink } from '@tabler/icons-react';
import type { ProxyContact, ProxyNiche, ProxyContactStatus } from '@/lib/types';

const NICHES: ProxyNiche[] = ['festivals', 'camping', 'resort-clubs', 'holiday-parks', 'esports-cons', 'fan-expos'];
const STATUSES: ProxyContactStatus[] = ['researched', 'ready', 'sent', 'engaged', 'call-booked', 'decision', 'closed-won', 'closed-lost', 'archived'];

export function ContactsTable() {
  const [contacts, setContacts] = useState<ProxyContact[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterNiche, setFilterNiche] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [selected, setSelected] = useState<ProxyContact | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const fetchContacts = useCallback(async () => {
    const params = new URLSearchParams();
    if (filterNiche !== 'all') params.set('niche', filterNiche);
    if (filterStatus !== 'all') params.set('status', filterStatus);

    try {
      const res = await fetch(`/api/proxy/contacts?${params.toString()}`);
      if (res.ok) {
        const data: ProxyContact[] = await res.json();
        setContacts(data);
      }
    } catch {
      // silently fail
    } finally {
      setLoading(false);
    }
  }, [filterNiche, filterStatus]);

  useEffect(() => {
    setLoading(true);
    fetchContacts();
  }, [fetchContacts]);

  function handleCreated(contact: ProxyContact) {
    setContacts((prev) => [contact, ...prev]);
  }

  function handleUpdated(contact: ProxyContact) {
    setContacts((prev) => prev.map((c) => c.id === contact.id ? contact : c));
  }

  function handleDeleted(id: string) {
    setContacts((prev) => prev.filter((c) => c.id !== id));
  }

  function handleRowClick(contact: ProxyContact) {
    setSelected(contact);
    setSheetOpen(true);
  }

  const filtered = contacts;

  if (loading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-12 rounded-lg bg-muted/30 animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Select value={filterNiche} onValueChange={(v) => setFilterNiche(v ?? 'all')}>
            <SelectTrigger className="w-40 h-8 text-xs">
              <SelectValue placeholder="All niches" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All niches</SelectItem>
              {NICHES.map((n) => <SelectItem key={n} value={n}>{n}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={filterStatus} onValueChange={(v) => setFilterStatus(v ?? 'all')}>
            <SelectTrigger className="w-40 h-8 text-xs">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
            </SelectContent>
          </Select>
          <span className="text-xs text-muted-foreground">{filtered.length} contacts</span>
        </div>
        <AddContactDialog onCreated={handleCreated} />
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <IconUser size={40} className="text-muted-foreground/30 mb-3" />
          <h3 className="text-sm font-medium mb-1">No contacts yet</h3>
          <p className="text-xs text-muted-foreground mb-4">Add your first outreach contact to get started.</p>
          <AddContactDialog onCreated={handleCreated} />
        </div>
      ) : (
        <div className="rounded-lg border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/30">
                  <th className="px-3 py-2.5 text-left text-xs font-medium text-muted-foreground">Operator</th>
                  <th className="px-3 py-2.5 text-left text-xs font-medium text-muted-foreground">Niche</th>
                  <th className="px-3 py-2.5 text-left text-xs font-medium text-muted-foreground">Contact</th>
                  <th className="px-3 py-2.5 text-left text-xs font-medium text-muted-foreground">Status</th>
                  <th className="px-3 py-2.5 text-left text-xs font-medium text-muted-foreground">Channel</th>
                  <th className="px-3 py-2.5 text-left text-xs font-medium text-muted-foreground">Next Action</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filtered.map((contact) => (
                  <tr
                    key={contact.id}
                    className="hover:bg-muted/20 cursor-pointer transition-colors"
                    onClick={() => handleRowClick(contact)}
                  >
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-1.5">
                        <span className="font-medium truncate max-w-[150px]">{contact.operator}</span>
                        {contact.operator_url && (
                          <a
                            href={contact.operator_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="text-muted-foreground hover:text-foreground shrink-0"
                          >
                            <IconExternalLink size={12} />
                          </a>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="text-xs text-muted-foreground">{contact.niche}</span>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="text-xs">
                        {contact.contact_name && <div className="font-medium">{contact.contact_name}</div>}
                        {contact.contact_role && <div className="text-muted-foreground">{contact.contact_role}</div>}
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <ContactStatusBadge status={contact.status} />
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="text-xs text-muted-foreground">{contact.channel ?? '—'}</span>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="text-xs">
                        {contact.next_action && <div className="truncate max-w-[160px]">{contact.next_action}</div>}
                        {contact.next_action_date && (
                          <div className="text-muted-foreground">{contact.next_action_date}</div>
                        )}
                        {!contact.next_action && !contact.next_action_date && <span className="text-muted-foreground">—</span>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <EditContactSheet
        contact={selected}
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        onUpdated={handleUpdated}
        onDeleted={handleDeleted}
      />
    </div>
  );
}
