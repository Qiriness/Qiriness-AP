-- Marketing & funnel: the headline sales figures read from our own orders
-- (kept live by the order and refund webhooks) instead of ShopifyQL.
--
-- NET SALES, SHOPIFY'S WAY: merchandise after discounts (subtotal_price), less
-- refunds (capped at the merchandise), less the VAT Shopify RECORDED on that
-- merchandise. Not « / 1.2 »: Shopify recorded almost no VAT on this shop's
-- orders before July 2026, so its net sales include VAT until then, and a
-- fixed divisor read 14% low on every earlier month. Measured 2025-12 ..
-- 2026-12 against ShopifyQL `net_sales` (own store): +0.2% over twelve months,
-- months within -0.4% .. +1.2%. The rest is refund dating: a refund counts in
-- its order's bucket here, in the refund's month in Shopify.
--
-- NEW CUSTOMERS are the first orders of `customer_purchases` (the Customers
-- panel's population), so the two panels count the same people: measured
-- -0.4% against Shopify's `new_customers` over the same twelve months.
--
-- One row per bucket (p_grain null: one row, bucket = p_from).

create or replace function public.insights_marketing_sales(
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
  orders bigint,
  net_sales numeric,
  new_customers bigint,
  new_customer_net numeric
)
language sql
stable
set search_path to 'public'
as $function$
  with firsts as (
    select p.order_id
    from public.customer_purchases(p_shop, p_channels, p_not_channels) p
    where p.seq = 1
      and p.processed_at >= (p_from at time zone p_tz)
      and p.processed_at < (p_to at time zone p_tz)
  ),
  o as (
    select
      case when p_grain is null then p_from else date_trunc(p_grain, o.processed_at at time zone p_tz) end as bucket,
      o.id,
      coalesce(o.subtotal_price, 0) as sub,
      least(coalesce(o.total_refunded, 0), coalesce(o.subtotal_price, 0)) as ref,
      coalesce(o.total_tax, 0) * coalesce(o.subtotal_price, 0)
        / nullif(coalesce(o.subtotal_price, 0) + coalesce(o.total_shipping_price, 0), 0) as item_tax
    from public.orders o
    where o.shop_id = p_shop
      and o.deleted_at is null
      and o.cancelled_at is null
      and o.processed_at is not null
      and o.processed_at >= (p_from at time zone p_tz)
      and o.processed_at < (p_to at time zone p_tz)
      and (p_channels is null or o.sales_channel_handle = any(p_channels))
      and (p_not_channels is null or o.sales_channel_handle is null or not (o.sales_channel_handle = any(p_not_channels)))
  ),
  n as (
    select
      o.bucket,
      o.id,
      o.sub - o.ref - coalesce(o.item_tax, 0) * (case when o.sub > 0 then 1 - o.ref / o.sub else 0 end) as net
    from o
  )
  select
    n.bucket,
    count(*)::bigint as orders,
    coalesce(sum(n.net), 0) as net_sales,
    count(f.order_id)::bigint as new_customers,
    coalesce(sum(n.net) filter (where f.order_id is not null), 0) as new_customer_net
  from n
  left join firsts f on f.order_id = n.id
  group by n.bucket
  order by n.bucket;
$function$;

revoke all on function public.insights_marketing_sales(uuid, timestamp without time zone, timestamp without time zone, text, text, text[], text[]) from public, anon, authenticated;
grant execute on function public.insights_marketing_sales(uuid, timestamp without time zone, timestamp without time zone, text, text, text[], text[]) to service_role;
