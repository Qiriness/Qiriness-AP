-- 01_customer_insights.sql — the redesigned Customers panel (2026-12-04).
--
-- Read-only aggregates, functions only: no table, column or index changes.
-- Why each definition is what it is: DECISIONS.md § Insights →
-- « The Customers panel, redesigned: one population, cohorts that wait ».
--
-- ONE POPULATION FOR EVERY FIGURE (customer_purchases):
--   * an order of a Shopify customer (shopify_customer_id not null),
--   * not cancelled, not deleted,
--   * NET VALUE ABOVE ZERO: total_price − total_refunded > 0. A €0 order
--     (sample, launch gift) or a fully refunded one is not a purchase, so it
--     neither makes someone a customer nor a returning one,
--   * on the channels the caller passes (the panel passes « not a
--     marketplace »: a marketplace mints one customer per order).
-- « First order » and « second order » are the 1st and 2nd order of THIS
-- population, so new / returning / repeat all agree with each other.
-- Revenue is the same net figure (total − refunds), as on every panel.

create or replace function public.customer_purchases(
  p_shop uuid,
  p_channels text[] default null,
  p_not_channels text[] default null
)
returns table(
  order_id uuid,
  legacy_id text,
  customer text,
  processed_at timestamptz,
  net numeric,
  seq bigint,
  first_at timestamptz,
  second_at timestamptz
)
language sql
stable
set search_path to 'public'
as $function$
  with q as (
    select
      o.id,
      o.legacy_resource_id,
      o.shopify_customer_id,
      o.processed_at,
      o.total_price - coalesce(o.total_refunded, 0) as net,
      row_number() over (partition by o.shopify_customer_id order by o.processed_at, o.id) as seq
    from public.orders o
    where o.shop_id = p_shop
      and o.deleted_at is null
      and o.cancelled_at is null
      and o.shopify_customer_id is not null
      and o.processed_at is not null
      and coalesce(o.total_price, 0) - coalesce(o.total_refunded, 0) > 0
      and (p_channels is null or o.sales_channel_handle = any(p_channels))
      and (
        p_not_channels is null
        or o.sales_channel_handle is null
        or not (o.sales_channel_handle = any(p_not_channels))
      )
  )
  select
    q.id,
    q.legacy_resource_id,
    q.shopify_customer_id,
    q.processed_at,
    q.net,
    q.seq,
    min(q.processed_at) filter (where q.seq = 1) over (partition by q.shopify_customer_id),
    min(q.processed_at) filter (where q.seq = 2) over (partition by q.shopify_customer_id)
  from q;
$function$;

-- New against returning, per bucket (p_grain) or over the whole range
-- (p_grain null: one row, bucket = p_from). A customer is NEW in a bucket when
-- their first order falls in it, RETURNING when it fell before. Customers are
-- distinct per bucket, so new + returning = customers.
create or replace function public.insights_customer_split(
  p_shop uuid,
  p_from timestamp without time zone,
  p_to timestamp without time zone,
  p_tz text,
  p_grain text default null,
  p_channels text[] default null,
  p_not_channels text[] default null
)
returns table(
  bucket timestamp without time zone,
  customers bigint,
  new_customers bigint,
  returning_customers bigint,
  new_orders bigint,
  returning_orders bigint,
  new_revenue numeric,
  returning_revenue numeric
)
language sql
stable
set search_path to 'public'
as $function$
  with per as (
    select
      case when p_grain is null then p_from else date_trunc(p_grain, p.processed_at at time zone p_tz) end as bucket,
      p.customer,
      min(p.first_at) as first_at,
      count(*) as orders,
      sum(p.net) as revenue
    from public.customer_purchases(p_shop, p_channels, p_not_channels) p
    where p.processed_at >= (p_from at time zone p_tz)
      and p.processed_at < (p_to at time zone p_tz)
    group by 1, 2
  ),
  classified as (
    select per.*, (per.first_at >= (per.bucket at time zone p_tz)) as is_new
    from per
  )
  select
    c.bucket,
    count(*),
    count(*) filter (where c.is_new),
    count(*) filter (where not c.is_new),
    coalesce(sum(c.orders) filter (where c.is_new), 0)::bigint,
    coalesce(sum(c.orders) filter (where not c.is_new), 0)::bigint,
    coalesce(sum(c.revenue) filter (where c.is_new), 0),
    coalesce(sum(c.revenue) filter (where not c.is_new), 0)
  from classified c
  group by c.bucket
  order by c.bucket;
$function$;

-- First-purchase cohorts: customers whose FIRST order falls in the range,
-- bucketed by it (p_grain null: one cohort for the whole range).
--
-- COHORTS WAIT. For each window in p_windows (days), `eligible` counts only the
-- customers whose first order is at least that many days old, and `repeaters`
-- those of them whose second order came within the window. A cohort is
-- complete for a window only when eligible = customers; the caller never
-- prints a rate for an incomplete one as if it were final.
-- LTV is net revenue within p_ltv_days of the first order (first order
-- included), over the customers old enough for it.
create or replace function public.insights_customer_cohorts(
  p_shop uuid,
  p_from timestamp without time zone,
  p_to timestamp without time zone,
  p_tz text,
  p_grain text default null,
  p_windows integer[] default array[30, 60, 90, 180],
  p_ltv_days integer default 365,
  p_channels text[] default null,
  p_not_channels text[] default null
)
returns table(
  bucket timestamp without time zone,
  customers bigint,
  eligible bigint[],
  repeaters bigint[],
  ltv_customers bigint,
  ltv_revenue numeric
)
language sql
stable
set search_path to 'public'
as $function$
  with p as (
    select * from public.customer_purchases(p_shop, p_channels, p_not_channels)
  ),
  ltv as (
    select p.customer, coalesce(sum(p.net) filter (where p.processed_at < p.first_at + make_interval(days => p_ltv_days)), 0) as ltv
    from p
    group by p.customer
  ),
  f as (
    select
      case when p_grain is null then p_from else date_trunc(p_grain, p.first_at at time zone p_tz) end as bucket,
      p.customer,
      p.first_at,
      p.second_at,
      l.ltv
    from p
    join ltv l on l.customer = p.customer
    where p.seq = 1
      and p.first_at >= (p_from at time zone p_tz)
      and p.first_at < (p_to at time zone p_tz)
  ),
  w as (
    select
      f.bucket,
      win.i,
      count(*) filter (where f.first_at + make_interval(days => win.days) <= now()) as eligible,
      count(*) filter (
        where f.first_at + make_interval(days => win.days) <= now()
          and f.second_at is not null
          and f.second_at <= f.first_at + make_interval(days => win.days)
      ) as repeaters
    from f
    cross join unnest(p_windows) with ordinality as win(days, i)
    group by f.bucket, win.i
  )
  select
    f.bucket,
    count(*),
    (select array_agg(w.eligible order by w.i) from w where w.bucket = f.bucket),
    (select array_agg(w.repeaters order by w.i) from w where w.bucket = f.bucket),
    count(*) filter (where f.first_at + make_interval(days => p_ltv_days) <= now()),
    coalesce(sum(f.ltv) filter (where f.first_at + make_interval(days => p_ltv_days) <= now()), 0)
  from f
  group by f.bucket
  order by f.bucket;
$function$;

-- Channel quality: repeat rate and LTV by ACQUISITION channel. The caller
-- passes first orders and the channel Shopify attributes each to (ShopifyQL
-- `sales` by order_id), as two parallel arrays; only orders that are a
-- customer's FIRST order count. The same maturity rule as the cohorts.
create or replace function public.insights_customer_acquisition_quality(
  p_shop uuid,
  p_order_ids text[],
  p_groups text[],
  p_repeat_days integer default 90,
  p_ltv_days integer default 365,
  p_channels text[] default null,
  p_not_channels text[] default null
)
returns table(
  grp text,
  customers bigint,
  repeat_eligible bigint,
  repeaters bigint,
  ltv_customers bigint,
  ltv_revenue numeric
)
language sql
stable
set search_path to 'public'
as $function$
  with m as (
    select distinct on (u.id) u.id, u.grp
    from unnest(p_order_ids, p_groups) as u(id, grp)
    where u.id is not null
  ),
  p as (
    select * from public.customer_purchases(p_shop, p_channels, p_not_channels)
  ),
  ltv as (
    select p.customer, coalesce(sum(p.net) filter (where p.processed_at < p.first_at + make_interval(days => p_ltv_days)), 0) as ltv
    from p
    group by p.customer
  ),
  f as (
    select
      m.grp,
      p.customer,
      p.first_at,
      p.second_at,
      l.ltv
    from p
    join m on m.id = p.legacy_id
    join ltv l on l.customer = p.customer
    where p.seq = 1
  )
  select
    f.grp,
    count(*),
    count(*) filter (where f.first_at + make_interval(days => p_repeat_days) <= now()),
    count(*) filter (
      where f.first_at + make_interval(days => p_repeat_days) <= now()
        and f.second_at is not null
        and f.second_at <= f.first_at + make_interval(days => p_repeat_days)
    ),
    count(*) filter (where f.first_at + make_interval(days => p_ltv_days) <= now()),
    coalesce(sum(f.ltv) filter (where f.first_at + make_interval(days => p_ltv_days) <= now()), 0)
  from f
  group by f.grp
  order by 2 desc;
$function$;

-- Segments, TODAY: every customer of the population in exactly one, decided
-- in this order (first match wins):
--   vip            the shop's VIP rule (vip_customers), when one is set
--   lapsed         last order more than p_lapsed_days ago
--   active_repeat  2+ orders, last within p_active_days
--   at_risk        2+ orders, last between p_active_days and p_lapsed_days
--   one_time       one order, within p_lapsed_days
-- The thresholds are the caller's (customer-insights.mjs). `range_revenue` is
-- each segment's net revenue inside the selected range: its contribution.
create or replace function public.insights_customer_segments(
  p_shop uuid,
  p_from timestamp without time zone,
  p_to timestamp without time zone,
  p_tz text,
  p_active_days integer,
  p_lapsed_days integer,
  p_min_spend numeric default null,
  p_min_orders integer default null,
  p_window_months integer default null,
  p_channels text[] default null,
  p_not_channels text[] default null
)
returns table(
  segment text,
  customers bigint,
  lifetime_revenue numeric,
  range_revenue numeric,
  range_customers bigint,
  orders bigint
)
language sql
stable
set search_path to 'public'
as $function$
  with per as (
    select
      p.customer,
      count(*) as orders,
      max(p.processed_at) as last_at,
      sum(p.net) as lifetime,
      coalesce(sum(p.net) filter (
        where p.processed_at >= (p_from at time zone p_tz) and p.processed_at < (p_to at time zone p_tz)
      ), 0) as in_range,
      bool_or(p.processed_at >= (p_from at time zone p_tz) and p.processed_at < (p_to at time zone p_tz)) as bought_in_range
    from public.customer_purchases(p_shop, p_channels, p_not_channels) p
    group by p.customer
  ),
  vip as (
    select c.shopify_customer_id as customer
    from public.vip_customers(p_shop, p_min_spend, p_min_orders, p_window_months, p_not_channels) v
    join public.customers c on c.id = v.customer_id
    where p_min_spend is not null and p_min_orders is not null and p_window_months is not null
  ),
  seg as (
    select
      per.*,
      case
        when exists (select 1 from vip where vip.customer = per.customer) then 'vip'
        when per.last_at < now() - make_interval(days => p_lapsed_days) then 'lapsed'
        when per.orders >= 2 and per.last_at >= now() - make_interval(days => p_active_days) then 'active_repeat'
        when per.orders >= 2 then 'at_risk'
        else 'one_time'
      end as segment
    from per
  )
  select
    s.segment,
    count(*),
    coalesce(sum(s.lifetime), 0),
    coalesce(sum(s.in_range), 0),
    count(*) filter (where s.bought_in_range),
    coalesce(sum(s.orders), 0)::bigint
  from seg s
  group by s.segment;
$function$;

-- Product loyalty: for each product bought (paid, not a free sample) in a
-- customer's FIRST order inside the range, how many of those customers came
-- back within p_days — over the customers old enough to have had p_days.
-- Products under p_min_cohort such customers are left out: a 3-of-4 « 75% »
-- would top the list on luck. `same_product` counts the repeaters whose later
-- orders include the product again.
create or replace function public.insights_first_product_repeat(
  p_shop uuid,
  p_from timestamp without time zone,
  p_to timestamp without time zone,
  p_tz text,
  p_days integer default 90,
  p_min_cohort integer default 20,
  p_limit integer default 30,
  p_channels text[] default null,
  p_not_channels text[] default null
)
returns table(
  product_id text,
  title text,
  cohort bigint,
  repeaters bigint,
  same_product bigint
)
language sql
stable
set search_path to 'public'
as $function$
  with p as (
    select * from public.customer_purchases(p_shop, p_channels, p_not_channels)
  ),
  firsts as (
    select p.order_id, p.customer, p.first_at, p.second_at
    from p
    where p.seq = 1
      and p.first_at >= (p_from at time zone p_tz)
      and p.first_at < (p_to at time zone p_tz)
      and p.first_at + make_interval(days => p_days) <= now()
  ),
  bought as (
    select distinct f.customer, f.first_at, f.second_at, li.product_id
    from firsts f
    join public.order_lines li on li.order_id = f.order_id
    where li.product_id is not null
      and coalesce(nullif(li.discounted_total, '')::numeric, 0) > 0
  ),
  rebought as (
    select distinct later.customer, l2.product_id
    from p later
    join firsts f on f.customer = later.customer
    join public.order_lines l2 on l2.order_id = later.order_id
    where later.seq > 1
      and later.processed_at <= f.first_at + make_interval(days => p_days)
      and l2.product_id is not null
  ),
  scored as (
    select
      b.product_id,
      b.customer,
      (b.second_at is not null and b.second_at <= b.first_at + make_interval(days => p_days)) as came_back,
      (r.customer is not null) as same
    from bought b
    left join rebought r on r.customer = b.customer and r.product_id = b.product_id
  ),
  agg as (
    select
      s.product_id,
      count(*) as cohort,
      count(*) filter (where s.came_back) as repeaters,
      count(*) filter (where s.came_back and s.same) as same_product
    from scored s
    group by s.product_id
    having count(*) >= p_min_cohort
  )
  select
    a.product_id,
    coalesce(
      (select pr.title from public.products pr where pr.shop_id = p_shop and pr.shopify_product_id = a.product_id limit 1),
      (select max(li.title) from public.order_lines li where li.shop_id = p_shop and li.product_id = a.product_id)
    ),
    a.cohort,
    a.repeaters,
    a.same_product
  from agg a
  order by a.repeaters::numeric / a.cohort desc, a.cohort desc
  limit p_limit;
$function$;

revoke all on function public.customer_purchases(uuid, text[], text[]) from public, anon, authenticated;
grant execute on function public.customer_purchases(uuid, text[], text[]) to service_role;
revoke all on function public.insights_customer_split(uuid, timestamp without time zone, timestamp without time zone, text, text, text[], text[]) from public, anon, authenticated;
grant execute on function public.insights_customer_split(uuid, timestamp without time zone, timestamp without time zone, text, text, text[], text[]) to service_role;
revoke all on function public.insights_customer_cohorts(uuid, timestamp without time zone, timestamp without time zone, text, text, integer[], integer, text[], text[]) from public, anon, authenticated;
grant execute on function public.insights_customer_cohorts(uuid, timestamp without time zone, timestamp without time zone, text, text, integer[], integer, text[], text[]) to service_role;
revoke all on function public.insights_customer_acquisition_quality(uuid, text[], text[], integer, integer, text[], text[]) from public, anon, authenticated;
grant execute on function public.insights_customer_acquisition_quality(uuid, text[], text[], integer, integer, text[], text[]) to service_role;
revoke all on function public.insights_customer_segments(uuid, timestamp without time zone, timestamp without time zone, text, integer, integer, numeric, integer, integer, text[], text[]) from public, anon, authenticated;
grant execute on function public.insights_customer_segments(uuid, timestamp without time zone, timestamp without time zone, text, integer, integer, numeric, integer, integer, text[], text[]) to service_role;
revoke all on function public.insights_first_product_repeat(uuid, timestamp without time zone, timestamp without time zone, text, integer, integer, integer, text[], text[]) from public, anon, authenticated;
grant execute on function public.insights_first_product_repeat(uuid, timestamp without time zone, timestamp without time zone, text, integer, integer, integer, text[], text[]) to service_role;
