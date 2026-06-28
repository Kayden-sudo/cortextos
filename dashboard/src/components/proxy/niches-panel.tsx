'use client';

import { useEffect, useState } from 'react';
import type { ProxyNiche, ProxyNicheConfig } from '@/lib/types';

const NICHE_META: Record<ProxyNiche, { label: string; description: string; icon: string }> = {
  'festivals':      { label: 'Festivals',      description: 'Music & culture festival operators', icon: '🎪' },
  'camping':        { label: 'Camping',         description: 'Glamping & camping site networks', icon: '🏕️' },
  'resort-clubs':   { label: 'Resort Clubs',    description: 'Belambra & holiday club operators', icon: '🏖️' },
  'holiday-parks':  { label: 'Holiday Parks',   description: 'Sandaya, Homair & park groups', icon: '🏡' },
  'esports-cons':   { label: 'Esports & Cons',  description: 'Esports events & convention centres', icon: '🎮' },
  'fan-expos':      { label: 'Fan Expos',       description: 'Fan conventions & pop culture expos', icon: '🦸' },
};

export function NichesPanel() {
  const [configs, setConfigs] = useState<ProxyNicheConfig[]>([]);

  useEffect(() => {
    fetch('/api/proxy/niches')
      .then((r) => r.ok ? r.json() : [])
      .then((data: ProxyNicheConfig[]) => setConfigs(data))
      .catch(() => {});
  }, []);

  const configByNiche = Object.fromEntries(configs.map((c) => [c.niche, c]));
  const niches = Object.keys(NICHE_META) as ProxyNiche[];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {niches.map((niche) => {
        const meta = NICHE_META[niche];
        const config: ProxyNicheConfig | undefined = configByNiche[niche];

        return (
          <div key={niche} className="rounded-xl border bg-card p-4 space-y-3">
            <div className="flex items-center gap-2">
              <span className="text-xl">{meta.icon}</span>
              <div>
                <h3 className="font-medium text-sm">{meta.label}</h3>
                <p className="text-xs text-muted-foreground">{meta.description}</p>
              </div>
            </div>

            {config ? (
              <div className="space-y-2 text-xs">
                {config.value_prop && (
                  <div>
                    <span className="font-medium text-muted-foreground uppercase tracking-wide text-[10px]">Value Prop</span>
                    <p className="mt-0.5 text-foreground/80">{config.value_prop}</p>
                  </div>
                )}
                {config.offer && (
                  <div>
                    <span className="font-medium text-muted-foreground uppercase tracking-wide text-[10px]">Offer</span>
                    <p className="mt-0.5 text-foreground/80">{config.offer}</p>
                  </div>
                )}
                {config.tone && (
                  <div>
                    <span className="font-medium text-muted-foreground uppercase tracking-wide text-[10px]">Tone</span>
                    <p className="mt-0.5 text-foreground/80">{config.tone}</p>
                  </div>
                )}
                {config.pain_points && (
                  <div>
                    <span className="font-medium text-muted-foreground uppercase tracking-wide text-[10px]">Pain Points</span>
                    <p className="mt-0.5 text-foreground/80">{config.pain_points}</p>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground/60 italic">No config yet. Use the API to add niche data.</p>
            )}
          </div>
        );
      })}
    </div>
  );
}
