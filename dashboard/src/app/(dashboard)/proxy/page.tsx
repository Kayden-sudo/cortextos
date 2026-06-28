'use client';

import { useState } from 'react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { ContactsTable } from '@/components/proxy/contacts-table';
import { NichesPanel } from '@/components/proxy/niches-panel';
import { SequencePanel } from '@/components/proxy/sequence-panel';
import { IconRouteSquare2, IconUsers, IconStack2, IconTimeline } from '@tabler/icons-react';

type ProxyTab = 'crm' | 'niches' | 'sequence';

export default function ProxyPage() {
  const [tab, setTab] = useState<ProxyTab>('crm');

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center gap-2">
        <IconRouteSquare2 size={22} className="text-primary" />
        <div>
          <h1 className="text-2xl font-semibold">Proxy</h1>
          <p className="text-xs text-muted-foreground">B2B outreach pipeline — festivals, camping, resort clubs, holiday parks, esports, fan expos</p>
        </div>
      </div>

      {/* Tabs */}
      <Tabs value={tab} onValueChange={(v) => { if (v) setTab(v as ProxyTab); }}>
        <TabsList>
          <TabsTrigger value="crm">
            <IconUsers size={14} />
            CRM
          </TabsTrigger>
          <TabsTrigger value="niches">
            <IconStack2 size={14} />
            Niches
          </TabsTrigger>
          <TabsTrigger value="sequence">
            <IconTimeline size={14} />
            Sequence
          </TabsTrigger>
        </TabsList>

        <TabsContent value="crm" className="mt-4">
          <ContactsTable />
        </TabsContent>

        <TabsContent value="niches" className="mt-4">
          <NichesPanel />
        </TabsContent>

        <TabsContent value="sequence" className="mt-4">
          <SequencePanel />
        </TabsContent>
      </Tabs>
    </div>
  );
}
