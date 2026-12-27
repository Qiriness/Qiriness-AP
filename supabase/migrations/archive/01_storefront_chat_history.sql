-- ============================================================================
-- 01 — THE STOREFRONT ADVISOR'S CONVERSATIONS, READ BACK
--
-- WHAT THIS ADDS. Two read-only functions for the dashboard's
-- Storefront Agent → Conversations page (owner, 2026-12-27: « see the
-- conversations … a similar design to the tickets, without the
-- categorisation, assignment and priority »).
--
--   `storefront_agent_conversations(p_shops, p_from, p_to, p_search, p_limit)`
--     the list: every chat session of the advisor's shops active in
--     [p_from, p_to), newest activity first, each with its first question,
--     where it started (page type, path, country), whether the visitor was
--     signed in, and what came of it: the intents of its turns, failed and
--     escalated turns, 👍 / 👎, a finished routine, cart adds, and the orders
--     it is credited with (`orders.advisor_conversation_id`). `p_search`
--     matches any message's words. At most p_limit (≤ 1000) rows, with the
--     total and whether it was cut.
--   `storefront_agent_conversation(p_shops, p_id)`
--     one session: its messages (the words, the quick action, the page it was
--     asked from, the products shown and the follow-up), its turns
--     (`storefront_agent_turns`: route, intent, status, latency, tokens,
--     tools, fallbacks, feedback), its advisory events (codes only), its
--     orders, and the titles of the products its replies named. Null when the
--     session does not exist or is not one of p_shops'.
--
-- NO CUSTOMER. The sessions hold no customer id (customer-identity.mjs keeps
-- only an HMAC `identity` ref on replies); these functions say « signed in »
-- and never resolve who. Only the reply's selected context fields leave the
-- database: not the knowledge trace, not the advisor's profile, not the ref.
--
-- Read-only. service_role only, like the dashboard's RPCs.
-- Requires: 76_storefront_chat.sql, 80_advisor.sql, 07_storefront_agent_analytics.sql,
-- 08_storefront_agent_feedback.sql. Idempotent.
-- ============================================================================

create or replace function public.storefront_agent_conversations(
  p_shops text[],
  p_from timestamp with time zone,
  p_to timestamp with time zone,
  p_search text default null,
  p_limit integer default 500
)
returns jsonb
language sql
stable
set search_path to 'public'
as $$
with needle as (
  select nullif(btrim(coalesce(p_search, '')), '') as text
),
matched as (
  select s.*
  from storefront_chat_sessions s, needle n
  where s.shop_domain = any(p_shops)
    and s.last_activity_at >= p_from
    and s.created_at < p_to
    and (
      n.text is null
      or exists (
        select 1
        from storefront_chat_messages m
        where m.session_id = s.id
          and m.content ilike '%' || replace(replace(replace(n.text, '\', '\\'), '%', '\%'), '_', '\_') || '%'
      )
    )
),
page as (
  select *
  from matched
  order by last_activity_at desc, id
  limit greatest(1, least(coalesce(p_limit, 500), 1000))
),
rows as (
  select
    s.id,
    s.created_at,
    s.last_activity_at,
    s.locale,
    s.turn_count,
    q.questions,
    q.replies,
    q.signed_in,
    f.content as first_question,
    f.action as first_action,
    f.context ->> 'pageType' as page_type,
    f.context ->> 'path' as path,
    f.context ->> 'country' as country,
    coalesce(t.intents, '{}') as intents,
    coalesce(t.failed, 0) as failed,
    coalesce(t.escalated, false) as escalated,
    coalesce(t.unanswered, false) as unanswered,
    coalesce(t.up, 0) as rated_up,
    coalesce(t.down, 0) as rated_down,
    coalesce(e.routine, false) as routine,
    coalesce(e.carted, 0) as carted,
    coalesce(o.orders, '[]'::jsonb) as orders
  from page s
  cross join lateral (
    select
      count(*) filter (where m.role = 'user') as questions,
      count(*) filter (where m.role = 'assistant') as replies,
      coalesce(bool_or(m.context ? 'identity' or m.context ->> 'loggedIn' = 'true'), false) as signed_in
    from storefront_chat_messages m
    where m.session_id = s.id
  ) q
  left join lateral (
    select m.content, m.action, m.context
    from storefront_chat_messages m
    where m.session_id = s.id and m.role = 'user'
    order by m.created_at, m.id
    limit 1
  ) f on true
  left join lateral (
    select
      array_agg(distinct t.intent) filter (where t.intent is not null) as intents,
      count(*) filter (where t.status = 'failed') as failed,
      bool_or(t.escalated) as escalated,
      bool_or(t.unanswered) as unanswered,
      count(*) filter (where t.feedback = 'up') as up,
      count(*) filter (where t.feedback = 'down') as down
    from storefront_agent_turns t
    where t.conversation_id = s.id
  ) t on true
  left join lateral (
    select
      bool_or(e.event_type = 'routine_builder_completed') as routine,
      count(*) filter (where e.event_type = 'added_to_cart') as carted
    from advisory_events e
    where e.channel = 'storefront_chat' and e.conversation_ref = s.id::text
  ) e on true
  left join lateral (
    select jsonb_agg(jsonb_build_object(
      'id', o.id,
      'name', o.name,
      'total', o.total_price,
      'currency', o.currency_code,
      'cancelled', o.cancelled_at is not null
    ) order by o.shopify_created_at) as orders
    from orders o
    join shops sh on sh.id = o.shop_id
    where sh.shop_domain = s.shop_domain
      and o.advisor_conversation_id = s.id
      and o.deleted_at is null
  ) o on true
)
select jsonb_build_object(
  'total', (select count(*) from matched),
  'truncated', (select count(*) from matched) > (select count(*) from page),
  'kept_from', (select min(created_at) from storefront_chat_sessions where shop_domain = any(p_shops)),
  'conversations', coalesce((
    select jsonb_agg(to_jsonb(r) order by r.last_activity_at desc, r.id)
    from rows r
  ), '[]'::jsonb)
);
$$;

revoke all on function public.storefront_agent_conversations(text[], timestamp with time zone, timestamp with time zone, text, integer) from public, anon, authenticated;
grant execute on function public.storefront_agent_conversations(text[], timestamp with time zone, timestamp with time zone, text, integer) to service_role;

comment on function public.storefront_agent_conversations(text[], timestamp with time zone, timestamp with time zone, text, integer) is
  'The storefront advisor''s conversations active in [p_from, p_to) for the advisor''s shops, newest activity first, at most p_limit (<= 1000): the first question, where it started, signed in or not, the turns'' intents, failures, escalation and feedback, a finished routine, cart adds and credited orders. p_search matches any message. No customer identity. One jsonb document.';

create or replace function public.storefront_agent_conversation(
  p_shops text[],
  p_id uuid
)
returns jsonb
language sql
stable
set search_path to 'public'
as $$
with session as (
  select s.*
  from storefront_chat_sessions s
  where s.id = p_id and s.shop_domain = any(p_shops)
),
messages as (
  select m.*
  from storefront_chat_messages m
  join session s on s.id = m.session_id
),
handles as (
  select distinct substring(path from '/products/([^/?#]+)') as handle
  from (
    select coalesce(p ->> 'p', p #>> '{}') as path
    from messages m, jsonb_array_elements(case when jsonb_typeof(m.context -> 'products') = 'array' then m.context -> 'products' else '[]'::jsonb end) p
    union all
    select p #>> '{}'
    from messages m, jsonb_array_elements(case when jsonb_typeof(m.context -> 'follow_up' -> 'products') = 'array' then m.context -> 'follow_up' -> 'products' else '[]'::jsonb end) p
    union all
    select '/products/' || (m.context ->> 'productHandle')
    from messages m
    where m.role = 'user' and coalesce(m.context ->> 'productHandle', '') <> ''
  ) x
)
select case when not exists (select 1 from session) then null else jsonb_build_object(
  'session', (
    select jsonb_build_object(
      'id', s.id,
      'shop_domain', s.shop_domain,
      'created_at', s.created_at,
      'last_activity_at', s.last_activity_at,
      'locale', s.locale,
      'turn_count', s.turn_count
    )
    from session s
  ),
  'messages', coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', m.id,
      'role', m.role,
      'content', m.content,
      'action', m.action,
      'created_at', m.created_at,
      'model', m.model,
      'page_type', m.context ->> 'pageType',
      'path', m.context ->> 'path',
      'product_handle', m.context ->> 'productHandle',
      'country', m.context ->> 'country',
      'logged_in', m.context ->> 'loggedIn' = 'true' or m.context ? 'identity',
      'products', case when jsonb_typeof(m.context -> 'products') = 'array' then m.context -> 'products' else '[]'::jsonb end,
      'follow_up', case when jsonb_typeof(m.context -> 'follow_up') = 'object'
        then jsonb_build_object(
          'text', m.context -> 'follow_up' ->> 'text',
          'choices', coalesce(m.context -> 'follow_up' -> 'choices', '[]'::jsonb),
          'products', coalesce(m.context -> 'follow_up' -> 'products', '[]'::jsonb)
        ) end,
      'cart_add', m.context -> 'cart_add',
      'order_lookups', case when jsonb_typeof(m.context -> 'order_lookups') = 'array' then jsonb_array_length(m.context -> 'order_lookups') end
    ) order by m.created_at, m.role desc, m.id)
    from messages m
  ), '[]'::jsonb),
  'turns', coalesce((
    select jsonb_agg(jsonb_build_object(
      'user_message_id', t.user_message_id,
      'created_at', t.created_at,
      'status', t.status,
      'error_code', t.error_code,
      'route', t.route,
      'rule', t.rule,
      'intent', t.intent,
      'action', t.action,
      'model', t.model,
      'model_calls', t.model_calls,
      'model_ms', t.model_ms,
      'input_tokens', t.input_tokens,
      'output_tokens', t.output_tokens,
      'tool_calls', t.tool_calls,
      'tool_failures', t.tool_failures,
      'fallbacks', t.fallbacks,
      'unanswered', t.unanswered,
      'escalated', t.escalated,
      'latency_ms', t.latency_ms,
      'backfilled', t.backfilled,
      'feedback', t.feedback
    ) order by t.created_at, t.id)
    from storefront_agent_turns t
    where t.conversation_id = p_id
  ), '[]'::jsonb),
  'events', coalesce((
    select jsonb_agg(jsonb_build_object(
      'event_type', e.event_type,
      'created_at', e.created_at,
      'playbook_key', e.playbook_key
    ) order by e.created_at, e.id)
    from advisory_events e
    where e.channel = 'storefront_chat' and e.conversation_ref = p_id::text
  ), '[]'::jsonb),
  'orders', coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', o.id,
      'name', o.name,
      'total', o.total_price,
      'currency', o.currency_code,
      'created_at', o.shopify_created_at,
      'cancelled', o.cancelled_at is not null
    ) order by o.shopify_created_at)
    from orders o
    join shops sh on sh.id = o.shop_id
    join session s on s.shop_domain = sh.shop_domain
    where o.advisor_conversation_id = p_id and o.deleted_at is null
  ), '[]'::jsonb),
  'products', coalesce((
    select jsonb_object_agg(h.handle, p.title)
    from handles h
    join session s on true
    join shops sh on sh.shop_domain = s.shop_domain
    join lateral (
      select pr.title
      from products pr
      where pr.shop_id = sh.id and pr.handle = h.handle
      limit 1
    ) p on true
    where h.handle is not null
  ), '{}'::jsonb)
) end;
$$;

revoke all on function public.storefront_agent_conversation(text[], uuid) from public, anon, authenticated;
grant execute on function public.storefront_agent_conversation(text[], uuid) to service_role;

comment on function public.storefront_agent_conversation(text[], uuid) is
  'One storefront advisor conversation of the advisor''s shops: its messages (words, quick action, page asked from, products shown, follow-up), its turns from storefront_agent_turns, its advisory events (codes), its credited orders and the titles of the products named. Null when it does not exist or belongs to another shop. No customer identity, no knowledge trace. One jsonb document.';
