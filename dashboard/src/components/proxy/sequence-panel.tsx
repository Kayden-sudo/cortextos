'use client';

import { useEffect, useState } from 'react';
import type { ProxyNiche, ProxyContact, ProxyContactStatus } from '@/lib/types';

const NICHE_ORDER: ProxyNiche[] = [
  'festivals',
  'camping',
  'resort-clubs',
  'holiday-parks',
  'esports-cons',
  'fan-expos',
];

const NICHE_META: Record<ProxyNiche, { label: string; phase: string; hotSignal?: string }> = {
  'festivals':     { label: 'Festivals',      phase: 'Phase 2 — Outreach ready',   hotSignal: 'WorldPride 2026 window' },
  'camping':       { label: 'Camping',        phase: 'Phase 2 — Research',          hotSignal: 'Sandaya growth phase' },
  'resort-clubs':  { label: 'Resort Clubs',   phase: 'Phase 2 — Outreach ready',   hotSignal: 'Belambra acquisition hot window' },
  'holiday-parks': { label: 'Holiday Parks',  phase: 'Phase 2 — Research' },
  'esports-cons':  { label: 'Esports & Cons', phase: 'Phase 1 — Validation' },
  'fan-expos':     { label: 'Fan Expos',      phase: 'Phase 1 — Validation' },
};

const ACTIVE_STATUSES: ProxyContactStatus[] = ['ready', 'sent', 'engaged', 'call-booked', 'decision', 'closed-won'];

interface NicheCounts {
  total: number;
  researched: number;
  active: number;
  won: number;
}

export function SequencePanel() {
  const [contacts, setContacts] = useState<ProxyContact[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/proxy/contacts')
      .then((r) => r.ok ? r.json() : [])
      .then((data: ProxyContact[]) => setContacts(data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  function getCounts(niche: ProxyNiche): NicheCounts {
    const niched = contacts.filter((c) => c.niche === niche);
    return {
      total: niched.length,
      researched: niched.filter((c) => c.status === 'researched').length,
      active: niched.filter((c) => ACTIVE_STATUSES.includes(c.status)).length,
      won: niched.filter((c) => c.status === 'closed-won').length,
    };
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        Six-niche outreach sequence. Ordered by priority. Click a niche to filter contacts.
      </p>

      {NICHE_ORDER.map((niche, idx) => {
        const meta = NICHE_META[niche];
        const counts = getCounts(niche);

        return (
          <div key={niche} className="rounded-xl border bg-card p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-bold">
                  {idx + 1}
                </div>
                <div className="min-w-0">
                  <h3 className="font-medium text-sm">{meta.label}</h3>
                  <p className="text-xs text-muted-foreground">{meta.phase}</p>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                {meta.hotSignal && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300 px-2 py-0.5 text-[10px] font-medium">
                    🔥 {meta.hotSignal}
                  </span>
                )}
                {loading ? (
                  <div className="h-4 w-24 rounded bg-muted/30 animate-pulse" />
                ) : (
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span>{counts.total} total</span>
                    <span className="text-muted-foreground/40">·</span>
                    <span className="text-blue-600 dark:text-blue-400">{counts.active} active</span>
                    {counts.won > 0 && (
                      <>
                        <span className="text-muted-foreground/40">·</span>
                        <span className="text-emerald-600 dark:text-emerald-400">{counts.won} won</span>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Progress bar: researched → active → won */}
            {!loading && counts.total > 0 && (
              <div className="mt-3">
                <div className="flex h-1.5 rounded-full overflow-hidden bg-muted/40">
                  {counts.won > 0 && (
                    <div
                      className="h-full bg-emerald-500"
                      style={{ width: `${(counts.won / counts.total) * 100}%` }}
                    />
                  )}
                  {counts.active > 0 && (
                    <div
                      className="h-full bg-blue-500"
                      style={{ width: `${(counts.active / counts.total) * 100}%` }}
                    />
                  )}
                  {counts.researched > 0 && (
                    <div
                      className="h-full bg-muted-foreground/30"
                      style={{ width: `${(counts.researched / counts.total) * 100}%` }}
                    />
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
