-- IL-RUM2. Apply explicitly at deployment; never run on request/startup.
-- CLS needs a different numeric scale, so exactly one value column is set.
BEGIN;
CREATE TABLE IF NOT EXISTS web_vitals (
  id bigint generated always as identity primary key,
  metric text not null check (metric in ('TTFB','FCP','LCP','INP','CLS','route-change','content-ready')),
  value numeric(10,1),
  cls_value numeric(10,3),
  rating text not null check (rating in ('good','needs-improvement','poor')),
  route text not null,
  nav_type text not null check (nav_type in ('navigate','reload','back-forward','prerender','soft')),
  device text not null check (device in ('mobile','tablet','desktop')),
  effective_type text check (effective_type in ('slow-2g','2g','3g','4g')),
  build text not null,
  ts bigint not null,
  created_at timestamptz not null default now(),
  check ((metric = 'CLS' AND value IS NULL AND cls_value IS NOT NULL AND cls_value BETWEEN 0 AND 10)
    OR (metric <> 'CLS' AND cls_value IS NULL AND value IS NOT NULL AND value BETWEEN 0 AND 120000))
);
CREATE INDEX IF NOT EXISTS web_vitals_created_at_idx ON web_vitals (created_at);
CREATE INDEX IF NOT EXISTS web_vitals_route_metric_created_at_idx ON web_vitals (route,metric,created_at);
COMMIT;
