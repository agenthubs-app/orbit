import type { NsIntegrationFixture } from '../../../app/(app)/app/orbit-ns/settings/integrations/NsIntegrationsScreen';
import type { NsAgentFixture } from '../../../app/(app)/app/orbit-ns/settings/integrations/NsAgentScreen';
const me = {
  "name": "佐藤 健",
  "email": "k.sato@minatolink.example",
  "seed": null,
  "tier": "Free"
} as const;
const connected = [
  {
    "provider": "gmail",
    "status": "active",
    "healthStatus": "healthy",
    "accountEmail": "k.sato@minatolink.example"
  },
  {
    "provider": "google_calendar",
    "status": "active",
    "healthStatus": "healthy",
    "accountEmail": "k.sato@minatolink.example"
  }
];

export function nsSettingsIntegrationsFixture(state?: string): NsIntegrationFixture { return { me, records: (state === 'empty' ? connected.map(r => ({...r, status: r.provider === 'gmail' ? 'revoked' : 'expired', healthStatus: r.provider === 'gmail' ? 'not_checked' : 'reauth_required', accountEmail: null})) : connected) as NsIntegrationFixture['records'], unlink: state === 'unlink' }; }
export const nsSettingsAgentFixture: NsAgentFixture = { me, when: '11月20日 に接続 · 最終利用 今日 9:12', list: { connections: [{id:'ns-agent',clientName:'Claude',clientHost:'claude.ai',createdAt:'2026-11-20T00:00:00Z',lastUsedAt:'2026-11-29T00:12:00Z',scopes:['contacts.read','events.read','attendance.read','todos.read','todos.propose','schedule.read']}], options: ['contacts','events','attendance','todos','memos','schedule'].map(domain => ({domain,read:domain+'.read',propose:domain==='todos'?domain+'.propose':null})) as NsAgentFixture['list']['options'] } };
