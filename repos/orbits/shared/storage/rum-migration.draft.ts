/** IL-RUM DRAFT ONLY: not imported or registered by any migration runner.
 * Requires explicit approval before execution or wiring RUM to a database.
 * Retention: after approval, schedule a daily batched deletion of rows older
 * than 90 days: DELETE FROM web_vitals WHERE created_at < now() - interval '90 days';
 * No IP, cookies, user identifiers, UA or raw URLs may be added.
 */
export const WEB_VITALS_SCHEMA_DRAFT_SQL = `
create table if not exists web_vitals (
  id bigint generated always as identity primary key,
  metric text not null check (metric in ('TTFB','FCP','LCP','INP','CLS','route-change')),
  value numeric(10,1) not null check (value >= 0 and value <= case when metric = 'CLS' then 10 else 120000 end),
  rating text not null check (rating in ('good','needs-improvement','poor')),
  route text not null,
  nav_type text not null check (nav_type in ('navigate','reload','back-forward','prerender','soft')),
  device text not null check (device in ('mobile','tablet','desktop')),
  effective_type text check (effective_type in ('slow-2g','2g','3g','4g')),
  build text not null,
  ts bigint not null,
  created_at timestamptz not null default now()
);
create index if not exists web_vitals_created_at_idx on web_vitals (created_at);
`;
