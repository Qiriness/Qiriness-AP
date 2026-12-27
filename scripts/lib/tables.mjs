/**
 * The database schema, named once.
 *
 * WHY THIS EXISTS. Before this module the schema was quoted as string literals
 * in 65 files across all three packages — 217 table names and a column list at
 * almost every call site. Nothing checked them: PostgREST answers a request for
 * a column that does not exist with an error at runtime, on the one code path
 * that asked, and a table rename was a codebase-wide sweep with no compiler and
 * no test behind it.
 *
 * Two things live here and nothing else:
 *
 *   T        — every table and view the baseline creates.
 *   COLUMNS  — the projections that are asked for in more than one place, or
 *              that carry a rule worth stating once.
 *
 * A projection used in exactly one place stays at its call site, next to the
 * comment explaining why it reads those columns. This module is not an index of
 * every select in the codebase; it is the set of names that would otherwise
 * drift apart.
 *
 * `supabase/migrations/00_baseline.test.mjs` asserts both halves against the
 * schema production has (the baseline's catalogue): every name in every `*_T`,
 * `V` and `*_RPC` map exists, and every column in `COLUMNS` exists on the
 * relation it projects. A rename that misses a call site fails the suite instead
 * of failing in production.
 */

/**
 * Tables, by the file that creates them. The grouping is the apply order, which
 * is also the dependency chain — see `supabase/migrations/`.
 */
export const T = {
  // 01_foundation
  SHOPS: 'shops',
  // 03_shop_mail_settings_stock_alerts (the new chain): the stock alert's record
  STOCK_ALERTS: 'stock_alerts',
  SALES_CHANNELS: 'sales_channels',
  INTEGRATION_EVENTS: 'integration_events',
  PRIVACY_REQUESTS: 'privacy_requests',
  DATA_ACCESS_EVENTS: 'data_access_events',

  // 02_shopify
  CUSTOMERS: 'customers',
  ORDERS: 'orders',
  ORDER_LINES: 'order_lines',
  PRODUCTS: 'products',
  ADVICE_COLLECTIONS: 'advice_collections',
  SHOPIFY_METAOBJECTS: 'shopify_metaobjects',
  PROMOTIONS: 'promotions',
  SHOPIFY_CONTENT_SOURCES: 'shopify_content_sources',

  // 03_knowledge
  KNOWLEDGE_DOCUMENTS: 'knowledge_documents',
  KNOWLEDGE_CHUNKS: 'knowledge_chunks',

  // 04_support
  CASES: 'cases',
  ISSUE_FAMILY_MEMBERS: 'issue_family_members',
  ISSUE_FAMILY_TRANSITIONS: 'issue_family_transitions',
  TICKETS: 'tickets',
  TICKET_MESSAGES: 'ticket_messages',
  EMAIL_BLOCKLIST: 'email_blocklist',
  SENDER_DIRECTORY: 'sender_directory',
  SPAM_AUDIT: 'spam_audit',
  DROPPED_MAIL_CLEARS: 'dropped_mail_clears',
  TICKET_INVESTIGATIONS: 'ticket_investigations',
  TICKET_CASE_STATE: 'ticket_case_state',
  CASE_CURRENT: 'case_current',
  TICKET_CASE_ACTIONS: 'ticket_case_actions',
  TICKET_OVERRIDES: 'ticket_overrides',
  TICKET_SNOOZES: 'ticket_snoozes',
  // 04_ticket_numbers_and_notes
  TICKET_NOTES: 'ticket_notes',
  // 05_ticket_assignment
  TICKET_ASSIGNMENTS: 'ticket_assignments',
  // 06_manual_forwards
  TICKET_MANUAL_FORWARDS: 'ticket_manual_forwards',
  CASE_LINKS: 'case_links',
  CATEGORY_FORWARDING: 'category_forwarding',
  TICKET_FORWARDS: 'ticket_forwards',
  FORWARDING_DESTINATIONS: 'forwarding_destinations',
  FORWARDING_SETTINGS: 'forwarding_settings',
  TICKET_ROUTING: 'ticket_routing',
  AGENT_MODELS: 'agent_models',
  CATEGORISATION_REVIEW: 'categorisation_review',
  MAIL_JOBS: 'mail_jobs',
  MAIL_SUBSCRIPTIONS: 'mail_subscriptions',

  // 05_exemplars
  COMPANY_POLICIES: 'company_policies',
  COMPANY_POLICY_VERSIONS: 'company_policy_versions',
  COMPANY_POLICY_LINKS: 'company_policy_links',
  SUPPORT_EXEMPLARS: 'support_exemplars',
  SUPPORT_EXEMPLAR_PHRASINGS: 'support_exemplar_phrasings',
  SUPPORT_ANSWERS: 'support_answers',
  SUPPORT_PARAMETERS: 'support_parameters',

  // 06_analytics
  LLM_USAGE: 'llm_usage',
  CLUSTER_RUNS: 'cluster_runs',
  TICKET_CLUSTERS: 'ticket_clusters',

  // 07_drafting
  TICKET_DRAFTS: 'ticket_drafts',
  TICKET_DRAFT_EDITS: 'ticket_draft_edits',
  OUTBOUND_ACTIONS: 'outbound_actions',

  // 08_testing
  AGENT_TEST_RUNS: 'agent_test_runs'
};

/**
 * The management chat's log tables, kept in their own map (they were added by
 * the archived migration 17, outside the original baseline). Checked with every
 * other map by `supabase/migrations/00_baseline.test.mjs`.
 */
export const CHAT_T = {
  CONVERSATIONS: 'chat_conversations',
  TURNS: 'chat_turns',
  QUERIES: 'chat_queries'
};

/**
 * Closed months of Shopify Analytics sessions. Created by the INCREMENTAL
 * migration `38_storefront_months.sql`, not the baseline, so kept out of `T`.
 * Money is never stored here: net sales and AOV are always read live.
 */
export const STOREFRONT_T = {
  SESSION_MONTHS: 'storefront_session_months'
};

/**
 * The storefront advisor's anonymous conversations. Created by the INCREMENTAL
 * migration `76_storefront_chat.sql`, so kept out of `T` and `RPC`;
 * `supabase/migrations/00_baseline.test.mjs` checks them. Not `CHAT_T`: that is the
 * management chat, a different audience on a different trust boundary.
 */
export const STOREFRONT_CHAT_T = {
  SESSIONS: 'storefront_chat_sessions',
  MESSAGES: 'storefront_chat_messages'
};

export const STOREFRONT_CHAT_RPC = {
  USER_MESSAGES_SINCE: 'storefront_chat_user_messages_since',
  RECORD_TURN: 'storefront_chat_record_turn',
  PURGE: 'storefront_chat_purge'
};

/**
 * The storefront advisor's advice config and its analytics events. Created by
 * the INCREMENTAL migration `80_advisor.sql`, so kept out of `T` and `RPC`;
 * `supabase/migrations/00_baseline.test.mjs` checks them, and that the advisory core's own copy
 * (scripts/lib/advisory/advisory-repository.mjs, which imports nothing outside
 * its directory) matches.
 */
export const ADVISOR_T = {
  PLAYBOOKS: 'advisor_playbooks',
  MAPPINGS: 'advisor_mappings',
  MERCHANDISING: 'advisor_merchandising',
  EVENTS: 'advisory_events',
  KNOWLEDGE: 'advisor_knowledge',
  ROUTINES: 'advisor_routines'
};

export const ADVISOR_RPC = {
  EVENTS_PURGE: 'advisory_events_purge'
};

/**
 * The storefront agent's analytics: one row per turn and per chat opening, and
 * the dashboard's one read. Created by the INCREMENTAL migration
 * `07_storefront_agent_analytics.sql`, so kept out of `T` and `RPC`;
 * `supabase/migrations/00_baseline.test.mjs` checks them.
 */
export const STOREFRONT_AGENT_T = {
  TURNS: 'storefront_agent_turns',
  OPENS: 'storefront_agent_opens'
};

export const STOREFRONT_AGENT_RPC = {
  DASHBOARD: 'storefront_agent_dashboard',
  ROUTINE_PROFILE: 'storefront_agent_routine_profile',
  /** Storefront Agent → Conversations: the list and one transcript (01_storefront_chat_history). */
  CONVERSATIONS: 'storefront_agent_conversations',
  CONVERSATION: 'storefront_agent_conversation'
};

/**
 * Klaviyo: the connection (the key itself is in Vault) and what each flow and
 * campaign earned. Created by the INCREMENTAL migration `39_klaviyo.sql`, so
 * kept out of `T` and `RPC`; `supabase/migrations/00_baseline.test.mjs` checks them.
 */
export const KLAVIYO_T = {
  CONNECTIONS: 'klaviyo_connections',
  FLOW_DAYS: 'klaviyo_flow_days',
  CAMPAIGNS: 'klaviyo_campaigns'
};

export const KLAVIYO_RPC = {
  SAVE_KEY: 'klaviyo_save_key',
  READ_KEY: 'klaviyo_read_key',
  CLEAR_KEY: 'klaviyo_clear_key',
  MESSAGES: 'insights_klaviyo_messages'
};

/**
 * Social and paid media (Meta, Google Ads): the OAuth connections (tokens in
 * Vault), the accounts they see, and what each earned. Created by the
 * INCREMENTAL migration `70_social.sql`; `supabase/migrations/00_baseline.test.mjs` checks them.
 */
export const SOCIAL_T = {
  CONNECTIONS: 'social_connections',
  ACCOUNTS: 'social_accounts',
  ACCOUNT_DAYS: 'social_account_days',
  POSTS: 'social_posts',
  AUDIENCE: 'social_audience',
  AD_DAYS: 'ad_days'
};

export const SOCIAL_RPC = {
  REFRESH_TOKEN: 'social_refresh_token',
  SAVE_TOKEN: 'social_save_token',
  READ_TOKEN: 'social_read_token',
  CLEAR_TOKEN: 'social_clear_token',
  SERIES: 'insights_social_series',
  FOLLOWERS: 'insights_social_followers',
  POSTS: 'insights_social_posts',
  POST_TOTALS: 'insights_social_post_totals',
  AUDIENCE: 'insights_social_audience',
  PAID_SERIES: 'insights_paid_series'
};

/** Ad campaigns (Meta Ads, Google Ads). Created by the INCREMENTAL migration `71_ad_campaigns.sql`. */
export const CAMPAIGN_T = {
  CAMPAIGNS: 'ad_campaigns',
  CAMPAIGN_DAYS: 'ad_campaign_days'
};

export const CAMPAIGN_RPC = {
  CAMPAIGNS: 'insights_paid_campaigns'
};

/** Low / medium / high limits per platform and metric. Created by the INCREMENTAL migration `83_social_metric_bands.sql`. */
export const SOCIAL_BAND_T = {
  BANDS: 'social_metric_bands'
};

/** The team's own post tags. Created by the INCREMENTAL migration `81_social_post_tags.sql`. */
export const SOCIAL_TAG_T = {
  TAGS: 'social_post_tags',
  LINKS: 'social_post_tag_links'
};

/**
 * Views. Selected from exactly like tables through PostgREST, and listed apart
 * because they are read-only: a write to one of these names is a mistake the
 * database will reject, and naming them separately makes that visible here.
 */
export const V = {
  // 04_support
  TICKET_MESSAGE_COUNTS: 'ticket_message_counts',
  TICKET_FIRST_INBOUND: 'ticket_first_inbound',
  DROPPED_MAIL_LIST: 'dropped_mail_list',
  CASE_MESSAGE_COUNTS: 'case_message_counts',
  CASE_FACTS: 'case_facts',
  TICKET_QUEUE: 'ticket_queue',

  // 06_analytics — the views the ranged insights_* functions build on. The
  // whole-book views those functions replaced (fulfilment_summary and 15 others)
  // were dropped by 93_drop_superseded_views: nothing read them.
  ORDER_FULFILMENT_TIMING: 'order_fulfilment_timing',
  TICKET_REPLY_TIMES: 'ticket_reply_times',
  SUPPORT_BY_MONTH: 'support_by_month',
  CUSTOMER_TICKET_FACTS: 'customer_ticket_facts',
  CUSTOMER_SEGMENT_TOTALS: 'customer_segment_totals'
};

/** Postgres functions reached through PostgREST's /rpc endpoint. */
export const RPC = {
  MATCH_KNOWLEDGE_CHUNKS: 'match_knowledge_chunks',
  SEARCH_KNOWLEDGE_CHUNKS_TEXT: 'search_knowledge_chunks_text',
  MATCH_SUPPORT_EXEMPLARS: 'match_support_exemplars',
  ORDER_NUMBER_RANGE: 'order_number_range',
  // 05: the people a ticket can be assigned to, read from Supabase Auth.
  DASHBOARD_TEAM: 'dashboard_team',

  // 04_support — the mail job queue (scripts/lib/mail-job-record.mjs).
  ENQUEUE_MAIL_JOB: 'enqueue_mail_job',
  CLAIM_MAIL_JOBS: 'claim_mail_jobs',

  // 06_analytics — the Insights panels over a date range. Every one takes the
  // range as wall-clock timestamps plus the shop's timezone; see the header of
  // the RANGED READS section for the convention.
  INSIGHTS_ORDERS_SUMMARY: 'insights_orders_summary',
  INSIGHTS_ORDERS_SERIES: 'insights_orders_series',
  INSIGHTS_ORDERS_BY_CHANNEL: 'insights_orders_by_channel',
  INSIGHTS_CUSTOMER_MIX: 'insights_customer_mix',
  // The Customers panel (01_customer_insights.sql): one population, cohorts that wait.
  INSIGHTS_CUSTOMER_SPLIT: 'insights_customer_split',
  INSIGHTS_CUSTOMER_COHORTS: 'insights_customer_cohorts',
  // Marketing & funnel's KPI row and trend, from our own orders (01_marketing_kpis.sql).
  INSIGHTS_MARKETING_SALES: 'insights_marketing_sales',
  INSIGHTS_CUSTOMER_ACQUISITION_QUALITY: 'insights_customer_acquisition_quality',
  INSIGHTS_CUSTOMER_SEGMENTS: 'insights_customer_segments',
  INSIGHTS_FIRST_PRODUCT_REPEAT: 'insights_first_product_repeat',
  INSIGHTS_FULFILMENT_BUCKETS: 'insights_fulfilment_buckets',
  INSIGHTS_FULFILMENT_CARRIERS: 'insights_fulfilment_carriers',
  INSIGHTS_PRODUCT_SALES: 'insights_product_sales',
  INSIGHTS_PRODUCT_CUSTOMER_MIX: 'insights_product_customer_mix',
  INSIGHTS_PRODUCT_ORDERS_PER_CUSTOMER: 'insights_product_orders_per_customer',
  INSIGHTS_COUNTRY_PRODUCT_SALES: 'insights_country_product_sales',
  INSIGHTS_SUPPORT_SUMMARY: 'insights_support_summary',
  INSIGHTS_SUPPORT_SERIES: 'insights_support_series',
  INSIGHTS_SUPPORT_CATEGORIES: 'insights_support_categories',
  INSIGHTS_AGENT_FUNNEL: 'insights_agent_funnel',
  INSIGHTS_AGENT_VERDICTS: 'insights_agent_verdicts',
  INSIGHTS_AGENT_BLOCKERS: 'insights_agent_blockers',
  INSIGHTS_AGENT_SITUATIONS: 'insights_agent_situations',
  INSIGHTS_LLM_USAGE: 'insights_llm_usage',
  INSIGHTS_LLM_SERIES: 'insights_llm_series',
  INSIGHTS_LLM_TICKET_STATS: 'insights_llm_ticket_stats',
  INSIGHTS_FRESHNESS: 'insights_freshness',
  INSIGHTS_ORDERS_BY_COUNTRY: 'insights_orders_by_country',
  INSIGHTS_PRODUCT_PAIRS: 'insights_product_pairs',
  INSIGHTS_ORDERS_PER_CUSTOMER: 'insights_orders_per_customer',
  INSIGHTS_MARKETING_SERIES: 'insights_marketing_series',
  INSIGHTS_MARKETING_SUMMARY: 'insights_marketing_summary',
  INSIGHTS_CAPTURE_SERIES: 'insights_capture_series',
  INSIGHTS_SALES_OVERVIEW: 'insights_sales_overview',
  INSIGHTS_PROMOTIONS: 'insights_promotions',
  INSIGHTS_COLLECTION_SALES: 'insights_collection_sales',
  INSIGHTS_INVENTORY_EXCEPTIONS: 'insights_inventory_exceptions',

  // 06_analytics — THE VIP RULE. vip_customers() is the one place it is written;
  // the thresholds come from shops via scripts/lib/vip-rule.mjs.
  VIP_CUSTOMERS: 'vip_customers',
  VIP_TICKETS: 'vip_tickets',
  VIP_SUMMARY: 'vip_summary',
  // The Customers panel's ticket figures, aggregated in SQL (86).
  CUSTOMER_VIP_TICKET_STATS: 'customer_vip_ticket_stats',
  CUSTOMER_VIP_TICKET_CATEGORIES: 'customer_vip_ticket_categories',
  CUSTOMER_VIP_CALL_LIST: 'customer_vip_call_list',
  // Orders waiting to ship, each marked VIP through vip_customers().
  OPEN_ORDERS: 'open_orders',
  // The Orders page: one page of every order, and its filter options.
  ORDERS_LIST: 'orders_list',
  ORDERS_LIST_FACETS: 'orders_list_facets',
  // The Customers panel's Segment Finder: OR-of-AND conditions over orders and spend.
  CUSTOMER_SEGMENT_FIND: 'customer_segment_find'
};

/**
 * The recurring projections.
 *
 * Each is the answer to "what does this reader need", not "what does this table
 * hold" — a `select *` would be shorter and is deliberately not used: the
 * largest columns here are email bodies and 1536-float vectors, and a reader
 * that names its columns cannot accidentally start shipping them.
 */
export const COLUMNS = {
  /**
   * The queue row, read from the `ticket_queue` view.
   *
   * ONE PROJECTION FOR THE LIST READ AND THE STATUS WRITE, so the two cannot
   * drift: the row a mutation returns replaces a row the list rendered, and a
   * narrower shape would blank whatever the list had shown.
   */
  // `requester_email` is here so the caller can ask `sender_directory` whether a
  // thread was opened by a customer or by one of our own. It is resolved to a
  // label server-side and never reaches the browser — see `mapTicketRow`.
  ticketQueue:
    'id,subject,status,category,secondary_category,level,happiness,responsible_team,' +
    'requester_name,requester_email,shopify_order_number,first_message_at,last_message_at,' +
    'duplicate_of_ticket_id,duplicate_reason,sender_label,' +
    'customer_display_name,customer_first_name,customer_last_name,customer_rfm_group,' +
    'message_count,inbound_count,waiting_since,overrides,' +
    // The case (61_cases.sql): the queue shows one row per case and ranks it
    // on the case's facts, not the thread's.
    'case_id,is_case_lead,case_thread_count,case_message_count,case_inbound_count,case_waiting_since,' +
    'case_level,case_status,' +
    // When it was closed (75): the Closed section is ordered by it.
    'resolved_at,closed_at,' +
    // The per-shop running number, shown as T-<n>, and the reply language (04).
    'ticket_number,language,' +
    // Who the ticket is with, and since when (05).
    'assigned_to,assigned_at',

  /**
   * What the categoriser needs: the previous reading, to ratchet against, and
   * a person's corrections, which it keeps (`keepOverrides`).
   */
  ticketForCategorisation: 'id,subject,metadata,category,request_kind,level,happiness,overrides',

  /**
   * The categoriser's view plus the confirmed order number, for the casework
   * pass: `orderChangedSince` compares it with the order the last case file ran
   * against, which is what lets `evidence_reuse` say `invalidated`.
   */
  ticketForCasework: 'id,subject,metadata,category,request_kind,level,happiness,shopify_order_number,overrides',

  /** What the investigation needs to choose its tools and open a case file. */
  // `status` is here for one reason: a deliberate re-run over closed threads
  // (`investigate --include-closed`) must write the case file without moving the
  // ticket, and the runner cannot tell an open ticket from a closed one it was
  // handed unless the column comes back with it.
  ticketForInvestigation:
    'id,subject,status,category,secondary_category,request_kind,level,customer_id,requester_email_hash,' +
    'shopify_order_number,resolved_context,metadata,duplicate_of_ticket_id,overrides,case_id',

  /** Customer resolution: an address hash and somewhere to record the attempt. */
  // One key of `metadata`, not the object: read for ~330 tickets on every poll
  // to find the few due an attempt. `linkCustomer` merges into the row as it stands.
  ticketForCustomerResolution:
    'id,customer_id,requester_email_hash,last_message_at,customer_resolution:metadata->customer_resolution',

  /** Order resolution: the text is joined from `ticket_first_inbound` separately. */
  // `status` and `investigated_at`: a ticket investigated before its order was
  // confirmed is queued again (reinvestigationColumns).
  ticketForOrderResolution:
    'id,subject,status,category,request_kind,requester_email_hash,requester_name,metadata,investigated_at',

  /** Order context: which order to build a bundle for, and whether one exists. */
  ticketForOrderContext: 'id,subject,shopify_order_number,customer_id,context_resolved_at',

  /**
   * What drafting needs off the ticket.
   *
   * `happiness` travels beside `level` because the auto-send gate reads both —
   * a level 1 question asked furiously is still the wrong one to answer without
   * a person seeing it. `categorisation_confidence` is deliberately absent: it
   * is only ever written by failure paths, so gating on it would read "the
   * categoriser crashed" as "the categoriser was unsure".
   */
  // `duplicate_of_ticket_id` travels so the pass can skip a ticket linked as a
  // duplicate — the whole point of the link is that one customer does not get
  // two replies to one message.
  // `category` WAS MISSING until 2026-10-02, so the cosmetovigilance auto-send
  // gate (`autoSendBlockers`) and the category-aware draft checks read undefined
  // on every real draft. No cosmetovigilance draft had been written, so nothing
  // was marked sendable that should not have been.
  ticketForDrafting:
    'id,subject,status,category,level,language,happiness,requester_name,resolved_context,' +
    'duplicate_of_ticket_id,related_ticket_id,related_score,sender_label,case_id,' +
    // The poll gate (stage 6): a ticket still owed a pass is not drafted yet.
    'needs_categorisation,needs_investigation,' +
    // What moved under the case file (change-router.mjs).
    'fact_drift',

  /**
   * Auto-close. `needs_categorisation` is read so a ticket still queued for the
   * categoriser is not closed out of that queue — see auto-close.mjs.
   */
  ticketForAutoClose:
    'id,status,level,last_message_at,subject,deleted_at,metadata,needs_categorisation,case_id',

  /**
   * The case linker (agent/src/cases/): who wrote, what about, which order,
   * and the case the thread is in now. No bodies: the message is read apart.
   */
  ticketForCaseLink:
    'id,case_id,subject,status,investigated_at,category,request_kind,requester_email_hash,customer_id,sender_label,' +
    'shopify_order_number,resolved_context,first_message_at,last_message_at,duplicate_of_ticket_id',

  /**
   * Ingestion's view of an existing thread. `status` is read so a reply can
   * reopen a ticket auto-close retired.
   */
  ticketForConversation:
    'id,status,subject,first_message_at,last_message_at,requester_email_hash,requester_name,case_id',

  /** The dashboard's detail panel reads the bundle, not the whole row. */
  // `metadata` for `order_resolution.verified_by`: the panel says when the buyer
  // behind the order was never checked (a marketplace placeholder).
  // `overrides` for the situation a person chose, which the run may not have used yet.
  ticketForDetail: 'id,resolved_context,metadata,shopify_order_number,overrides',

  /** A person linking an order: what the change reads before writing. */
  ticketForOrderLink:
    'id,status,shopify_order_number,requester_email_hash,customer_id,investigated_at,metadata',

  /**
   * A person correcting a ticket (« Edit case »): what the change reads before
   * writing, including what the investigation's scope rule asks of the ticket
   * as it will be.
   */
  ticketForOverrides:
    'id,status,investigated_at,category,secondary_category,request_kind,level,responsible_team,' +
    'duplicate_of_ticket_id,overrides',

  /** The order a person is about to link, beyond the bundle: ownership and channel. */
  orderForLink: 'id,name,order_number,customer_id,customer_email_hash,sales_channel_handle,processed_at',

  /** The thread dialog: envelope and body, both directions. */
  messageForThread:
    'id,direction,actor,from_name,from_email,to_emails,cc_emails,subject,body_text,has_attachments,received_at,sent_at,' +
    // A forward to colleagues (06): shown inside its forward card, matched on the Message-ID.
    'internal_only,internet_message_id',

  /**
   * The categoriser reads the customer's words and nothing else. `actor` so an
   * automatic reply (an out-of-office) is not read as the latest of them.
   */
  messageForCategorisation: 'subject,body_text,received_at,actor',

  /**
   * What the detail panel needs to say what the customer attached.
   *
   * `body_text` TRAVELS, and it is the one debatable field here: the thread
   * dialog exists precisely so bodies are not fetched on every row expansion.
   * It is here because the panel's second signal — "they said « ci-joint » and
   * nothing arrived", 74 tickets against 16 that carry a real photo — is read
   * out of the words and nowhere else. Measured before deciding: bodies are
   * 3.2 KB per ticket on average and 38 KB at the worst, against a case-file
   * row the same read already fetches. `body_preview` would have been smaller
   * and would miss a « ci-joint » past the first line, which is where it
   * usually sits.
   *
   * No addresses and no subject: who sent it is already on the ticket, and the
   * panel is answering "what is attached", not "who is this".
   *
   * `graph_message_id` travels because it is half the address of an attachment:
   * Graph fetches bytes as (message, attachment id), and the panel's proxy has
   * no other way to say which message a listed part belongs to.
   */
  messageForAttachments: 'direction,graph_message_id,body_text,has_attachments,attachments',

  /**
   * The thread's SHAPE, for deciding whether the customer was left waiting.
   *
   * Directions and timestamps only — no bodies and no addresses. The question is
   * "did they write again before we answered", which is answered by the order of
   * the envelopes; pulling the bodies to answer it would ship every email in the
   * thread to a pass that reads one.
   */
  messageEnvelopesForDrafting: 'ticket_id,direction,received_at,sent_at',

  /**
   * THE CONVERSATION AS DRAFTING NOW READS IT — both directions, with bodies.
   *
   * `messageEnvelopesForDrafting` above answers one question and answers it
   * well, and for a year it was the only thread read drafting had. That left a
   * reply composed from the trigger message alone: nothing in the pipeline had
   * ever read a word we sent, so a draft could re-ask a question our previous
   * reply already asked, and contradict what we had promised, without anything
   * being able to notice.
   *
   * `from_email` TRAVELS AND IS NEVER RENDERED, which reverses the narrowing on
   * `messageForDrafting` in letter and keeps it in spirit. `direction` alone
   * says our side from theirs and nothing more — so a colleague's note and the
   * 3PL's status update rendered exactly like the customer's own words, and
   * were read as the customer's. The corpus carries **38 inbound messages from
   * `lap-groupe.com` across 22 tickets** and **14 from Deret across 10**, most
   * of them on threads a customer opened.
   *
   * The address is resolved to a ROLE by `senderRole` and discarded; what
   * reaches the prompt is « client », « collègue (LAP Groupe) », « prestataire
   * logistique ». That is the rule `messageForInvestigation` already follows for
   * the sender-directory lookup, and the reason the narrowing existed — an
   * address a model can quote back to a customer — is untouched.
   *
   * Still no `from_name`: a person's name is not a role, and nothing here reads
   * it.
   */
  threadForDrafting: 'id,ticket_id,direction,actor,subject,body_text,received_at,sent_at,from_email,internal_only',

  /**
   * Drafting reads the message it is replying to, and nothing about who sent it.
   *
   * No `from_email` and no `from_name`: the reply is composed from the case
   * file, and the one piece of identity it needs to open properly
   * (`requester_name`) already travels on the ticket. An address in the prompt
   * is an address the model can quote back.
   *
   * `from_email` IS THE ONE EXCEPTION, added 2026-09-21, and it is not rendered.
   * The closure check has to know whether the message it is reading is from the
   * customer at all: on `fcf4ca11` it read a colleague's note to another
   * colleague as « le client confirme que la commande a été traitée ». The
   * address resolves to a role and is dropped; no address reaches a prompt.
   */
  messageForDrafting: 'id,subject,body_text,direction,from_email',

  /**
   * The investigation additionally reads `from_email` for the sender-directory
   * lookup (never prompted — only the label it resolves to is), and `embedding`
   * so exemplar matching reuses the vector ingestion already wrote.
   */
  // `has_attachments` AND `attachments` both travel: the boolean says something
  // is attached, the array says what it is, and an empty array under a true
  // boolean means "ingested before the metadata fetch existed" rather than
  // "nothing attached". The photo-evidence check needs to tell those apart.
  messageForInvestigation:
    'id,subject,body_text,received_at,from_email,embedding,has_attachments,attachments',

  /**
   * The same read, widened to OUR side of the thread.
   *
   * `direction` is the only column added, and it is what makes the rest usable:
   * the investigation used to read inbound messages only, so a follow-up was
   * investigated against the customer's words with our own answers missing —
   * « oui, j'ai vérifié » with no record of what they were asked to verify.
   *
   * Every derivation that was calibrated on inbound mail still runs on the
   * inbound subset, filtered by the runner: the opening message the situation
   * matcher reads, the trigger message the case file is keyed to, the photo
   * sweep and the clock. Only the TEXT handed to the model widened.
   */
  threadForInvestigation:
    'id,subject,body_text,direction,actor,received_at,sent_at,from_email,embedding,has_attachments,attachments',

  /**
   * The previous reading of a thread, as the casework pass builds the next one.
   *
   * NO `case_summary` AND NO `new_facts`: both are prose about a message that
   * has already been read, and the pass reads the messages themselves. What it
   * needs from the last reading is the STATE it left behind — which situation
   * the case is in, what is still outstanding, what we promised, and which
   * evidence may be reused.
   */
  /**
   * The last case file, as the casework pass reads it.
   *
   * `missing` is what we asked for on a thread with no case state yet — the
   * first follow-up. `tool_calls` and `findings_trace` are what `evidence_reuse`
   * is built from, and both are already free of tool data. `exemplar_match`
   * supplies the situation the first time one is carried forward, and the
   * investigation's situation plan reads it too. `context_ref` is the order the
   * run looked at: a pointer, not the bundle.
   *
   * No claims and no handoff: this pass does not read the dossier's
   * conclusions, only what it asked and what it looked at.
   */
  investigationForCasework:
    'id,ticket_id,trigger_message_id,missing,tool_calls,findings_trace,exemplar_match,context_ref,investigated_at',

  caseStateForCasework:
    'id,ticket_id,trigger_message_id,case_relationship,situation_key,resolved_inputs,' +
    'pending_customer_inputs,commitments,evidence_reuse,read_at',

  /**
   * The reading a follow-up INVESTIGATION starts from (`case-delta.mjs`).
   *
   * The casework projection plus `new_facts`: the casework pass reads the
   * messages themselves and has no use for its own prose about them, but the
   * investigation is told what the message brought before it picks a tool.
   * Still no `case_summary` — a summary of the thread is the thread, which the
   * investigation already reads.
   */
  caseStateForInvestigation:
    'id,ticket_id,trigger_message_id,case_relationship,situation_key,resolved_inputs,' +
    'pending_customer_inputs,new_facts,commitments,evidence_reuse,read_at',

  /** The case file, latest run, as the detail panel reads it. */
  // `candidate_order` travels HERE and deliberately not in
  // `investigationForDrafting`: it is the order a human should check first, and
  // a number a model can see is a number it can quote.
  //
  // `reaction_report` follows the same split for a different reason. A reply
  // that needs to name the product already has it as an ESTABLISHED FACT, cited
  // to the tool call that resolved it; this column is the same information
  // without that verification step attached, and a drafting projection carrying
  // both would offer a model the unchecked copy beside the checked one.
  // `exemplar_match` carries the situation the run settled on and the rule its
  // findings selected. Read by the ticket panel so an operator can see WHY a
  // case file says what it says — without it, a rule is a thing that happens to
  // somebody's mail with no trace anywhere a person looks.
  investigationForDetail:
    'verdict,established,unverified,missing,handoff,candidate_order,reaction_report,investigated_at,evidence_gaps,exemplar_match,tool_calls,company_policies',

  /**
   * The case file as the drafting pass reads it back.
   *
   * `tool_calls` and `dropped_claims` are ABSENT, and their absence is the same
   * guarantee `toDraftingPrompt` makes one layer up: internal notes reaching a
   * customer reply is the failure that split exists to make impossible, and not
   * selecting them is cheaper than trusting a renderer not to print them.
   * `investigated_at` travels because the newest reading of a ticket is the only
   * one worth drafting.
   *
   * `handoff` IS SELECTED, and it is the one exception worth stating. The
   * draft's `disposition` turns on whether a human owes an action, which is
   * exactly what a handoff records — and getting it wrong closes a ticket
   * somebody still owes work on. The store reduces it to a boolean the moment it
   * arrives (`draft-runner.mjs`), so the internal prose exists for one line and
   * never reaches the runner or the prompt.
   *
   * `exemplar_match` TRAVELS FOR ONE FIELD INSIDE IT: `policy.answer_skeleton`,
   * the wording guidance a matched rule carries. The rest of that object is
   * diagnostic — similarity, margin, the runner-up, the resolved findings — and
   * `caseFileFromRow` reads only the skeleton out of it, so nothing else in
   * there can reach a prompt. Selecting the column and narrowing in the mapper
   * is the cheaper half of the guarantee `tool_calls` gets by being absent:
   * there is no second copy of the skeleton to keep in step with this one.
   *
   * `company_policies` is keys and versions only: drafting reads each policy's
   * current text from the library by key.
   */
  investigationForDrafting:
    'id,ticket_id,trigger_message_id,verdict,established,unverified,missing,do_not_claim,' +
    'knowledge,handoff,investigated_at,exemplar_match,company_policies,' +
    // Which evidence ids are order-bundle calls, so a claim resting on the
    // bundle alone can be left out once the order has moved (fact_drift).
    'tool_calls',

  /**
   * A draft as both readers need it: the dashboard rendering it for approval,
   * and the review-mail pass rendering it into an email to the reviewer.
   *
   * ONE PROJECTION FOR BOTH, so the two cannot show different things — the
   * whole point of the review copy is that it is the draft the dashboard holds.
   * `prompt_inputs` is absent: it is a debugging record of what went into the
   * call, not part of the reply, and it is the largest column here.
   */
  draftForReview:
    'id,ticket_id,trigger_message_id,source_verdict,disposition,level,language,subject,' +
    'body_text,approved_body_text,approved_body_html,status,checks,checks_passed,auto_send_eligible,auto_send_blockers,model,' +
    // `reply_link` IS read: the dashboard puts it on the draft's [[marker]].
    'drafted_at,review_sent_at,reply_link,' +
    // Stage 6: which case version it answers, and why it went stale if it did.
    'case_version,stale_reason',

  /**
   * The rehearsal history list, WITHOUT the trace.
   *
   * `trace` is by far the largest column in the schema after a message body --
   * every model call's prompt and every tool's returned text -- and the history
   * pane shows a row per run. Reading it to render a one-line summary would
   * pull megabytes to display kilobytes, which is the mistake the flat columns
   * on that table exist to prevent.
   */
  testRunForList:
    'id,ran_at,status,subject,body_text,requester_email_masked,order_number,' +
    'expect_document_id,article_verdict,gate_outcome,category,request_kind,level,language,' +
    'verdict,draft_skipped_reason,draft_checks_passed,ideal_body_text,total_tokens',

  /** One run, opened: the list columns plus the record itself. */
  testRunForDetail:
    'id,ran_at,status,subject,body_text,requester_name,requester_email_masked,order_number,' +
    'expect_document_id,article_verdict,gate_outcome,category,request_kind,level,language,' +
    'verdict,draft_body_text,draft_skipped_reason,draft_checks_passed,draft_disposition,' +
    'ideal_body_text,ideal_saved_at,trace,input_tokens,output_tokens,total_tokens,call_count,' +
    'failed_pass,error_message',

  /**
   * Everything `buildOrderContext` reads to assemble an order bundle.
   *
   * ONE LIST, TWO CALLERS, and the second is why it moved here. The order-context
   * pass builds a bundle for a CONFIRMED order; the purchase check builds one for
   * the customer's LAST order when none was confirmed. Both hand the row to the
   * same builder, so a column added for one and missed by the other would produce
   * two bundles of different shapes from one function.
   */
  orderForContext:
    'id,name,order_number,customer_id,' +
    'financial_status,fulfillment_status,return_status,order_status,' +
    'cancel_reason,cancelled_at,sales_channel,source_name,' +
    'currency_code,subtotal_price,total_discounts,total_shipping_price,' +
    'total_tax,total_price,total_refunded,total_outstanding,' +
    'line_items,fulfillments,refunds,returns,shipping_destination,' +
    // Which promotions were applied, so the bundle can say whether the gift the
    // customer is asking about is on the order, and name it.
    'discount_applications,discount_codes,' +
    // Read for the dashboard's benefit, not the agent's — `toOrderContextText`
    // leaves it out of what the model is shown.
    'customer_email_masked,' +
    'delivered_at,return_refund_opened_at,return_refund_completed_at,' +
    'processed_at,shopify_created_at,shopify_updated_at,' +
    // The material signature reads it (order-signature.mjs); a bundle hashed
    // without it would never match the order and refuse every send.
    'tracking_numbers',

  /**
   * The embedding determinism quadruple, plus whatever composes the input.
   *
   * The three embedded tables carry the SAME four vector columns by design
   * (see DECISIONS.md § Embeddings); listing them here is what lets one
   * reconciler serve all three.
   */
  chunkForEmbedding:
    'id,section_heading,category,chunk_text,' +
    'embedding,embedding_model,embedding_dimensions,embedded_input_hash',
  phrasingForEmbedding:
    'id,phrasing_text,embedding,embedding_model,embedding_dimensions,embedded_input_hash',
  messageForEmbedding:
    'id,subject,body_text,embedding,embedding_model,embedding_dimensions,embedded_input_hash'
};

/**
 * Which table each projection is asserted against.
 *
 * Kept beside the projections rather than inferred from the names: `ticketQueue`
 * reads a view and `messageForEmbedding` reads `ticket_messages`, so a
 * name-prefix rule would be wrong for both.
 */
export const PROJECTION_SOURCE = {
  ticketQueue: V.TICKET_QUEUE,
  ticketForCategorisation: T.TICKETS,
  ticketForCasework: T.TICKETS,
  ticketForInvestigation: T.TICKETS,
  ticketForCustomerResolution: T.TICKETS,
  ticketForOrderResolution: T.TICKETS,
  ticketForOrderContext: T.TICKETS,
  ticketForAutoClose: T.TICKETS,
  ticketForCaseLink: T.TICKETS,
  ticketForConversation: T.TICKETS,
  ticketForDetail: T.TICKETS,
  ticketForOrderLink: T.TICKETS,
  ticketForOverrides: T.TICKETS,
  orderForLink: T.ORDERS,
  orderForContext: T.ORDERS,
  ticketForDrafting: T.TICKETS,
  messageForThread: T.TICKET_MESSAGES,
  messageForCategorisation: T.TICKET_MESSAGES,
  messageForAttachments: T.TICKET_MESSAGES,
  messageForInvestigation: T.TICKET_MESSAGES,
  threadForInvestigation: T.TICKET_MESSAGES,
  messageForDrafting: T.TICKET_MESSAGES,
  messageEnvelopesForDrafting: T.TICKET_MESSAGES,
  threadForDrafting: T.TICKET_MESSAGES,
  caseStateForCasework: T.TICKET_CASE_STATE,
  caseStateForInvestigation: T.TICKET_CASE_STATE,
  investigationForCasework: T.TICKET_INVESTIGATIONS,
  investigationForDetail: T.TICKET_INVESTIGATIONS,
  investigationForDrafting: T.TICKET_INVESTIGATIONS,
  draftForReview: T.TICKET_DRAFTS,
  testRunForList: T.AGENT_TEST_RUNS,
  testRunForDetail: T.AGENT_TEST_RUNS,
  chunkForEmbedding: T.KNOWLEDGE_CHUNKS,
  phrasingForEmbedding: T.SUPPORT_EXEMPLAR_PHRASINGS,
  messageForEmbedding: T.TICKET_MESSAGES
};

/** The four columns every embedded table carries, in one place. */
export const VECTOR_COLUMNS = [
  'embedding',
  'embedding_model',
  'embedding_dimensions',
  'embedded_input_hash'
];
