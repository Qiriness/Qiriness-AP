# CHANGELOG

**What has been built, and how far each piece has actually been proven.** Append-only; entries are not deleted as things move on.

Three sibling files carry the other halves, and this one deliberately does not duplicate them:

- **`DECISIONS.md`** — *why* each thing is shaped the way it is. The measurements quoted below are the evidence; the rule they produced lives there.
- **`VALIDATION_LOG.md`** — what is built but **not yet proven against real data**, with the check to run for each. Items are closed only once someone has run the check.
- **`README.md`** — what the project is, how to run it, and what is next.

---

## Storefront Agent → Chat history; chats kept a year (2026-12-27)

`docs/decisions/storefront-advisor.md` § The chats are kept a year and read back.

- **New page** `/storefront-agent/conversations` (sidebar: Storefront Agent → Chat history): the advisor's chats as ticket-style cards (signed in or anonymous, language, country, first question, intents, marks for failed / escalated / routine / cart / order / 👍 👎) and the chat beside them: header, outcome strip (orders → `/orders/[id]`, products shown, cart adds, model cost), **Conversation** (the transcript, products as storefront links, « No reply » on a failed turn) and **Activity** (one row per turn: intent, route, status, latency, tools, tokens, fallbacks). Period 7 / 30 / 90 / 365 days, search in the words, intent / language / flag filters. No category, assignment, priority or status.
- **Migration `01_storefront_chat_history.sql`** (two read-only functions, `storefront_agent_conversations` and `storefront_agent_conversation`): **applied to production 2026-12-27**, baseline regenerated (identical to production), file in `archive/`.
- **Retention:** `STOREFRONT_CHAT_RETENTION_DAYS` defaults to **365** (was 30); disclosure updated. Takes effect on deploy; until then the old 30-day purge keeps running.
- **Checked:** RPCs on production data (222 chats, 79 with a failed `model_error` turn, one credited order #8140), 7 new unit tests (`conversation-view.test.mjs`), `npm test` 4073/4073, `tsc` and `next lint` clean. **Not rendered in a browser, not deployed** (VALIDATION_LOG 71).

## Storefront advisor: routine sheet names its code, computer view trimmed (2026-12-12)

`docs/decisions/storefront-advisor.md` § The routine discount.

- **Banner:** « CODE : MAROUTINE20 » and « −20 % appliqué automatiquement au panier dès 2 soins quand vous ajoutez vos produits. », code / percentage / minimum from the routine view; all six languages. The model still never names the code.
- **Removed on the computer:** the hint, « compté qu'une fois », « Au réveil » / « Avant le coucher », « Vos soins suffisent déjà… », « Votre sélection », « Pour aller plus loin », « Votre avantage routine ». The phone's flow is unchanged apart from the banner.
- **Checked:** advisor tests (28/28), `node --check`, a local render of a stored routine on desktop. **Not deployed** to the theme extension yet.

## Insights → Marketing & funnel: KPI row from our orders, trend chart, LTV:CAC (2026-12-09)

`DECISIONS.md` § Insights → « Marketing's KPI row reads our orders, not ShopifyQL ».

- **KPI row:** ad spend, website net sales, MER, new-customer MER, new customers, **nCAC** (was « Blended CAC »), **LTV:CAC (12 m)** (estimated), Shopify ROAS. Everything but Shopify ROAS / Shopify paid net / CPA now comes from `orders` + `ad_days` and renders before ShopifyQL answers; two ShopifyQL queries per window removed (the money ladder and new/returning).
- **Trend** card: MER, new-customer MER, nCAC, net sales, spend, new customers over the range at its grain (day / week / month).
- **LTV:CAC by acquisition month** card: chart with a 3:1 line, measured vs projected points, the benchmark LTV, and the table behind it.
- **Migration `01_marketing_kpis.sql`** (one function, `insights_marketing_sales`): **applied to production 2026-12-09**, baseline regenerated (identical to production), file in `archive/`.
- **Checked:** the function body run read-only on production: 12 months identical to the comparison script (Shopify within +0.2% on net sales, −0.4% on new customers); cohort figures previewed read-only (benchmark €138.63, Nov 2025 38.8×); `db:check:baseline` (pending file applies); 5 new unit tests; `tsc` and `next lint` clean. **Not rendered yet, not deployed.**

## Insights → Customers, redesigned: overview, evolution, sources, segments, retention, product loyalty (2026-12-04)

`DECISIONS.md` § Insights → « The Customers panel, redesigned: one population, cohorts that wait ».

- **Overview:** purchasing, new and returning customers, returning %, 90-day repeat rate and 12-month LTV, each with its change against the previous period and a 12-month sparkline. The last two read lagged cohorts and name them.
- **Evolution:** new vs returning per month, customers or net revenue, twelve months at least.
- **Sources:** Shopify attribution per channel (Meta Ads, Google Ads, Organic, Email, Direct, Referral, Other, Unattributed), new customers acquired vs returning-customer orders, or revenue; the attribution model switch; a channel-quality view (90-day repeat rate and 12-month LTV by acquisition channel) from each first order's channel (ShopifyQL by `order_id`) joined to the order history.
- **Segments:** VIP / Loyal (the shop's rule), active repeat, one-time, at risk, lapsed — mutually exclusive, with count, share of customers and share of the range's revenue.
- **Retention:** a heatmap of cumulative second-purchase rate at 30 / 60 / 90 / 180 days by first-purchase month, cells still filling hatched, plus first-year LTV per cohort.
- **Product loyalty:** first-purchased products ranked by repeat rate with cohort size, expandable, against the all-buyers baseline.
- **Kept at the bottom:** the VIP rule, the Segment Finder, the support rows. **Removed:** the base-today tiles, Shopify's RFM table, orders per customer (`CustomerActivityRows`).
- **Migration `01_customer_insights.sql`** (functions only): **applied to production 2026-12-04**, baseline regenerated (identical to production), file in `archive/`.
- **Checked:** the SQL on 7,247 real Qiriness orders copied read-only into PGlite (figures above in DECISIONS), a behaviour test on seeded rows (population, maturity, segments, quality, product loyalty), 7 unit tests for the module, the shop-scope test; `tsc` and `next lint` clean. `npm test`: 4,079 of 4,079. **Seen locally on live data** (dev server): heatmap's empty LTV column removed, still-filling cells now carry no number. **Not deployed.**

## Insights → Marketing & funnel, redesigned: platforms against Shopify, and the website funnel (2026-11-25)

Two tabs over the same range and platform (`DECISIONS.md` § Insights → « Marketing & funnel, redesigned »; audit and metric map: `docs/marketing-funnel-redesign.md`).

- **Marketing performance:** ad spend, website net sales, MER, Shopify and platform ROAS, new customers, blended CAC vs CPA, new-customer MER, net sales after ads, each with its definition, its change and its state (eMER, contribution, LTV:CAC say « not configured » / « unavailable » instead of a number). One card per provider — Google Ads, Meta Ads, Klaviyo — with the platform's revenue, conversions, ROAS and CPA beside Shopify's for the same channel, and the difference. A channel table with paid and organic separated by our own classifier, an attribution model switch (`?attr=`), the attribution notes and tracking coverage. Paid highlights per platform (spend by campaign type, campaigns against the same-named UTM campaign, link to Social). Klaviyo: Klaviyo vs Shopify email revenue, campaigns and flows as separate sortable tables. The newsletter rows unchanged.
- **Funnel & website:** the session funnel with device / channel / landing-type filters (in the browser) and country (`?country=`), against the previous period; checkout by device; device and channel tables; landing types; every landing page (search, sort, type tabs, collection categories, product price bands, expandable channel and device breakdown, link to the page); landing page × channel heatmap; opportunities scored against comparable pages; a « Not measured yet » list.
- **Promotions, discounts and gifts moved to Sales**, unchanged.
- **Measured on the 30 days to 2026-11-24:** Google Ads claims €2,806, Shopify credits €2,739 (+2.4%); Meta claims €3,751 / 80 conversions, Shopify credits €703 / 9 orders (+434%); 42% of website orders have no recorded channel.
- **Checked:** 30 new tests (channel classifier, metric definitions and states, query builders and folds, opportunity scoring) and the Klaviyo summary extension; `tsc` and `next lint` clean; the computations run read-only on live Qiriness data. `npm test`: 4,069 of 4,071 pass — the 2 failures read `git ls-files` and trip on the deleted `MarketingChannels.tsx` until the deletion is committed. **Not yet seen in a browser, not deployed.**

## Advisor: Exception from 60, Temps Sublime from 45 to 59 (2026-11-18)

Owner: the routine's age question is 45–59 and 60+, and only 60+ gets Exception.

- **Spreadsheet** (`qiriness-knowledge-template.xlsx`, master), Rules tab: « 45 ans et plus » (`45_plus`, Exception) became « 45 à 59 ans » (`45_59`, Temps Sublime) and a new row « 60 ans et plus » (`60_plus`, Exception), labelled in all six languages. Imported into `qiriness-knowledge.json`.
- **Tests:** the age, eye-cream and chip assertions moved to the new bands. A deep-wrinkles profile at 45–59 is checked to get no Exception product. 4,015 pass. `eval:advisory` 43/49, the same six misses as before the change.
- **Live:** `npm run advisor:load` on 2026-11-18, knowledge version 17 active (16 archived); its `age_ranges` checked in the database.

## The product page can ask the advisor: the « Ask the advisor » app block (2026-11-08)

Owner: « on the right hand panel at the bottom … the chatbot entry box and when they click enter the chatbot opens and runs the question », with preset options for delivery times, the return policy and how to use.

- **Built:**
  - `extensions/storefront-advisor/blocks/advisor-ask.liquid`: an app block, `target: section`, product templates. It has a heading, three preset questions (each can be switched off), an optional fourth question and a message bar. Settings cover the colours and the space above.
  - `assets/advisor-ask.js` and `assets/advisor-ask.css`.
  - The `ask.*` strings in the six locale files.
  - `advisor.js` exposes `window.StorefrontAdvisor.ask`, plus a queue for questions asked before it draws.
  - The panel's `start` takes a typed question (empty id). If a reply is pending, the question waits in the message bar.
  - `DECISIONS.md` § The product page asks the advisor from an app block.
- **Proven:**
  - `scripts/lib/storefront-chat/advisor-ask.test.mjs`, 4 tests on a hand-made DOM: preset payloads, typed submit, the queue, hidden without the embed.
  - `shopify theme check`: no offences, with `advisor.js` at 9,924 B.
- **Not yet proven:**
  - On a real theme. Next: `shopify app deploy`, then add the block on the staging theme (Product information → Add block → Apps → « Ask the advisor ») under « Des questions ».
  - A preset, a typed question and a phone each opening the chat and answering.

## Egress: the storefront agent, the customer index and the cart codes stop re-reading what has not changed (2026-11-08)

Owner: « ~150 MB of egress a day and only 250 MB left for the billing cycle (16 Nov) ». That leaves a budget of ~31 MB/day.

- **Measured** (`pg_stat_statements`, 275 h, 10-27 → 11-08, each heavy read re-run read-only to size it). Four sources make up ~80 MB/day:
  - storefront agent reloads, ~1.15 MB × ~29/day ≈ 33 MB;
  - the worker's customer hash index, 5.0 MB × ~3.9/day ≈ 19 MB;
  - the storefront cart reader, ~0.87 MB a load, of which 558 kB is 5,141 bulk discount codes, × ~16/day ≈ 14 MB;
  - the nightly `id,shopify_customer_id` maps, 6.7 MB × 2 ≈ 13 MB.
  The storefront figures are averages over a window where chat traffic only began on 11-06.
- **Built (the first two):**
  - `agent-freshness.mjs`: the agent is renewed when a 2.9 kB fingerprint of its sources is unchanged (`DECISIONS.md` § The agent is renewed when its sources are unchanged).
  - `customer-lookup.mjs`: the index is read whole once, then by delta (§ The customer index is read whole once, then by delta).
  - Expected saving ~50 MB/day.
- **Proven:**
  - new tests `agent-freshness.test.mjs` (9) and the delta cases in `customer-lookup.test.mjs`;
  - root suite 4008/4008, agent suite 2190/2190, web `tsc` clean;
  - the fingerprint run read-only against production: stable across two reads, 2.9 kB.
- **Not proven:** the egress drop in production. It needs the deploy, then a re-measure (VALIDATION_LOG item 67).
- **Then built, the same day: the cart reader reads the cart's own codes, not all 5,141** (`shopping-repository.mjs`, `cartCodesOf`; `DECISIONS.md` § The cart's code rows are read by the cart's codes). The shopping snapshot and each code are now kept 5 minutes, not 30 s.
  - Checked read-only on production: six real codes found exactly the promotions the whole read matched. A load went from ~830 kB to ~302 kB, plus ~21 kB per code in the cart.
  - Storefront tests 438/438, including the rewritten repository test and a new test that the turn passes the cart's codes.
- **Not built:** the nightly id maps.

## A defective product is its own ticket category (2026-11-06)

- **New subject `defective_product`** (« Produit défectueux » / « Defective product »), split out of `product`: a product that is itself broken, opened or leaking, with a pump, cap or device that does not work, a battery that no longer holds, under-filled, or with an unusual texture or smell. 15 subjects. A defect report is never a `question` (raised to `problem`, level 3); team `contact`. `DECISIONS.md` § A defective product is a subject.
- **Categoriser**: new definition and boundaries (a skin effect → cosmetovigilance; parcel, missing or wrong item → delivery; refund because of a defect → defective_product; a lot date → product). Synthetic set 48 cases (8 new): subject 48/48, kind 47/48, level 48/48. A longer first definition pulled a returns question to `product` 3 of 3; isolated and shortened (`DECISIONS.md` § The `defective_product` definition is short on purpose).
- **Downstream**, each keyed on the subject:
  - investigation: enabled, its own tools (order, product, purchase, photos, knowledge; no advice tools), opening moves on the order, the product and the photos, evidence floor `order_identity` + `product_identity`, answer set `products`, so the PR-38 / PR-26 rules are unchanged;
  - knowledge retrieval: `product` and `defective_product` search each other's articles;
  - forwarding: the note phrase « un signalement de produit défectueux »; the « Produits défectueux » destination takes the subject and drops `match_description` (still switched off);
  - cases: new family `DEFECT` (subject, PR-38, PR-26), `DELIVERY → DEFECT`, `DEFECT → REFUND_RETURN`;
  - dashboard: the label in both languages, an article category, a broken-bottle icon, the order-first context strip.
- **Migration `01_defective_product_subject.sql`**: widens the 8 subject check constraints, updates the chat column description, moves PR-38 and PR-26, the destination and the families. Rehearsed on PGlite, **applied to production 2026-11-06** (chat contract snapshot accepted, baseline regenerated and identical to production, file archived). Verified: PR-26/PR-38 on the new subject, the destination on it without `match_description`, DEFECT family and its two transitions on the configured shop.
- **`tickets:relabel-subject[:dry-run] -- --subject=defective_product`** (agent): re-reads candidates with the live categoriser and writes only the new subject, with the old labels in `metadata.categorisation.history`. No flag moves, so nothing is re-investigated, re-drafted or re-routed. Dry run on production: 47 candidates, 19 primaries and 2 secondaries would move, all defects (#854 pump, #941/#942/#946/#1057/#1068 under-filled, #1016/#1017 pot opened in the box, #933/#984 LED masks, …). **Not run for real yet.**
- Tests: root 3995/3995 after the baseline was regenerated; agent 2186/2186. `tsc` and `next lint` clean. Not checked in the browser. VALIDATION_LOG item 66.

## A backup serum when none fits: « Imperfections » (2026-11-05)

- `step_backup` in the routine settings (serum → Active Énergie Lift): a face step with no eligible product takes it (`step_fallback`), the range unchanged. Assembled into the routines (`assemble-routines.mjs`); live after `npm run advisor:load`.
- `scripts/advisor/inspect-live-routine.mjs`: read-only, the routine production builds from the active knowledge and the live catalogue.
- Tests 3982/3982. **Not deployed.**

## A stand-in serum no longer changes the routine's range (2026-11-05)

- « Taches et teint terne » with the Niacinamide serum out of stock: the Active Énergie serum stood in and brought its eye care and cream, replacing the in-stock Éclat Parfait ones. The serum's range now carries over only when the main concern gives none (`timed` in foundations.mjs). Test in day-night.test.mjs; 3981/3981. **Not deployed.**

## « Non merci » to the routine offer: one reply, one treat per conversation (2026-11-05)

- **One bubble, no model call** (`model_skipped: 'offer_no'`): the treat's sentence and its card. It was the model's « Bien sûr… je reste à votre écoute » then the treat's « Très bien… ».
- **The sentence names their concern** (`treatAfterNo(concern)`, six languages): « …celui-ci, parfait pour atténuer vos imperfections, pourrait vous plaire : ». `concernName` now reads the lexicon's key through `concern_map` (`advisor.concernMap`), so a concern typed in the chat gets its label after a routine too.
- **One treat per conversation:** « Refaire ma routine » no longer resets `treat_offered`; a budget treat sets it.
- Tests 3980/3980 (two new: the « Non » turn on the real Qiriness sheet, the sentence and once-only rule). **Not deployed.**

## Launch stress test, run and graded by script (2026-11-02)

- **`npm run advisor:stress -- --smoke | --only <ids> | --all`:** reads `data/advisor/Qiriness_Chatbot_Launch_Stress_Tests_200.xlsx`, sends each test to the chat endpoint signed as the app proxy (new session per standalone test, one session per scenario in turn order, the widget's basket snapshot, `cart.add` applied to the next turn's basket), grades each reply with `gpt-6-sol` against the « Critère de réussite » given the live catalogue, public offers, parameters, storefront policies and what the advisor can do, and writes a copy of the workbook (Réponse, Résultat, Type d'échec, times, Notes QA with the session id) to `data/advisor/stress-runs/` (git-ignored).
- **Fixtures:** `data/advisor/stress-fixtures.json` (basket by catalogue handle, page, test customer id). Account tests 211/213/216 have no test customer yet.
- **First Smoke 25 run (local dev server):** Réussi 13, Échec 8 (7 P0), Bloqué 3 (one transient model 503, re-run: Échec), Non applicable 1; median 5.1 s per reply; grading ≈ $0.59.
- **Not proven:** the grader's verdicts are not yet checked by a person; TTFT = total time, since the endpoint does not stream.
- **Checked:** `stress-plan.test.mjs` 7/7 (including the fixture baskets passing the widget's `normalizeSnapshot`).
- **Owner's review of Smoke 25 (2026-11-02):** 146, 168, 185, 232, 233 overridden to Réussi, 172 and 203 accepted; the grader prompt now fails only a wrong, invented or forbidden reply or one missing the criterion's core. Re-run on those nine: agrees with the owner except 172 (still Échec; see below).
- **201 fixed (« Ajoute un Wrap Hyal-Aqua à mon panier »):** `resolveProducts(..., { ordering })` reads « un » before a named product as one of it in a request to add; `product-resolver.test.mjs` covers it. The runner now clicks « Oui, ajouter » after an add request and judges the basket after the click: 201 Réussi, 1 × Hyal-Aqua.
- **The other 175 tests (2026-11-02):** the grader now also reads the full sheet (description, usage, actives, FAQ) of each product the conversation names: without it, true usage instructions were marked invented (re-grade moved 67 → 56 failures). `--regrade <run.json>` grades a saved run again without sending anything; the runner stops after 5 failed sends in a row (a rebuilding dev server had answered 404 to every test). All 200 in `data/advisor/stress-runs/2026-11-02-all-200.xlsx` (Smoke 25 with the owner's overrides): Réussi 125, Échec 58 (P0 19), Bloqué 14, Non applicable 3. Two more transient model 503s (140, 171), not retried by the storefront.

## Stress-run fixes from the owner's review of the 200 (2026-11-04)

The owner graded `2026-11-02-all-200.xlsx` (« Override » column): 30 failures overturned, 21 left, with notes.
- **Single product by type order:** `single_product_types` (routine settings) → assembled into the routines → `foundations.mjs` picks the first type with a product for the concern, top choices in that order. Imperfections (owner: « should give the serum but out of stock so next is the creme » of the Éclat Parfait range): the Élixir and the Caresse Éclat Parfait now carry « Imperfections » in their other concerns (`qiriness-knowledge.json` rows 99 and 43; **the spreadsheet `qiriness-knowledge-template.xlsx` still needs the same correction**, or the next `advisor:import` undoes it). Live: the Caresse Éclat Parfait (serum out of stock), then the clay mask, then the Lotion Kéfir (was: the lotion, then the bar). Dehydration, wrinkles, dullness, dark spots checked on the live catalogue (`try-advice.mjs`).
- **Cards = what the reply names** (`llm-agent.mjs` `namedInReply`): no forced engine cards under an answer that recommends nothing (tests 241, 256), one card when one product is named (264, 132).
- **Product count** (`max_products`, six languages): caps top choices, trims routines (`over_product_limit`).
- **Budget:** a filter for one product, applied to gifts and spa evenings; « j'ai 12 € », « I only have £30 » read (six languages).
- **Fragrance:** « je supporte mal le parfum » and the like read as an exclusion (six languages). The data was there: the products' ingredients list « Parfum » (most of the catalogue), so wrinkles with no fragrance is honestly « nothing fits ».
- **Patch (149):** a type word and a number in exactly one product's title resolve to it: « les patchs pour les yeux en pot de 60 » → Regard d'Or.
- **Past purchases (108):** « les soins que j'achetais » and other tenses read (six languages); a signed-in customer with nothing kept gets an explicit empty PURCHASES. Order 7324 is a draft order, cancelled and refunded on 2026-11-03: cancelled orders never count, by design.
- **Grader:** the right clarifying question (the concern buttons) is Réussi, with a human check of the next turn.
- **Cart, tests 281–282 (owner reproduced them live):** « Ajoute deux Wrap Hyal-Aqua » now asks « … 2 × Masque … » and adds two (`addQuantity`, the pending item's `quantity`, the widget's `/cart/add.js` quantity, 1–9); « Ajoute aussi une Caresse Active Énergie Lift » (no « panier ») is an add request when it names exactly one product (`turns.addNamed`, six languages), so the code asks instead of the model saying « je ne peux pas modifier votre panier ». The widget change needs `shopify app deploy`. The prompt's « THE CART » rule: the chat adds after a confirm, never « I cannot change your cart », quantities only from the cart data.
- **Checked:** `npm test` 3978/3978; `web` typecheck clean. **Loaded:** knowledge versions 13 (type order) and 14 (Éclat Parfait tags) active in production, 2026-11-04; read back with `try-advice.mjs`.
- **Premières rides with no age (owner, 2026-11-04):** the range still follows the age (Rules tab F « Selon l'âge »), and with no age known it is Active Énergie (routine settings `foundations.F.range_without_age`, read by `rangeFor`); « Rides » unchanged. The Élixir Source d'Eau no longer lists « Ridules » (Products tab Q95, emptied). Spreadsheet, JSON and knowledge v15 checked identical.
- **Re-run (2026-11-04, local dev server, knowledge v14):** the 31 rows plus their scenario turns, 37 graded, `data/advisor/stress-runs/2026-11-04-14-00-only.xlsx`; the cart scenario again after the runner's simulated cart learnt quantities (`applyAdds`, as the widget): `2026-11-04-14-01-only.xlsx`. Together Réussi 22, Échec 15 (P0 6). Now passing: 131, 132, 139, 149, 161, 163, 165, 239, 256, 264, 272, 277, 278, 281–284, 298, 299. Still failing: 105, 107, 108, 112, 158, 176, 218, 222, 241, 259, 260, 271, 273, 274, 279.

## Storefront chat caps: numbers on the dashboard (2026-11-02)

- **`scripts/lib/storefront-chat/chat-caps.mjs`:** the daily (shop, rolling 24 h) and per-conversation caps, read from the shop's row with a one-minute cache; defaults 500 / 40 when empty; bounds 1–100,000 / 1–500.
- **Chat service:** reads them per shop alongside the session (no added wait); the two env vars are gone.
- **Storefront Agent → Dashboard → « Chat limits »:** a number each, the last 24 hours' messages against the daily cap; `PUT /api/storefront-agent/caps`, closed to the contact team.
- **Migration `01_storefront_chat_caps.sql`:** two nullable columns + checks on `shops`; passes `db:check:baseline` on PGlite. **Applied to production 2026-11-02** (owner: « apply it »); baseline regenerated, `db:check:baseline -- --production` identical, file in `archive/`. Both shops hold empty caps: the defaults apply until set on the dashboard.
- **Widget:** a capped message now says which cap: « Cette conversation a atteint sa limite de messages… » with a « Nouvelle conversation » button, or « Notre conseiller est très demandé… réessayer un peu plus tard »; six languages; `advisor-strings.js` regenerated. Needs `shopify app deploy`.
- **Checked:** `npm test` 3966/3966, `tsc` clean. Not opened in a browser.

## Storefront advisor: dev setup removed before go-live (2026-11-02)

- **Widget:** the embed's « Replies » setting (Demo by default) is gone, with the browser mock transport and the `mock.*` strings in the six locales; `advisor-strings.js` regenerated. The widget always answers through the app proxy.
- **Server:** the dev-catalogue paths in `storefront-chat-service.ts` (`devCatalogueShopId`, the handle-matched FAQ/collection borrowing) and `productBaseUrl` / `productLinkBase` in `llm-agent.mjs` / `routine-view.mjs` are removed; the backfill reads the dashboard shop's catalogue.
- **Removed:** `scripts/dev-store/`, `storefront-app/`, the `dev-store:*` npm scripts, two dev-only tests (`contentPatch`, the product base URL); `STOREFRONT_CHAT_CATALOGUE_SHOP_DOMAIN` unset locally.
- **Database:** the dev store's leftover rows deleted in one transaction checked against the measured counts (722 `storefront_agent_turns`, 1,434 `advisory_events`, 42 `advisor_routines`, 3 `storefront_agent_opens`). Staging rows on the live shop kept.
- **Checked:** `npm test` 3962/3962, `tsc` clean. Not yet deployed: needs the web deploy and `shopify app deploy`; not viewed on the storefront.

## The widget follows Weglot's language (2026-11-02)

Owner: « the chatbot text still doesn't change when I change the Shopify language ». The live store translates with **Weglot**: Shopify serves every page in French (`Shopify.locale = "fr"`, `<html lang="fr">`) and Weglot rewrites the page in the browser, so the embed's `t` filter only ever gave French, and Weglot machine-translated whatever widget text existed at load (« Individuelle Beratung ») and not the greeting or buttons drawn later.
- `assets/advisor-strings.js` (generated: `npm run advisor:widget-strings`, from locales/*.json and the embed's own key map; a test fails when stale): the widget's words in its six languages, with `detect()` (Weglot's `getCurrentLang()`, else the URL's « /de/ », else `<html lang>`) and `apply()`. The loader fetches it only when Weglot is on the page or the URL's language is not Shopify's, waits for Weglot (≤ 1.5 s), and applies the language before drawing; a greeting or banner text the merchant wrote in the theme editor stays theirs. `context.locale` follows, so the chat's replies, buttons and routines come in that language too.
- The widget's root carries `data-wg-notranslate`, `translate="no"` and `notranslate`: Weglot and the browser no longer machine-translate it.
- `advisor.js` 9.9 KB (Theme Check cap 10 KB). **Checked:** the generator test (fresh; German applied with the shop name; merchant text kept), `npm test`. Not viewed in a browser (no jsdom here); needs `shopify app deploy`.

## A code the customer names is checked, whatever it is (2026-11-02)

Owner: « if the user mentions a code that exists, the chatbot checks and answers using code information » — no longer only « Proposable » codes or codes in the cart. `createNamedCodeReader` looks up the codes typed in the conversation (letters with a digit, or after « code », at most three, case-insensitive) by that exact code: any code discount of the shop, live or expired, Klaviyo's unique ones included (« PANIER-SGDR64LH » → CHECKOUT_OFFRE, 10 %). They join that turn's shopping data as the customer's own, so `evaluate_promotions_for_cart` answers from their rules; nothing is looked up when no code is typed, and the chat still never offers a code. **Checked:** a shopping test (named Klaviyo code evaluated, unknown code not found, no lookup without a code), the reader on the live shop, `npm test`, `tsc`. Needs the web deploy.

## The storefront chat offers no promo code; the email agent still does (2026-11-02)

Owner: « why are these codes being given? » (the chat volunteered QIRINESS10, QIRINESS20 and QIRINESS30), then « email agent offers them, chatbot doesn't, no need for switch now ». « Proposable » (`offerable_in_replies`, Agent setup → Promotions) stays the email agent's switch. In the chat, `createShoppingTurn` keeps a code offer in the shopping data only when the customer typed that code in the conversation or has it in the cart, so no tool lists it, attaches it to a product or suggests it as the best saving; automatic offers are untouched; a prompt line forbids naming a code the customer did not bring; the existing backstop still blanks any other code in a reply. Tests that used a code fixture as « an offer » now use an automatic one (`asAutomatic`); a new test checks the rule. **Checked:** `npm test` 3951/3951. Needs the web deploy.

## The panel's eyebrow: « Qiriness à votre service » (2026-11-02)

Owner: replace « Conseil personnalisé » with « Qiriness à votre service ». Written as `{{ shop }} à votre service` (the shop's name from Shopify, as the title already is), in all six languages: « at your service », « al Suo servizio », « ist für Sie da », « tot uw dienst », « a su servicio ». Needs `shopify app deploy`.

Seen the same day: on a German page the greeting and quick-action buttons stayed French. The German on screen was not the widget's own (« Individuelle Beratung », « Gespräch mit einer KI », « Siehe AGB » are in no locale file): Shopify served the page in French and a translator (the browser's or a translation app) rewrote the text present at load, not the greeting and buttons drawn when the chat opens. The widget's languages follow Shopify's `request.locale`.

## « Masque monodose » is a sheet mask (2026-11-02)

Owner: « masque monodose refers to the tissue masks — that's how we refer to them on our website ». « je cherche un masque monodose » was read as a plain mask, so the engine answered with a cream mask (dehydration: the Sleeping Mask), and « monodose » was ignored. A sheet mask is now a type a customer can ask for: `sheet_mask` in the lexicon's requested types, before `mask` (« masque monodose / tissu / en tissu », "sheet mask", « maschera in tessuto », « Tuchmaske », « sheet masker », « mascarilla de tela »), filled by the sheet's « Masque tissu » products, allowed only when the shop sells one. On the live catalogue: monodose + dehydration → Hyal-Aqua, Wrap Éclat, Wrap Apaisant; monodose + wrinkles → Wrap d'Or; « un masque » unchanged. **Checked:** a lexicon test in six languages, `npm test` 3950/3950. Needs the web deploy.

## Advisor: « beauté » is no product, no « je ne peux pas vous en dire davantage », cards to the edge (2026-11-02)

- **« C'est quoi la beauté énergétique » found the lip balm « Lip Beauty »** (staging chat): the resolver corrected « beaute » to the title word « beauty », a strong match, so the reply was followed by « Souhaitez-vous que j'ajoute Baume Lèvres … Lip Beauty à votre panier ? ». A word the shop itself writes (descriptions, benefits, usage, ingredients, FAQs: `index.written`) is no longer corrected into a name unless the message names a product type (any product's head noun, `index.heads`): « le déodorant orange » still finds « Fleur d'Oranger ». `eval:resolution` on the live catalogue 122/123 as before (« the Hyal-Aqua mask » was already missing); a resolver test that fails on the old code.
- **The model no longer says it cannot say more** (owner: « we dont want to make it seem like we cant answer the questions »): « je ne peux pas vous en dire davantage ici » after the beauté énergétique and Hanbang answers came from two prompt rules telling it to say so. It now says what it knows and stops, never mentions a limit, and with nothing at all offers what it can help with (ranges, a product, a routine).
- **Product cards fill the chat's width** (owner): a reply with cards was capped at 88 % and its row at 340 px, leaving a gap on the right. Now the reply with cards spans the chat, its text keeping the bubble's width; the same on a phone.
- **Checked:** `npm test`, the resolution eval, the probe on the live catalogue. Prompt and layout not seen live; needs the web deploy and `shopify app deploy`.

## « Formulaire de contact » looks like a link (2026-11-02)

Owner: make it look nicer and like a link, with a little chat icon. It was small uppercase text with a bottom border, read as a button. Now a chat-bubble icon, the words in sentence case and underlined in the advisor's accent colour, and a small arrow that moves on hover (`ICONS.chat`, `ICONS.arrow`, `.sa-contact`). **Checked:** `node --check`, `npm test`. Not viewed in a browser; needs `shopify app deploy`.

## The routine's checkout strip says the percentage (2026-11-02)

Owner: show the original price struck through and the « % off » once two or more products are selected. The strip already showed the struck-through total, the discounted total and the discounted « Ajouter » amount, but only when the routine code's percentage is known, which it reads from the synced `promotions` by code. `MAROUTINE20`, created on the live store today, was not synced yet (no row; the nightly or `npm run sync:shopify:promotions` brings it), so the strip showed a plain total; the code was still applied in the cart. The saving line now leads with the percentage: « −20 % · Économie 12,00 € », in all six languages. **Checked:** `node --check`, `npm test`. Not viewed in a browser; needs `shopify app deploy` and the promotions sync.

## The routine banner: lifts Klaviyo's teaser, sans-serif text (2026-11-02)

The banner across the bottom covered Klaviyo's sign-up teaser (bottom left) on the staging theme. While the banner shows, the widgets named by the embed's new setting « Lift above the banner » (CSS selectors, default `[class*="kl-teaser"]`; empty moves nothing) get a bottom margin of the banner's height, also when they arrive after the page (a MutationObserver, disconnected when the banner closes); closing it puts them back. The banner's text is in the body font (sans serif), no longer the heading serif. `advisor.js` 9.3 KB (Theme Check cap 10 KB). **Checked:** `node --check`, schema parses, `npm test`. Not viewed in a browser: Klaviyo's teaser class is from its usual markup, check it on the staging theme; needs `shopify app deploy`.

## Storefront chat switches: on in code, a variable only to turn one off (2026-11-02)

Owner: « can these be switches in code rather than in the env file … dont want to have 1000 of variables ». `STOREFRONT_CHAT_AGENT=llm`, `STOREFRONT_CHAT_PURCHASE_HISTORY=on` and `STOREFRONT_CHAT_ORDER_STATUS=on` are no longer needed: the model answers whenever `OPENAI_API_KEY` is set (`STOREFRONT_CHAT_AGENT=mock` forces demo replies), and purchase history and order status are on unless set to `off`, like `STOREFRONT_CHAT_TOOLS` already was. The guard against spending is the door: `STOREFRONT_CHAT_ALLOWED_SHOPS` (empty allows nobody) and the theme's app embed. **Checked:** `npm test`, `tsc`.

## The advisor moves into the support app; the past-purchase question is removed (2026-11-02)

- **The support app carries the advisor** (owner: « we are going to use the Qiriness Email agent app »). The theme app extension moved from `storefront-app/extensions/` to `extensions/storefront-advisor` (its old `uid` dropped: the CLI issues the support app's on deploy), and the root `shopify.app.toml` gained `[app_proxy]` → `https://qiriness-ap.vercel.app/api/storefront`. The dev store was retired first (`dev-store:remove`: its shop row, 109 products, 3 collections, 12 promotions, 221 chat sessions). `extensions/package.json` keeps `advisor-cart.js` CommonJS for the tests that import it. Reverses DECISIONS.md § the advisor's own app.
- **No past-purchase question in the routine builder** (owner: « it does not really work the way I want it to »): « Construire ma routine autour / Il m'en reste peu / Me concentrer sur ma préoccupation » and the running-low card are gone, in all six languages. Purchase history stays for the repurchase message, `get_past_purchases` and the model's view of purchases.
- **The playbook config's collections** (`data/advisor/qiriness.json`): six handles renamed in Shopify are remapped (22 dead references → 1, the « lotion » step, a catalogue gap); the sample catalogues follow. **Not loaded yet:** `npm run advisor:load`.
- **Checked:** `npm test` 3948/3948 (the removed feature's 11 tests deleted), `tsc`. Not deployed: `shopify app deploy` from the repo root and the web deploy.

## The line under the chat's message bar: an AI, medical questions, the terms (2026-11-02)

Owner: « Conversation avec un IA. Pour toutes questions médicales parler à un professionnel, Voir T&Cs ». Now « Conversation avec une IA. Pour toute question médicale, parlez-en à un professionnel de santé. Voir les CGV », in all six languages, replacing « Conseiller automatisé… ». « Voir les CGV » opens the shop's terms in a new tab: the embed's new setting « Terms page », default `/pages/conditions-generales-de-ventes` (Qiriness's CGV page; the Shopify `/policies/terms-of-service` page is the unedited template), a path on the shop only (`contactHref`'s rule); empty hides the link. **Checked:** locale tests, `node --check`, `npm test`. Not viewed in a browser; needs `shopify app deploy`.

## Storefront Agent → Routines: who the routines were built for (2026-11-02)

A new section after the Overview, « Routines », with one donut per answer of the routine builder over the period's routines: main concern, skin type, age and routine wanted (day / night / both). The four most given answers in colour, the rest as « Autres », « Non demandé » in grey (the eye routine asks no skin type); the legend names each answer with its count and share. Answers are named by the shop's own labels (its Rules tab, from the active advisor knowledge), a code it never labelled shown as the code. The funnel no longer shows « Visites de la boutique » (no source for it).

- **Read by:** `storefront_agent_routine_profile` (migration 09, applied to production 2026-11-02, baseline regenerated), named by `routineProfile` in `agent-dashboard.mjs`.
- **Checked:** PGlite behaviour test (window and shop bounds, a null answer its own row, labels from the active knowledge version only), the labels unit test, `tsc`, `db:check:baseline` identical, `npm test` 3959/3959. **Not viewed in a browser; web not deployed.**

## Storefront Agent → the chatbot's cost beside assisted revenue (2026-11-02)

A new Overview card, « Coût du chatbot (LLM) », right after « CA assisté »: the period's LLM cost against the period before, cost per conversation and, once purchases are tracked, cost per assisted order. In dollars, as the model is billed; no exchange rate is applied, so it is not divided into the euro revenue. Same figure as the Technical section's LLM cost (tokens × `llm-rates.mjs`, an estimate, not the invoice). **Checked:** `tsc`. Not viewed in a browser.

## 👍 / 👎 in the storefront chat: recommendation accuracy (2026-11-02)

The widget asks « Ces conseils vous aident ? » under every reply that recommended products, in all six languages. The rating is stored on the turn (`storefront_agent_turns.feedback`, migration 08) through the signed event route. The dashboard's Recommendation accuracy is now 👍 ÷ ratings, with the count beside it, and is also shown per route. Rule: DECISIONS.md § « Recommendation accuracy is the customer's thumbs ».

- **Routines provided** (asked the same day): a new Overview card with the personalised routines the builder finished in the period (`advisor_routines`), compared with the previous period, plus the share added to the cart and the builder's completion rate (`routine_builder_started` / `_completed` conversations). On the dev store: 41 routines since 2026-10-17, 13 added to the cart.
- **Checked:** PGlite behaviour test (only replies with products count; per route; routines in the window only), turn-id test, the widget locales in six languages, `tsc`. **Not viewed in a browser.** It needs migration 08, the web deploy and `shopify app deploy`.

## Storefront Agent → Dashboard, and the tracking behind it (2026-10-30)

A new sidebar section, « Storefront Agent », with one page, `/storefront-agent`: Overview KPIs, the visit → purchase funnel, sales, quality, technical performance, rule-based vs LLM and performance by intent, over 7/30/90 days or a custom range, each figure against the period before. Rules and reasons: DECISIONS.md § « The dashboard reads turns, not the chat log ».

- **Tracking (migration 07, applied to production 2026-10-30; 707 historical turns backfilled):** `storefront_agent_turns` (one word-free row per turn: route, intent, latency, tokens, tool calls/failures, fallbacks, unanswered, escalated, products shown), `storefront_agent_opens` (one row per panel opening, deduplicated by the widget's id), `orders.advisor_conversation_id` (assisted orders), and the read `storefront_agent_dashboard`.
- **Written by:** the chat service after every reply and every failed turn (`turn-metrics.mjs`); the event route (`chat_opened`); the widget (open beacon; the `_advisor_conversation` cart attribute on every advisor add to cart; the chat reply now carries `conversationId`); the order sync (`customAttributes`, the column written only when present). History: `npm run storefront:backfill-turns` rebuilds turns from the chat log (`turn-backfill.mjs`, marked `backfilled`).
- **Range:** a `90d` preset in `insights-range.mjs`, not drawn on the Insights bar.
- **Roles:** developer and management; closed to contact (revenue).
- **Checked:** `turn-metrics`, `turn-backfill`, `agent-dashboard` (pricing) and order-mapper tests; a PGlite behaviour test of the dashboard function (dedupe of clicks, one order once, pre-chat and cancelled orders excluded, refunds netted); the function run on a local copy of the dev store's real log (707 questions, P50 3.5 s / P95 9.5 s, 513 llm / 191 rules). `tsc` clean. After applying and regenerating the baseline, `npm test` 3955/3955 and `db:check:baseline` identical; the RPC answers on production for 7/30/90 days. **Not viewed in a browser; web not deployed; the widget changes need `shopify app deploy`.** VALIDATION_LOG → Storefront Agent dashboard.

## The advisor speaks six languages: French, English, Italian, German, Dutch and Spanish (2026-10-30)

Owner: the store's five languages plus Spanish, « expandable to more languages … if this requires refactoring existing things then please do ». Rule and reasons: DECISIONS.md § « Six languages, built to take more ».

- **Phase 1, the refactor, with no change in behaviour.**
  - `scripts/lib/i18n/` holds one folder per language (`lexicon.mjs`, moved from `advisory/`; `words.mjs`; `messages.mjs`) and the registry `languages.mjs` (`SUPPORTED`, `languageOf`, `localized`, the fallback chain).
  - Every FR/EN pattern and text table in `routine-flow`, `llm-agent`, `conversation-refs`, `conversation-language`, `knowledge-topics`, `shopping-tools`, `product-resolver`, `product-tools`, `faq-matcher`, `profile-reader`, `order-status`, `purchase-turn`, `repurchase-opening`, `agent` and `ingredients` now reads the packs.
  - The brand labels are read per language (`label_<code>`, `localized`) in `routine-knowledge`, `assemble-routines`, `recommend`, `foundations` and `routine-view`.
  - The widget's two word patterns are generated (`npm run widget:words`, `scripts/build-widget-words.mjs`).
  - Checked: the rebuilt patterns are byte-identical to the old ones; `npm test` 3896/3896; eval:advisory, advisor:score (20/54) and eval:resolution printed exactly the same before and after.
- **Phases 2–4, the four languages.**
  - Italian, German, Dutch and Spanish lexicons, words and messages.
  - Widget locales `it.json`, `de.json`, `nl.json` and `es.json` (every key of the French).
  - The Rules tab's `label_it/de/nl/es` columns (39 rows), imported.
  - The routine settings' questions and buttons, and the config's labels, in the four languages.
  - The model's fallback language is now the storefront's (English for one the chat does not speak), with the formal « you » in each.
  - `norm` keeps « ß » as « ss ».
  - The cart and offer answers use accent-aware word edges.
- **Tests:**
  - `i18n.test.mjs`: every language has every key of the French, the messages take the same arguments, the widget locales are complete, and the widget's generated words are up to date.
  - `languages.test.mjs`, on the real sheet:
    - The advisory parity sentences read the same profile as in English in each language, and each language is recognised.
    - A routine is built from typed answers alone in each language, with that language's routine sentence.
    - The cart question is answered in words in each language.
  - `npm test` 3935/3935; the three evals unchanged.
- **Not yet proven:** a native speaker's review of the Italian, German and Dutch, the owner's review of the Spanish, a dev-store run in each language (VALIDATION_LOG 65). Product names, descriptions and FAQs stay the French catalogue's. Needs `npm run advisor:load` (the settings and config labels) after deploying.

## The advisor: the routine laid out as the owner's prototype; a rounder panel (2026-10-30)

Owner: the prototype `qiriness_chatbot_preview.html`, adapted to our designs, and « rounding the edges of the popup, adding a slight shadow, rounding the input box, making it slightly taller ». Rule and reasons: DECISIONS.md § « The routine laid out as the prototype ».

- `advisor-panel.js`: `RoutineView` rewritten. It has an « En un coup d'œil » column (both moments as numbered steps, each one that moment's tick), each product once (essentials as full cards, the rest under « Compléter mon rituel »), and a checkout strip. The selection, discount and cart helpers are unchanged. `advisor.css`: the routine section rewritten; the panel, composer, send button and cards modernised. 20 new FR/EN strings in the locales and `advisor-embed.liquid`; `morning_text`, `evening_text`, `read_more` and `read_less` are no longer used and were removed.
- Owner's first test, same day: ticks are now per product (`routineFreshRemoved`, `routineRemoved` by product id). « Compléter ma routine » had ticked the evening's eye cream and lotion but not their morning rows. Cleansers and make-up removers are labelled « Nettoyer » (`stage_cleanse`). The composer is less round and has no black focus box. The send arrow is visible (it was dark on dark). The panel is 440 px wide and reaches up to just under the shop's header (`--sa-top`). The owner's sequence was re-run in jsdom: complete the evening, tick the eye cream from the evening row, untick it from the morning row, add the lotion from its card, take the evening out. Both moments agreed at every step.
- Second round, same day:
  - A shorter checkout strip.
  - On a product page, a card in the header with the product's picture, name and the chosen variant's price (`ViewingCard`; `productJson` now shared with the routine images).
  - The owner's typography table: Cormorant Garamond and DM Sans, set as theme settings (`font_heading`, `font_body`, `fonts_url`). The loader (`advisor.js`, now 8.6 KB) loads the stylesheet only when the advisor shows.
  - New string `advisor.viewing` (FR/EN).
  - Checked in jsdom: the card on a product page, its price following a variant changed on the page, and the routine still drawn with the new footer.
- Checked in jsdom with the real panel code on two real routines from the Qiriness sheet (wrinkles, dry skin; day, then day and night). Checked: the ticks shared between a card and its rows, the minimum and saving appearing at 3 products, « Déjà le matin », evening-only products waiting for « Compléter ma routine », the details, and the choice persisted. `routine-view.test.mjs` 9/9. Not yet seen in a browser (VALIDATION_LOG 64).

## The advisor: asked to add, the chat asks to confirm; « ajouter svp » is a yes (2026-10-29)

Owner: « the agent should check do you want to add this product to the cart and then the customer can confirm yes or no or say it »; « ajouter svp » under the routine's cart question got « je ne peux pas ajouter directement ». Rule and reasons: DECISIONS.md § « Asked to add, the chat asks to confirm ».

- `routine-flow.mjs`: `asksToAdd`, `askToAdd`; `cartAnswer` takes add-words as a yes and refusals as a no. `llm-agent.mjs`: the request is a code turn (`model_skipped: 'cart_ask'`) on the product named, the last card, the routine just shown or the page's product.
- Tests in `conversation-guards.test.mjs` (2, FR and EN): the question, then « Oui » by button and in words, « Je cherche encore »; the yes / no words; requests and non-requests. `npm test` 3890/3890; eval:advisory 43/49, advisor:score 20/54, eval:resolution 122/123, unchanged. Server-side only.

## The advisor: an exfoliant can be asked for; « une masque » is a mask (2026-10-29)

Owner: « products suggested but not given » (« une masque exfoliant … peau grasse … imperfections » got the Lotion Tonique, and two masks named in the text only). Rule and reasons: DECISIONS.md § « An exfoliant can be asked for ».

- `qiriness.json`: an `exfoliant` slot, so the type can be asked for; `DESIRED_TYPE.exfoliant` (`foundations.mjs`); `desired.exfoliant` in the FR and EN lexicons, read before the mask; the FR mask with any article.
- Test in `areas.test.mjs` on the real sheet, FR and EN: the Gommage Grains Wrap Exfolys au Riz first, every product an exfoliant; a mask still a mask; "my skin peels" no type; a gommage already used no request. `npm test` 3888/3888; eval:advisory 43/49, advisor:score 20/54, eval:resolution 122/123, unchanged. Needs `npm run advisor:load`.

## The advisor: a signed-in customer opening the chat hears about their favourite product, if it is due (2026-10-29)

Owner's design: logged in → products in the repurchase window → the favourite → a message after the greeting. Rule and reasons: DECISIONS.md § « A signed-in customer opening the chat ».

- `repurchase-opening.mjs`: the window (from the interval less the larger of 20 % and 14 days, to 50 % of the interval after it) and the favourite (type order, then bought most, most recent, dearer), from `repurchase_opening` in the routine settings (passed through by `assemble-routines.mjs`). FR/EN sentence.
- `agent.opening()` (`llm-agent.mjs`): no model call; the card from the catalogue. `handleStorefrontOpening` (`storefront-chat-service.ts`) opens a session only when there is a message. New route `POST /api/storefront/opening` (proxy `/apps/storefront-advisor/opening`), public to the middleware like `/chat`, 204 when there is nothing.
- Widget (`advisor-panel.js`): asked on page load for a signed-in customer with an empty chat, once per tab, so it is there when the chat opens (it took 3 s on opening); not again for 30 days once seen (`localStorage`, no request); the starter buttons hidden under it; `**bold**` rendered in the advisor's bubbles.
- Same day, owner's words: « Nous avons remarqué que vous aviez déjà apprécié « X ». Cela fait maintenant **N jours**… Souhaitez-vous en reprendre ? », the cart question's buttons, and « On a même une promo de 20 % sur ce produit en ce moment » for an automatic offer on it (reward only, never named; `openingPromotion`). `/opening` writes nothing: the first answer carries `opening: true` and the server stores the message then, with the product pending in the cart question.
- `MERCHANT_DATA_USE_DISCLOSURE.md` names the new use.
- Tests: `repurchase-opening.test.mjs` (7, on the real sheet and settings). `npm test` 3887/3887, `tsc` clean. **Not deployed:** needs `npm run advisor:load`, a theme/extension deploy, and `STOREFRONT_CHAT_PURCHASE_HISTORY=on` (VALIDATION_LOG § 63).

## The advisor: an accessory or a device only when asked for (2026-10-29)

Owner: « Agent should not propose accessories unless explicitly asked » (« products under 40 pounds » got the Gua Sha Quartz Rose). Rule and reasons: DECISIONS.md § « An accessory or a device only when asked for ».

- `search_products` skips accessories and devices (`isAccessory`, `product-knowledge.mjs`) unless the message asks for one (`asksForAccessory`, FR/EN lexicons), names it, or is sent from its page; the cards drop them too (`llm-agent.mjs`, `withheld`).
- The engine: the treat is never an accessory; the roller is no longer added after the eye care for puffiness (`foundations.mjs`).
- Tests: `accessories.test.mjs` (5, on the real sheet; the « under 40 » one fails on the code before the change), `areas.test.mjs` puffiness test updated. `npm test` 3880/3880; eval:advisory 43/49, advisor:score 20/54 and eval:resolution 122/123, each identical to before the change. **Not on the dev store yet** (server-side only, no theme deploy).

## Ticket header, composer and filters follow the marks (2026-10-28)

- **Header:** no chip for what a status icon already says (the level, « awaiting human », « awaiting customer », a forward). L1/L2 get a teal robot icon (« The agent can handle it »), on the cards and the rail too.
- **Composer:** « Reply to customer » is tinted teal like our messages, as the note is amber and the forward purple.
- **Toolbar:** Level, Category, Sender and Sort are one rounded menu (`FilterMenu.tsx`). Level and Category show the cards' icons and colours, with open-ticket counts.
- **Proven so far:** `tsc`, lint and the full suite. Not checked in a browser.

## Forwarding a ticket to colleagues, and mail that never left the company (2026-10-28)

- **« Transférer »**, the composer's third mode, purple:
  - Recipients: team members, internal forwarding destinations, or a typed internal address. External addresses are refused on the server.
  - An optional note.
  - The whole thread travels:
    - Graph `createForward` on the latest customer message, so it stays in the same conversation.
    - The note and a dated transcript of every message sit above the quoted original.
    - Every message's files are added; any over about 3 MB is listed by name instead.
  - Afterwards, a popup offers to snooze until the colleague replies (« Pas maintenant » / « Choisir une date »).
  - In the conversation: a purple card from the moment it is queued, its Sent Items copy folded inside it, and « Retry » on a failure.
  - The queue's forward icon and the Forwarded tab include manual forwards.
  - Why: `docs/decisions/forwarding.md` § Manual forwards.
- **Fix, worker:** a message of ours sent only to colleagues no longer counts as an answer to the customer.
  - The new column `ticket_messages.internal_only` is set at ingestion.
  - Every reader below now skips such mail:
    - the fold (no draft staled, no « waiting for customer » snooze, no fold to resolved);
    - `answeredSince`;
    - `caseReplyTarget`;
    - the pre-send « already answered » check;
    - `after_first_reply`;
    - the waiting-time views.
  - This also covers the automatic pass's forwards to internal destinations, and forwards made from Outlook.
- **Earlier messages fold at the customer's latest message,** not the latest inbound, so a colleague's reply never hides the customer's mail.
- **Migration `06_manual_forwards.sql`:**
  - `ticket_messages.internal_only`;
  - `ticket_manual_forwards`;
  - the two message-count views;
  - `dashboard_team()` returns `email`.
- **Proven so far:** unit tests for the guards (fold, drafting, reply target, pre-send) and the forward runner (sent, held, never sent twice, half-built draft rebuilt, file over the limit listed); `tsc` and lint clean; migration applied to production 2026-10-28, baseline regenerated, `--production` check identical, full suite 3875/3875.
- **Not yet done:**
  - The worker is not yet redeployed.
  - No live forward has been sent.
  - Whether `createForward` keeps the conversation id is still unverified on the real mailbox.

## Assigning tickets (2026-10-28)

- **Who:** every active dashboard account, read from Supabase Auth by `dashboard_team()`. That is a database function, so the web app never holds the secret key.
- **How:** the header's assignee chip is a menu, with « Assign to me » beside it. Cards show the assignee's initials. The queue header has a **Mine / Unassigned / All** switch (`?assignee=`, default All) that filters every ticket tab. The current assignment also appears as a case event in the conversation.
- **Rules agreed with the owner:**
  - Assignment is manual only.
  - It is kept through close and reopen.
  - Only an active account can be assigned; the server checks again on save.

  Why: `docs/decisions/tickets-dashboard.md` § Assignment. This reverses « assignee: left out by decision » in `human-overrides.md`.
- **Migration `05_ticket_assignment.sql`:**
  - `tickets.assigned_to` / `assigned_at` / `assigned_by`.
  - `ticket_assignments`, the append-only history.
  - `dashboard_team()`.
  - `ticket_queue` gains `assigned_to` and `assigned_at`.
  - `PUT /api/tickets/[id]/assignee`.
- **Proven so far:** `tsc` and lint are clean, the i18n tests pass, and the migration applies on top of the baseline (PGlite).

## Ticket workspace redesign; ticket numbers and internal notes (2026-10-28)

- **Layout.** `/tickets` is now two panes and a sheet: the queue and the ticket. The ticket panel opens from the header at every width (X, scrim or Escape closes it). **Focus** hides the queue and the panel. The view tabs and filters are unchanged. Why: `docs/decisions/tickets-dashboard.md` § The ticket workspace is two panes and a sheet.
- **Queue** (`TicketQueue.tsx`):
  - Rounded cards, with a category-coloured edge.
  - A red/amber/green priority dot replaces the score. The score still sorts the list.
  - `T-<n>` and the order number on each card.
  - Status icons: needs a human, waiting for the customer, forwarded, snoozed, linked threads, VIP.
  - Opening a ticket collapses the queue to a rail of initials.
  - Search also finds ticket numbers.
- **Header** (`TicketHeader.tsx`):
  - Ticket number, subject, name · email · last message · waiting since · order.
  - Chips: category, priority, level, state, team, « Edited ».
  - A **context strip** (`web/lib/ticket-context-strip.ts`, 7 tests): the next action, how approving leaves, the order/parcel facts per category, and the references gathered across the thread.
- **Conversation:**
  - Messages as cards, with our own replies tinted.
  - Internal notes and key case events, on the same clock as the messages.
  - Everything before the latest inbound message is folded.
  - A new **Internal notes** tab.
- **Composer:**
  - **Reply to customer | Internal note** switch.
  - To line showing the reply language, red on a mismatch.
  - Blocking problems on one red line each; everything else folded into « N things to check ».
- **Migration `04_ticket_numbers_and_notes.sql`:**
  - `tickets.ticket_number`, per shop, from `shop_ticket_counters` through an insert trigger, with existing tickets numbered oldest first.
  - `ticket_notes`.
  - `ticket_queue` gains `ticket_number` and `language`.
  - `GET/POST /api/tickets/[id]/notes`, `DELETE …/notes/[noteId]` (`ticket-notes-service.ts`).
- **Proven so far:**
  - `tsc` and lint are clean.
  - The new strip tests and the i18n tests pass.
  - The migration applies on top of the baseline (PGlite).
- **Not yet done:**
  - The migration is **not applied to the database**. Until it is, the queue read asks the view for `ticket_number` and fails, and two schema tests fail (`T.TICKET_NOTES`, the `ticketQueue` projection).
  - Not yet looked at in a browser.

## Fix: Settings → Integrations showed the previous shop after a switch (2026-10-27)

Reported live: report and stock-alert settings and social connections looked the same on both shops. The database was right. Barbara Gould has its own Klaviyo key (…6f52, a different Klaviyo account: Placed Order metric `TWGYic` against Qiriness's `RfDXKz`), its own stock-alert sender, and no Meta connection. The cards are client components that copy their first values into state, and the router keeps them when only `?shop=` changes, so they kept showing the first shop's values. A Save would have written those values to the shop then on screen. `Integrations` is now keyed by shop, and so is the Insights Connections dialog. Insights panels were already keyed by shop (`periodKey`).

**Second fix the same day.** Still seen live after the first: Meta showed as connected on Barbara Gould, and Qiriness showed « not synced » until the page was left and reopened. The key sat on `Integrations`, a server component, and did not reach the client cards. Each card (`KlaviyoKeyCard`, `MailSettingsCard`, `SocialProviderCards`, also in the dialog) now carries its own shop key. `web/lib/settings-cards-keyed-by-shop.test.mjs` fails on the previous version and guards it.

## Fewer dashboard REST requests: marketplaces and the VIP rule kept per shop; Barbara Gould's mark (2026-10-27)

- **Measured first** (pg_stat_statements, 11:14 → 13:39, two people on the dashboard): about 1,360 REST requests an hour, against 27 an hour overnight now that the worker is on the direct connection. The dashboard is now nearly all the log ingest. `sales_channels` was 16% of it: it was re-read on almost every request, and twice per page for the desk shop, once with no id and once by id. The VIP rule was 4%. Barbara Gould itself adds little: its worker and nightly reads go over the direct connection.
- `web/lib/server/remembered.ts`: a per-shop read kept 5 minutes per server instance, the pattern `getShopByDomain` already used, with no failure remembered.
  - `getMarketplaces` is keyed by shop id, so the two call styles share one read. Setup → Sales channels saves forget it.
  - `getVipRule` (`vip-rule-cache.ts`) replaces `loadVipRule` in Orders, Sales, Customers and the open orders. Saving or clearing the rule forgets it.
  - Another Vercel instance can show the old list or rule for up to 5 minutes after a save.
- Barbara Gould's mark at `web/public/brand/shops/gurkk8-er.png` (the owner's faviconBG.png). The browser tab icon follows the shop on screen.
- To re-measure: `node scripts/.tmp-egress-diff.mjs tmp-egress/snap-2026-10-27-pm.json --by=calls` after a working day.

## Stock alert, per-shop mail recipients, critical redefined, Fulfilment watchlist (2026-10-27)

Why: DECISIONS → Insights § The stock alert, § Stock is now….
- **Critical is under 14 days of cover or under 40 units** (`inventoryStatus`); `low` is gone. The risk order's "very low" floor is 40 (was 20 earlier the same day). The Overview signal says "critical" instead of "under a week of cover".
- **Fulfilment card = watchlist:** every product out of stock or critical, then the next 10 most at risk, even if fine (`getInventoryWatchlist`, status `ok`). Qiriness on 2026-10-27: 3 out, 2 critical (Gua Sha 19 units, bathrobe 17), then 10 « ok ». Barbara Gould: 0 at risk, 10 shown.
- **Stock alert** (`agent/src/reports/stock-alert-mail.mjs`, `scripts/lib/stock-alert.mjs`). Once per shop after each product sync, it mails an .xlsx of every product out of stock or critical when one is newly so. It is recorded in the new `stock_alerts` table; the first check is a silent baseline. `scripts/lib/xlsx-writer.mjs` writes the file with no dependency.
- **Settings → Integrations:** « Monthly sales report » and « Stock alert » cards (`MailSettingsCard`): sent from, and sent to as roles and/or any addresses, per shop (`PUT /api/settings/integrations/mail`, closed to contact). `scripts/lib/shop-mail-settings.mjs` replaces `report-sender.mjs`.
- **Monthly report recipients** now come from `shops.report_recipients` (default: the management role), not `SALES_REPORT_ROLES` / `SALES_REPORT_EXTRA_RECIPIENTS`.
- Migration `03_shop_mail_settings_stock_alerts.sql` applied to production 2026-10-27; baseline regenerated, identical to production. Tests: stock-alert, stock-alert-mail, xlsx-writer, shop-mail-settings and the new status rules; all 3,855 pass.

## Stock exceptions ranked by risk; Fulfilment's card is the 15 most at risk, at the bottom (2026-10-27)

- `rankInventoryByRisk` (`scripts/lib/sales-overview.mjs`): out of stock (best sellers first), then under 20 units, then lowest cover. Applied in `getInventoryExceptions`, so Overview, Fulfilment and the report share it. It replaces the SQL's order, which put a 3-day cover on 120 units ahead of 15 units at 4 days. Why: DECISIONS → Insights § Stock is now….
- Fulfilment: the inventory card moved from third to last, retitled « Most at-risk products », capped at 15, with a line saying how many there are in all.
- Test in `sales-overview.test.mjs`. Qiriness on 2026-10-27 had 5 exceptions: 3 out of stock, then the Gua Sha at 19 units and the bathrobe at 17.
- Also: migration `02_shop_report_sender.sql` applied to production, baseline regenerated (identical to production), and both shops' `report_sender` set to the Qiriness contact mailbox.

## Connections are per shop, the shop switcher moves to the sidebar, and each shop gets its own monthly report (2026-10-27)

Owner: "make sure that when connections or integrations are made that they are shop specific, this is very very important". Why: DECISIONS → Insights § Connections belong to one shop, § The shop is picked in the sidebar, § The report is mailed on the 1st….
- **Integrations name their shop.** Every `/api/settings/integrations/*` route requires `?shop=` (`web/lib/server/integration-shop.ts`, 400 otherwise). Klaviyo and social services take the shop explicitly, with no desk fallback. The OAuth state carries the shop signed, and the callback connects that shop and lands on it.
  - **Fixed:** the Insights Social → Connections dialog showed the selected shop but connected, synced and disconnected the desk shop.
- **One account counts for one shop** (`scripts/lib/social-account-claims.mjs`). A newly discovered account that another shop tracks arrives switched off, and switching it on is refused (409). Qiriness's Meta login already lists Barbara Gould's ad account. TikTok follows the same rule.
- **The worker serves every dashboard shop's `sync_social` jobs** (its own queue per shop; the `LISTEN` wake filters on all their ids). Before, a Barbara Gould « Sync now » would have waited for the nightly.
- **Monthly report per shop.** One report per `DASHBOARD_SHOPS` shop, built with `?shop=`, recorded per shop, to the same recipients.
  - Each is sent from the shop's own address, `shops.report_sender` (migration `02_shop_report_sender.sql`), set on Settings → Integrations under « Monthly sales report ». Applied to production on 2026-10-27, and both shops set to the Qiriness contact mailbox. A shop with none is skipped (`sales_report.no_sender`). There is no env fallback: the owner wants it on the shop and editable.
  - The file is named after the shop: `barbara-gould-sales-report-2026-09.html`, for the download and the attachment alike. It was the literal `qiriness-` for every shop.
  - Graph `sendMail` takes `from`.
  - `/api/reports/sales` answers 404 for a shop it does not serve.
  - `npm run report:sales:test -- --shop=<slug>` test-sends one shop's report.
- **Shop switcher in the sidebar** (`components/app-shell/ShopMenu.tsx`, `web/lib/shop-switch.mjs`), with each shop's logo (`/brand/shops/<slug>.png`, else its initial). The Insights title's `ShopSwitcher` was removed.
  - With another shop on screen, the nav lists only Insights and Settings, and Settings hides Agent settings and Dev info.
  - The middleware gives `/settings` a `?shop=` like Insights.
- Tests: `shop-switch.test.mjs`, `social-account-claims.test.mjs`, `agent/src/config.test.mjs`, report and job-waker cases. All 3,846 tests pass; web `tsc`, lint and `next build` are clean. **Not run against production:** nothing connected for Barbara Gould yet, no report sent (VALIDATION_LOG → Per-shop connections, report and sidebar).

## Insights serves several shops: a switcher, the shop in the address, per-shop caches and a nightly per shop (2026-10-26)

Barbara Gould joins Qiriness in the same database and deployment, for Insights only. Both are Lap Groupe shops, reached with the same Shopify app. This replaces the separate-project plan of 2026-10-12. Why: DECISIONS → Insights § Several shops, one dashboard.
- `scripts/lib/dashboard-shops.mjs`: `DASHBOARD_SHOPS` (store domains, in switcher order). `SHOPIFY_STORE_DOMAIN` is the support desk's shop and is always served. Unset changes nothing.
- **Shop in the address.**
  - The middleware gives every `/insights/*` page a `?shop=`: the one last looked at (cookie `insights_shop`), else the first.
  - Tabs carry it, and the panel key includes it.
  - Panel API calls carry it (`useInsightsFrame().api`). The server reads it (`request-shop.ts`) and falls back to the desk shop.
- **Server.**
  - `getShopByDomain`, remembered per shop; `getShop()` stays the desk's.
  - `InsightsContext` gains `shopDomain`, `shopSlug` and `supportDesk`.
  - Marketplaces, admin order links and the sales and social reports follow the shop.
  - Insights social reads and writes (bands, tags, manual metrics and audience, engagement basis), the VIP rule and the segment finder take the request's shop.
- **ShopifyQL per shop.** It was cached by query text alone, so two shops would have shared answers. It is now keyed by shop and query, with a client, queue and throttle gate per shop.
- **UI.**
  - `ShopSwitcher` sits beside the Insights title, only with two or more shops.
  - A shop without the desk has no Support or AI agent tab (`DESK_ONLY_PANELS`), and a link to one opens Overview.
  - The selected shop's `ShopProvider` wraps the frame, so the platform filter follows it.
- **Webhooks.** An order is re-read with the client of the shop that sent it. A shop not on the list is answered `unknown_shop`.
- **Nightly.** One run per shop from the `DASHBOARD_SHOPS` repository variable, one after another. A shop's failure doesn't stop the next, and the run ends red if any failed.
- **Tests.** `dashboard-shops.test.mjs` (5). `shop-scoped-reads.test.mjs` (5): every cached `callRpc` names its shop, every ShopifyQL call is asked on `ctx.shopDomain`, and the cache is keyed by shop. npm test 3839/3839, agent 2161/2161; web tsc and lint clean.
- **Not seen yet.**
  - Barbara Gould's store domain and the app's install on it.
  - Its first nightly, and the switcher in a browser.
  - A webhook from its store.
  - VALIDATION_LOG → Barbara Gould in Insights.
- **Not built.**
  - Connecting Klaviyo or Meta for a second shop: Settings is the desk shop's.
  - Per-person shop access: every role sees every shop, the owner's choice.
  - A per-shop logo.
- **Removed.** The « Switch shop » link menu (`SHOP_LINKS`, `scripts/lib/shop-links.mjs` and its 6 tests, the user-menu section). On localhost it sent a click on Barbara Gould to the empty separate deployment. A leftover `SHOP_LINKS` is now ignored.

## Insights: a time-frame switch shows at once; other tabs prefetch after it, one at a time (2026-10-26)

Measured on a production build against production, from an empty cache. 1 year took 18 s, though Overview's own reads took 0.9 s: every range click prefetched all seven other panels at once (Sales 9 s, Marketing 10 s, Fulfilment 14 s), and the switch waited for Overview's Shopify cards. Why: DECISIONS → Page speed § A period switch shows at once.
- `InsightsPage`: the panel is keyed by shop, period and platform, so a switch lands with the database figures and each Shopify card fills in on its own.
- `InsightsNav`: the other tabs are prefetched 3 s after the panel arrives, one every 2 s, and on hover.
- `FilterBar`: a preset is prefetched on hover, and Next keeps it 5 minutes.
- `order-ticket-marks.ts`: Fulfilment's ticket rings are shared for 60 s (`tickets` tag). They were 3.4–6 s of every Fulfilment render.
- **Proven:** the "before" timings (owner's clicks against the server log); web tsc and lint clean.
- **Not yet proven:** the "after" click-through and the deployed dashboard.

## The worker and the nightly read and write over a direct connection; jobs wake the worker by LISTEN (2026-10-26)

Log ingest was ~50 MB/day against a 1 GB cycle to 2026-11-15 (0.6 GB used). Measured: 26.2k PostgREST requests a day at ≈1.6 kB of log each. Timed polls were ~8.6k, the 15 s job check ~5.6k, the nightly's customer pages ~1.2k. Postgres's own logging is not a factor. With `SUPABASE_DB_TRANSPORT=pg` and `WORKER_DB_URL`, the nine REST helpers run as SQL over a pooled session connection (`scripts/lib/supabase-pg-transport.mjs`, `supabase-pg-sql.mjs`). The callers did not change, and the dashboard stays on REST.
- Results are Postgres's JSON (`json_agg`), as PostgREST returns them; the 1000-row cap is kept; grammar it does not know throws.
- TLS is verified against the pinned Supabase Root 2021 CA (`scripts/lib/certs/`).
- REST is the fallback if the first connection fails (`db.transport_fallback`).
- New role `qiriness_worker` (migration `direct_worker_connection`, applied, baseline regenerated, `db:check:baseline -- --production` identical): `noinherit`, logs in acting as `service_role` (the owner's choice: today's access), 8 s timeouts. Password from `scripts/set-worker-db-password.mjs`, sent as a SCRAM verifier and written to `.env.local` only. The generator learnt the role (`schema-catalog.mjs`; `search_path` unquoted) and `00_baseline.test.mjs` pins it.
- Trigger `mail_jobs_notify`: `pg_notify` when a job becomes queued. On PGlite it rings on enqueue, dedupe and failure back-off; it is silent on a claim and on a rolled-back enqueue.
- `agent/src/lib/job-waker.mjs`: the worker LISTENs, sleeps until `nextDueAt` (`mail-job-record.mjs`: the earliest queued job or lease expiry), re-reads it on every ring or reconnect and at least every 5 min, and falls back to `hasDue` every `JOB_CHECK_INTERVAL_MS` when not listening. A job due before the last poll waits the old interval instead of looping.
- Nightly workflow: `SUPABASE_DB_TRANSPORT=pg` plus the `WORKER_DB_URL` secret; without the secret it stays on REST.

**Proven, sealed, against production:**
- a REST-mode worker poll's **227 reads** (one RPC among them) were also run as SQL: **227 identical**;
- a pg-mode poll made **0 REST requests, 313 queries, 0 errors**, every query rolled back;
- a nightly capped at 20 rows per stage, in one rolled-back transaction: **132 queries, 0 errors, 0 REST**;
- a direct-mode script exits 1 ms after its last query;
- the role logs in through the pooler as `qiriness_worker`, acting as `service_role`.

Tests: `supabase-pg-sql.test.mjs` (15, on PGlite: JSON shapes, every operator in use, upsert, update, delete, RPC kinds, refusals, quoting), `job-waker.test.mjs` (10), `00_baseline.test.mjs` (the role). npm test 3829/3829, agent 2161/2161.

**Not yet seen:** the deployed worker and nightly on the new connection, and the next day's log ingest. Needs `WORKER_DB_URL` + `SUPABASE_DB_TRANSPORT=pg` on Render and `WORKER_DB_URL` as a GitHub secret (VALIDATION_LOG → Direct connection). Expected ~50 → ~19 MB/day; egress does not change.

## The storefront chat reads the policies switched on for it, « Gamme Qiriness » included (2026-10-20)

« Parle moi de la gamme temps sublime » → « je ne peux pas vous en dire davantage »: the new range policy was out of `get_policy`'s reach. Migration 99 adds `company_policies.storefront` (off by default; on for the eleven policies the chat already read), applied to production, baseline regenerated (`db:check:baseline -- --production` identical). Agent setup → Policies gains the « Chat boutique » switch (`PolicyLibrary.tsx`, `/api/company-policies`, `company-policy-service.ts`, `company-policies.mjs`, messages FR/EN). The chat reads only switched-on policies, now with their purpose (`knowledge-repository.mjs`); each one no topic binds is a `get_policy` topic by key, listed with its purpose (`knowledge-topics.mjs` `ownPolicies`, `knowledge-tools.mjs`), returned whole under 6,000 characters; a prompt rule fetches one before « cannot tell you more » (`system-prompt.mjs`). « Gamme Qiriness » switched on; the support agent's five case policies and the inactive « Notre Marque » stay off. Tests: `knowledge.test.mjs` (the topic, its purpose, whole passages; a range question in FR and EN fetches it; the repository's filter), `company-policies.test.mjs` (the switch). npm test 3803/3803; `eval:storefront-knowledge` 15/15 live; the real policy returns 11 passages, Temps Sublime's text included; web tsc clean. Not seen in the dashboard or on the dev store.

## The routine cards: the serum and the cream ticked first, an unticked card greyed (2026-10-19)

Owner: all four steps show, only the serum and the cream ticked in the morning, the eye serum and the cream in the evening; an unticked card greys like the moment not chosen and ungreys when ticked. New setting `preselected` (`qiriness-routine-settings.json`, by step number, per main concern or `default`), passed by `assemble-routines.mjs`; `foundations.mjs` marks the other steps `preselected: false` (moments and the routine's steps, the evening's ticks counting with « jour et nuit »); `routine-view.mjs` carries it; `llm-agent.mjs` leaves those steps out of the chat's cart question and `routineCart`. Widget (`advisor-panel.js`, `advisor.css`): ticks per moment and product, seeded from `preselected` on a new routine; `sa-rcard--off` at 0.5 opacity; « déjà dans votre routine du matin » only while the morning's card is ticked; the evening's « N soins » note follows the ticks. Tests: `areas.test.mjs` (real sheet: day, both, the eye routine) and `routine-view.test.mjs` (the agent: four cards, two ticked, the cart question holds those two). The panel's tick logic replayed in node (day, « Compléter », both, an old saved choice); not seen in a browser. npm test 3799/3799; eval:resolution 123/123, eval:advisory 43/49, advisor:score 20/54 unchanged; `advisor:load --dry-run` clean. Needs `npm run advisor:load` and `shopify app deploy`.

## The advisor: an eye care before the roller for « poches » (2026-10-19)

Owner: « autre category should not be prioritised over an actual soin ». « J'ai les poches sous les yeux » got the Roller Yeux alone. The roller's type in the knowledge spreadsheet is now « Accessoire » (one cell, G93, edited in the workbook's XML so nothing else changed; `npm run advisor:import` re-wrote the JSON, one line). `foundations.mjs`: when nothing is made for an eye concern, the single eye product is the Routines tab's eye step choice (no range known: the Sérum Élixir Regard Éclat), and the accessory for that concern comes second. The v4 test « poches → the roller » is now this rule (`areas.test.mjs`, FR and EN); « taches autour des yeux » still gets none. npm test 3798/3798; eval:resolution 123/123, eval:advisory 43/49 and advisor:score 20/54, all unchanged; `advisor:load --dry-run` clean. Needs `npm run advisor:load`.

## The advisor: redness and irritation give the blemish routine for a sensitive skin (2026-10-19)

Owner: « rougeur, irritation should trigger imperfections as well as peaux sensibles ». « J'ai des rougeurs persistantes sur les joues » had been asked for another concern, with no advice. New setting `concern_also` (`qiriness-routine-settings.json`, passed through by `assemble-routines.mjs`, read in `foundations.mjs`): « rougeurs » and « irritation » also count as `blemishes`, the main concern, and keep the sensitive skin. « Irritation » is a new lexicon concern (FR/EN), in `qiriness.json`'s vocabulary and mapped to `reactivity`. Test in `areas.test.mjs`, on the real sheet, FR and EN: the B routine, nothing « Déconseillé », gentler than the plain blemish routine; « peau sensible » alone unchanged. npm test 3798/3798; eval:resolution 123/123, eval:advisory 43/49 and advisor:score 20/54, all unchanged. Needs `npm run advisor:load`.

## The advisor: a profile button is never a product name; « moins » is not « mains » (2026-10-19)

On the dev store the builder's « Moins de 25 ans » button came back with « Coffret | Crème | Masque » in place of the moment question. The resolver had typo-corrected « moins » to « mains » and asked which hand product. That « which one? » blocked the builder's own question, and its buttons replaced « Jour | Soir | Les deux » (trace of 2026-10-19 20:37, product ids resolved in the DB). Now a profile chip skips the resolver (`llm-agent.mjs`), and « moins », « plus » and « less » are never typo-corrected (`COMMON_WORDS`, `conversation-refs.mjs`). Tests: `product-resolver.test.mjs` and `conversation-guards.test.mjs`, one each, both failing before the fix. npm test 3797/3797; eval:resolution 123/123, eval:advisory 43/49 and advisor:score 20/54, all unchanged.

## The advisor, owner's notes v4: the offer waits, caution turns, the hands and body, the eyes, the contact form (2026-10-19)

Owner: 21 conversations tested on the dev store (`data/advisor/qiriness-advisor-conversation-notes-v4.xlsx`). Rules and reasons: DECISIONS.md § « The owner's notes v4 ».

- **The routine offer waits** while the engine asks its question (`followUpFor` `engineAsks`) and when the model's reply ends with a question (`endsWithQuestion`); it comes on a later turn. **No offer** after customer service, a doctor or a pharmacist (`PROFESSIONAL_WORDS`), after `no_match`, or under hand, lip, foot or body products.
- **Caution turns** (lexicon `caution`, FR/EN: a treatment they are on, a mole, an allergy, a burn, a reaction, pregnancy…): no forced card, no model card unless asked to see it, no offer, no treat, no buttons, no profile-reader call; the model gets a CAUTION note and no ADVICE.
- **Concern buttons only under the concern question** (`asksConcern`): otherwise dropped and not counted as asked.
- **Hands, lips, feet, body:** read by the lexicons (« main » only after an article; « le dos des mains »; « sèches », « gercées », "chapped" there are dryness); the engine's `areaChoice` gives up to three of that area's products, daily care first; `area_fallback` in the routine settings (the face's product for dry hands or lips); a body « rituel » does not open the builder, and the builder ignores a body area.
- **Eyes:** `questions.eye_concern_buttons` (Cernes, Poches, Rides du contour des yeux, Déshydratation) when the eyes are asked about; a face button pressed then records its eye version (`eyeConcernOf`); a face concern asked about the eyes gets eye products, none is said, never the face's; a concern the reader only guessed asks the eye question.
- **Post-acne marks are dark spots** (FR/EN), so the Éclat Parfait products come; « boutons » alone stays blemishes. **« ma crème »** reads as a cream; **a type asked for with the concern still open** gets three examples, one per range (`type_examples`).
- **Contact:** the prompt forbids saying the chat reaches customer service; an order question sent to the form gets « N'oubliez pas d'indiquer votre numéro de commande dans le formulaire. » / "Don't forget to include your order number in the form." from the code. **Brand questions** are answered from the shop's description only, never with products.
- **Measured:** `npm test` 3795/3795 (23 new: `areas.test.mjs` on the real sheet, `conversation-guards.test.mjs`); eval:advisory 43/49, advisor:score 20/54 and eval:resolution 123/123, each identical to before the change. The notes replayed through the engine on the dev store's catalogue: the hand cream, the lip balm, the body cream / milk / oil, the roller, the eye creams, the Éclat Parfait products; spots on the hands: nothing. Live model (`advisor:try-batch -- --only v4_`, 12 situations × FR/EN; `--only` now takes a prefix): 22/24 on the first run, the misses fixed (a guessed eye concern fell back to face products; product chips under the acne-treatment answer; « what would you like to address? » not read as the concern question). The whole batch: 46/50. Of the misses, `single_then_cart` fails the same way on the committed code (no treat after « Non merci » when no concern is known, the treat rule of 2026-10-17), `compare.fr` was model variance, and `v4_eye_contour.en` was fixed after (3/3 since; the bench's routines got the same `eye_concern_buttons`). **Not on the dev store yet**; the settings need `npm run advisor:load` (VALIDATION_LOG § 62).

## Egress and log ingest: idle polls back off, stamp reads use the index (2026-10-17)

Owner: « 110 mB egress for the 17th … Log ingest 84 mb today and 164 mb yesterday, this is still too high ».

- **Measured** (`pg_stat_statements` over 28.2 h, all earlier egress fixes on `main`): ~105k PostgREST requests a day, almost all returning 1 row. An idle poll made ~57 of them every ~65 s (~75k/day), and the due-job check every 5 s made ~15.5k. Log ingest tracks the request count (~1.5 kB a request).
- **Idle polls back off** (`agent/src/lib/poll-wait.mjs`): 60 s doubling to 10 min while no gated table moves, back to 60 s on any change or failure, and only when `MAIL_WEBHOOK_URL` is set. The due-job check went from 5 s to 15 s. Projected ~25–30k requests a day.
- **Change-gate stamps are read once per poll** (`changeGate.endPoll()`): tickets 5 → 1, orders 2 → 1.
- **The stamp reads use the index:** `updated_at.desc`, not `desc.nullslast`, in `change-gate.mjs` and `customer-lookup.mjs`. Customers went from 49,486 blocks / 1.6 s to 4 blocks; tickets and orders from ~740 and ~1,050 to 4. Guard: `scripts/lib/stamp-order-uses-index.test.mjs`.
- Tests: agent 2151/2151, plus the new tests. A sealed run (fake writes) waited 10 → 20 → 40 s with ~47 reads per idle poll. **Not deployed**; re-measure a day after deploy against a fresh snapshot (`scripts/.tmp-egress-snap.mjs`).

## The routine cards, second pass: the cart question, re-adding, the size, starting over (2026-10-18)

- **The cart question is back under the routine cards;** its « Oui » adds what the cards include (the reply's `cart.routine_ref`), then the treat.
- **No model reply above the cards:** the finished routine is a code turn with one sentence (`model_skipped: 'routine_cards'`).
- **The cards stay live after an add:** tick, untick, complete, and add again; the button adds what the cart (`/cart.js`) lacks, so a cleared cart is refilled and nothing is doubled.
- **A routine product's size chosen for them:** `variant_choice` in the routine settings (texture words, default, refills avoided), the texture from the skin type (Rules tab); `preferredVariant`, `variantPreference`; the card shows the variant's name and price.
- **« Refaire ma routine » starts over** from the first question (`advisorTurn.restarted`; FR and EN words in the lexicons).
- **Widget:** « Nouvelle conversation » in the header; in the wide panel bubbles stay in their own column.
- **The « petit plaisir » is a mask, a sheet mask or a kit only:** `treats.types` in the routine settings, over the sheet's column (`isTreat` in foundations.mjs).
- **« Refaire ma routine » forgets an earlier care type** (a « sérum » made the new routine a choice of two products).
- **A concern asked for is the main concern** (« je cherche un produit pour les rides », « ma préoccupation, ce sont mes rides », EN too: `concernIs` in the lexicons); the earlier care type dropped.
- **One product for a need: skin type ranks, never blocks** (`targetedPool`, `skin_type_mismatch`); routines unchanged.
- **« je veux une routine » / "I'd like a routine", « rituel » / "ritual", "regimen" start the builder directly** (`routineAsk`, FR/EN).
- **The model may open the routine builder only when a routine is asked for** (`mentionsRoutine`, FR/EN), and a model-opened builder restarts from the first question: "what spa treatments would you recommend" no longer brings the earlier routine back.
- **Treat sentence with the concern** (« parfait pour atténuer vos imperfections », FR/EN). **Product cards:** name and image link to the page, « Découvrir » replaced by a magnifier in the top right corner.
- **One product for a concern treats it:** the targeted pick prefers products whose concerns include theirs; the type asked for out of stock → another type that treats it, the reply naming what is out of stock (`asked_type`); the type asked for breaks a foundation tie; « je veux » / "is there" read as a request.
- **Comparison, answering « laquelle ? »:** the products found beside the question are kept; labels typed back resolve; labels always tell the options apart; the model re-asking is settled by the answer; no routine offer under its own clarification.
- **Comparison flow:** the product knowledge's range counts in product names (« crème contour des yeux Temps Sublime » finds Caresse Regard Sublime); « …Temps Sublime Riche et la Light » resolves both; no routine offer under a « laquelle ? » question. eval:resolution 123/123.
- **« Ajouter ma routine » on the routine sheet's offer banner** (EN "Add my routine") in place of the « Automatique » badge; it adds the same selection as the footer button. The page banner's × now hides it for 4 hours (theme setting 1–72 h).
- **Routine banner:** a full-width bar at the bottom of the screen (FR/EN, theme settings: on/off, text, button, hours hidden); its button opens the advisor and starts the routine builder, its × hides it for 4 hours.
- **A concern named later is the main one:** questions (`asksFor`), a concern with no question pending, `additive` words keep it second (FR/EN lexicons); after an eye concern, a new concern without an eye word is the face's; « visages »; the type alone (« un serum ») read.
- **Product cards show images** (the shop's `/products/<handle>.js`, as the routine cards).
- **Widget, wide panel:** product cards share the width (2–3 side by side, up to 300 px each; more scroll), the text above them stays in our column.
- **« Je cherche encore » is a code turn:** one sentence, then the petit plaisir (`model_skipped: 'cart_no'`); the model no longer answers it with products from the earlier routine.
- Knowledge v7 loaded (variant_choice, treat types). Tests 3761/3761; web tsc clean.

## The routine cards: both moments, the content, the saving (2026-10-18)

From the owner's screenshots.

- **Routine mode widens the panel** (`layout: 'routine'` on the builder's replies); an expand / collapse button in the header.
- **The routine cards** (`routine-view.mjs`, `reply.routineView`): the morning and the evening always; the moment not chosen greyed with « Compléter ma routine », its steps already theirs marked. Each card: stage, image (the shop's `/products/<handle>.js`), name, size, price, stars, « Inclus », « Pourquoi pour vous ? » (their skin type and concern from the reason codes, then the short description: no model call), « Ingrédients clés », « Bienfaits », « Application ». Footer: total, saving, « Ajouter ma routine au panier — total ».
- **Engine:** `advise()` gives a builder routine `moments` (the other moment from a « jour et nuit » build of the same answers; the shared night steps put back, marked).
- **Catalogue:** benefits, claims, rating, rating count and size from named metafields (`CONTENT_METAFIELDS`), never the whole set.
- **Discount:** `routine_discount.min_products: 3`; the percentage from the code's own synced rule (`createRoutineCodeReader`, `routineReward`; MAROUTINE20: 20 %, Shopify minimum 3). Below the minimum no code. Never shown.
- **No cart question under a routine with cards;** the treat follows directly.
- **Dev store:** `dev-store:sync` fills missing content from production by handle (52 of 54 rows on 2026-10-18; ingredients 47/50, usage 50/50, benefits 46/50, ratings 44/50).
- Knowledge v5 loaded (labels, the minimum). Tests 3755/3755; web tsc clean.

## The routine reply, its treat and the routine discount (2026-10-17)

Owner's notes on the first routines (`qiriness-advisor-conversation-notes-v2.xlsx`).

- **No prices** on the day / night buttons or in a routine reply (the advice the model reads carries none, except with a budget). **Reasons by skin type and concern only**: the model no longer reads the age-range, line or moment codes. **Each step carries its ritual stage** (Préparer, Activer, Optimiser, Régénérer) and the reply names it.
- **The treat** treats one of their concerns, suits their skin and stays on the routine's area (eyes after the eye routine, face or eyes otherwise); none fits, none. On the full sheet: anti-age dry → Masque Wrap d'Or; blemishes → the purifying Wrap mask; hydration → the Hyal Aqua mask; eye routine → the hydrating eye-patch kit.
- **The routine discount** (`routine_discount` in the settings: MAROUTINE20, synced from the dev store): only with a finished routine; « Oui, ajouter avec la remise » and « Ajouter la routine au panier avec la remise »; the widget applies it after the products through `/cart/update.js`, keeping the cart's codes; never named (prompt rule, `hideCodes` on shopping data, reply backstop) unless the customer types it themselves.
- Tests 3744/3744; `advisor:score` 54/54; web tsc clean.

## The eye routine, every question asked, the routines kept (2026-10-17)

Owner: « Replace Teint terne with Tache et Teint Terne, Add Cernes et Poches. Remove je ne sais pas, and … dont skip question 3 »; « we need to save the data from these answers … dont save customer name ».

- **Spreadsheet** (`qiriness-knowledge-template.xlsx`, master): Rules tab, main concern **Y « Cernes et poches »** (« Selon l'âge »), and « Cernes », « Poches », « Rides du contour des yeux » now lead to it; Routines tab, two columns (« Préoccupation principale », « Produit ») and the eye routine's eight steps. The import also brought the owner's pending edits of the morning (B Imperfections now ranged « Éclat Parfait », confirmed intended; six products' concerns and skin columns). The eye routine's cleanser is the « Lotion Tonique Hydratante Éclat Parfait »; its eye question has three buttons, no « Aucune autre » (owner).
- **Parsers** (`routine-knowledge.mjs`, `assemble-routines.mjs`): a main concern's own steps (`own_steps` → `foundations[Y].routine_steps`), the « Produit » criterion and column, warnings for a product the Products tab does not approve. **Settings**: Y (`area: eyes`, sensitive, its question order), `ask_all`, question 1's buttons, the eye concern's options and labels, each question's sentence FR/EN.
- **Engine** (`foundations.mjs`): the eye routine (its steps, sensitive, no skin type, its other eye concern), fixed products and the fallback eye cream, every question asked, no « Je ne sais pas » for the skin type, the buttons and sentences from the settings. **Profile**: `eye_concern`.
- **Chat**: a button answer gets the next question from the code, no model call (`builder_question`); a finished routine returns an anonymous record and carries its ref; « Oui, ajouter » and « Ajouter la routine au panier » mark it added.
- **`advisor_routines`** (migration 98, **applied to production**, baseline regenerated, `db:check:baseline --production` identical): the routine number, the answers as codes, products, total, `added_to_cart_at`. Service writes it after the reply; `/api/storefront/event` takes `{ routineRef, type: routine_added_to_cart }`; the widget beacons it.
- Tests 3737/3737 (new: `builder-questions.test.mjs`, eye routine cases in `day-night.test.mjs` and `advisor-knowledge.test.mjs`); `advisor:score` 54/54; web tsc clean. **Knowledge version 3 loaded** (version 2 archived): 93 products, 6 foundations. Widget not yet redeployed (owner).

## The day / night routine (2026-10-16)

Owner: « we ask major concern, then we ask skin type… Then we ask for age. Instead of complete routine we ask routine jour, nuit or both ».

- **The spreadsheet** (`qiriness-knowledge-template.xlsx`): the Routines tab is now the day and night steps (types, area, « Choisi par », « Vide si aucun produit pour la préoccupation ») plus the modules; the Rules tab gains the main concerns (A, B, D, E, F with their range or « Selon l'âge »), the age ranges (→ Active Énergie, Temps Sublime, Exception) and the moments; C, G, H and the sizes are gone, the oily concerns go to B, the sensitive ones to the sensitive skin type. The owner had already retyped the eye products (« Sérum » / « Crème », area « Yeux ») and set the vitamin C booster to « À valider ».
- **Parsers and assembly** (`routine-knowledge.mjs`, `assemble-routines.mjs`): the new tabs, checked; `routine_steps`, `age_ranges`, `routine_times`, `sensitive_concerns` in the routines. Settings: C, G, H and the `targets` removed; questions concern, skin type, age, moment.
- **Engine** (`foundations.mjs`, `timed`): the builder runs the day, the night or both from those steps; the profile has `routine_time`, `age` (years) and a `sensitive` skin type; the brand's age ranges are the allowed `age_band` values; the lexicon reads « routine du soir », "night routine", « matin et soir », an age (FR/EN). The age is asked for anti-age only.
- **Chat:** a routine shows every step's card (no cap of 3); the advice gives each step its `time`; the prompt and the builder skill present the morning then the evening and ask the age only as the engine's question.
- **Measured on the real catalogue** (93 live products): anti-age, dry skin, 35–44, day and night: dry-skin lotion, Temps Sublime retinol serum, Temps Sublime eye cream, Temps Sublime rich cream; at night the almond milk and the Temps Sublime night cream (€420.65). 45+ normal skin: Exception serum, Regard d'Exception, Caresse d'Exception (both: 5 products). Hydration skips the age. Imperfections has no serum (none targets it). Out of stock today: the Éclat Parfait serum (Éclat falls to Active Énergie in the day) and the mixed-skin gel.
- **Knowledge version 2 loaded** (version 1 archived). Tests 3717/3717 (new: `day-night.test.mjs` on the real sheet); `advisor:score` 54/54 (the bench keeps the sizes); `eval:resolution` 123/123; `eval:storefront-knowledge` 15/15; web tsc clean. Not yet seen in the widget: the dev store has 2 of the 30 routine products.

## The knowledge spreadsheet is live; « trop cher » and empty steps (2026-10-16)

Owner: « you can make the spreadsheet live »; « if there are no options… suggest a generic one »; routines may show cards shown before.

- **`advisor_knowledge`** (migration 97, applied to production, baseline regenerated, `db:check:baseline --production` identical): one version per load, one active per shop. **Version 1 loaded**: 94 products, 8 foundations, 3 modules; 1 warning (foundation B's preferred range is a description).
- **`assemble-routines.mjs`** + **`data/advisor/qiriness-routine-settings.json`**: the sheet's foundations, steps and modules with what it does not carry (`targets`, skin types, tolerance first, the basic routine, concern words, priority, questions, treats; PROPOSED). **`advisor-knowledge.mjs`**: build, row, load. **`advisor:load`** writes the knowledge after the config; errors write nothing.
- **The service runs the foundation engine** with the active version and passes `productKnowledge` to the agent; no version: the playbooks.
- **Engine:** a required step with no product is replaced by the next optional one (`replaces_missing_step`); « trop cher » tries the same type for the need, then a coffret or kit, then a generic one of the same type, each at most 90 % of the price and never premium without reason, then the treat.
- **Measured on the real catalogue** (93 live products): anti-age essential = cleanser, Temps Sublime vitamin C serum, Temps Sublime Light cream (was the night cream alone); imperfections with a cleanser and a cream owned = cleanser, Kéfir lotion, rice exfoliant (was nothing); « trop cher » on the €98.50 night cream = the Temps Sublime coffret at €60.83 (was the €96.90 Caresse d'Exception). On the dev store (12 live products) imperfections now gets the Flash Patch®.
- **Cards:** a routine shows all its cards, shown before or not, even of one step in the builder.
- Tests 3700/3700 (new: `advisor-knowledge.test.mjs`); `advisor:score` 54/54; `eval:resolution` 123/123; `eval:storefront-knowledge` 15/15; web tsc clean. Not yet seen in the widget.

## Storefront advisor: two fixes from the first dev-store test (2026-10-16)

From the owner's notes (`data/advisor/qiriness-advisor-conversation-notes-v1.xlsx`) and the stored turns' traces.

- **The cart question lives one turn** (`routine-flow.mjs`): passed over, it is dropped. Session `0a1662`: asked about the retinol night cream at 07:34, then « trop cher », « sans rétinol ? », the model's own yes/no question, and « oui » at 07:39 added the retinol cream.
- **« est-elle … ? », « convient-il … ? » point at the product just discussed** (`conversation-refs.mjs`). Session `2d2afb` 07:50: the hand cream's question resolved nothing, so the advice ran on the earlier anti-age profile and showed the night cream's card.
- **A card only for a product new to the conversation** (owner; `newCardsOnly`, decision of the same name): not again, not when in the cart, none on a policy or offer answer, unless asked to see it; a routine keeps its cards.
- **The product's approved FAQ is read by the code** (decision of the same name): before the model for the product in focus, and with `get_product`. The LED mask's FAQ held both answers the reply said it lacked; matching first would not have helped (its 4 real questions matched none of the 12 entries).
- **Order status on locally** (`STOREFRONT_CHAT_ORDER_STATUS=on` in `.env.local`; owner): it reads production's synced orders, so a real order number is the only test (#7183 is synced).
- Tests 3692/3692; `eval:resolution` 123/123; `eval:storefront-knowledge` 15/15; web tsc clean. Not yet re-run on the dev store.

## Knowledge spreadsheet: first import (2026-10-15)

- **`npm run advisor:import`** (`scripts/advisor/import-knowledge.mjs`): reads Products, Routines and Rules (`export-knowledge-sheet.py`, openpyxl) into `data/advisor/qiriness-knowledge.json`, every cell as typed with its spreadsheet row; reports what the rules keep. `--check` writes nothing; `--file`/`--out` for another brand.
- **Routines and Rules rules** (`scripts/lib/advisory/routine-knowledge.mjs`): foundations with ordered steps (type, daily/occasional, required, time of day, preferred range), modules with their concerns from the Rules tab, the 20 concerns with their foundation, cream texture by skin type; dropdown values only, concern labels forgiving accents and case; the two tabs cross-checked. `ENUMS` exported from `product-knowledge.mjs`.
- **Spreadsheet:** Routines K6 named « Matin ou soir (time_of_day) » so the column is read; K51 « Matin et Soire » → « Matin et soir ». Exactly 2 cells changed (backup taken).
- **First import:** 93 products advisable, 1 rejected (the « ® » handle); 8 foundations, 3 modules, 20 concerns. Open: « Patch » as a Routines type (row 17), foundation F named « Fermeté et lift » vs « Taches ». Nothing reaches the advisor or the database yet.
- **« Patch » is a type** (owner): in both type dropdowns (Products G, Routines E), in the importer (`patch`) and in `qiriness.json` `functional_types` (fills no playbook step). The Flash Patch® (Products G89) « Autre » → « Patch », its « Autre type » cleared (H89); B's step 5 now reads. Eye patches stay « Yeux ». Exactly 2 cells changed (backup taken).
- **Handles as Shopify has them:** `patch-anti-bouton-invisible-flash-patch®` is the real handle on both shops; the importer now accepts any lowercase handle without space or slash.
- **Import after these:** 94 of 94 products advisable, 0 errors; left to check: foundation F « Fermeté et lift » vs « Taches ».
- **Foundation F settled** (owner): « Fermeté et lift » is the early signs of ageing (Active Énergie, the range before Temps Sublime) and protection. Rules: « Ridules » E → F; « Taches » and « Teint irrégulier » → B Imperfections; a 21st concern « Protection » (`protection`, family Protection, → F; secondary effect yellow) in row 26, inside the concern list (`ConcernLabels` C6:C26) so Products can use it; the foundation dropdown says « F Fermeté et lift »; A2 says 21 concerns in 8 families; E57 notes the change. Routines: B + Taches, Teint irrégulier; E − Ridules; F → Ridules, Protection; the SPF module's note no longer names a Taches foundation. 16 cells changed (backup taken).
- **Import after these:** 94 of 94 products advisable, 21 concerns, no error, the two tabs agree.
- **Proven:** `routine-knowledge.test.mjs` (4); advisory tests 75/75; `advisor:score` 54/54; root suite 3,686 pass.

## Product knowledge spreadsheet: « Idéal » for sensitive skin, spellings, notes (2026-10-15)

- **« Peau sensible » accepts « Idéal »** (owner): « Idéal / Adapté / Avec précaution / Déconseillé », one dropdown over W10:W104 (pasting had left 33 cells with the skin columns' list). Importer: `ideal`; engine: +0.3 for a sensitive customer, like « Idéal » on a skin type. Rules F18–F20 name it.
- **Spellings** in « Autres préoccupations », to the standard labels: Q49 « Réactivité, Imperfections », Q66 « Perte de fermeté », Q71 « Imperfections, Teint terne », Q104 « Ridules, Perte de fermeté, Taches ».
- **Notes out of the measured column:** the 25 usage estimates typed into « Détail de la mesure » (grey, recomputed from orders) moved to « Remarque » as « Durée d'utilisation : … », after any existing note; M103's « Big promo over this period » as « Rachat mesuré : … ».
- Exactly 59 cells changed (backup taken; formatting, widths and the other cells verified unchanged). With every row treated as approved, 91 of 94 rows import (was 56); left: two combined areas (« Mains et Corps », « Corps et Cheveux ») and the handle `patch-anti-bouton-invisible-flash-patch®`. All 94 rows are still « À valider ».
- **Proven:** advisory unit tests 71/71; `advisor:score` 54/54.

## Routines: oily skin, excess sebum and enlarged pores go to G (2026-10-14)

- **Owner's answer to `q_oily`:** « Excès de sébum », « Pores dilatés » and oily skin go to G « Peaux grasse ». Filled copy: Rules E15–E16 now « G Peaux grasse », the answer written after the question (E60); Routines: B's « Préoccupations principales » lose the two, G's gain them. Exactly 5 cells changed.
- **Engine** (`foundations.mjs`): a skin type picks the foundation whose `skin_types` names it (A: dry → dryness; G: oily → excess sebum), only when no concern votes. Before, « dry → A » was written in the code.
- **Bench** (`sample-routines/routines.json`, invented): G is now « Peaux grasses » (cleanser and lotion for the concern, a light cream, occasional exfoliant and mask); the basic routine moves to H; B keeps blemishes and uneven texture; G sits after B in `foundation_priority` (proposed), so blemishes with shine stay B. Four new cases (FR + EN): oily skin alone, excess sebum and pores.
- **Proven:** `advisor:score` 54/54; `--engine playbooks` 14/54; root suite 3,682 pass.

## Product knowledge spreadsheet: « Électrocosmétique », « Toute la journée », « Masque tissu » (2026-10-14)

- **A greasy-skin foundation** (owner added G « Peaux grasse » / « Greasy Skin » to the Routines tab; the basic routine moved to H). Rules tab: « G Peaux grasse » in the concerns' foundation dropdown; peau grasse proposed as G when nothing else is the main need, like dry skin → A (yellow); the basic routine row now says « Fondation H » (yellow); an open question `q_oily` (does « Excès de sébum » / « Pores dilatés » stay in B?). Routines title: 8 fondations. Exactly 9 cells changed. Engine: the basic routine is the foundation marked « only on explicit request », not the literal key G. The oily-skin choice itself is not wired until Qiriness confirms it.

- **Cream masks and sheet masks are two types** (owner: « the paper masques are the treat and not the cream ones »). « Masque tissu » (`sheet_mask`) joins the dropdown; « Masque » is the cream mask. The type decides the « Petit plaisir » flag for both: a sheet mask is always a treat, a cream mask never, whatever the column says. A routine's mask step takes a cream mask only; the « Soirée spa » takes a sheet mask first. Neither is replenished. Invented sample sheets: two bench masks and the old sample's mask became « Masque tissu », the two others lost their treat flag; the small-budget cases now expect a sheet mask.
- **In the filled copy** (yellow): seven masks become « Masque tissu » (Hyal-Aqua, Wrap d'Or, Wrap Éclat, Wrap Apaisant, Wrap Purifiant, and the hand and foot masks, confirmed by the owner); the clay mask Wrap Terre d'Orient stays a cream mask and its « Petit plaisir » goes to « Non ». Backup taken; exactly these 8 cells changed.
- **Routines tab:** « Masque tissu » added to the step-type dropdown (with a help message), and a legend line (row 5): a « Masque » step is a cream mask; a sheet mask is the treat, offered apart, and fills no « Masque » step except in the « Soirée spa ». The mask steps themselves stay « Masque ». Only that legend cell changed.

- **« Moment » gains « Toute la journée »** (owner; `all_day` in the importer), for products used at any time (a mist, a perfume, sun protection reapplied). Only the dropdown changed; no cell was filled.
- **A type for devices** (owner): « Électrocosmétique » in the Products dropdown (`device`); the « Masque LED Visage Éclat & Régénération » moves from « Accessoire » (yellow). It fills no routine step and is not replenished, like an accessory. The face sauna (boiling water), the gua sha and the eye roller are not electrical and are unchanged.
- **Proven:** root suite pass, `advisor:score` 50/50; every other cell verified unchanged.

## Product knowledge spreadsheet: « Autre type » next to the main type (2026-10-14)

- **`data/advisor/qiriness-knowledge-template.xlsx`, Products:** « Type fonctionnel » keeps the main types as a dropdown, with « Autre » in place of « Hors routine »; a new free-text column « Autre type » (`other_type`) after it, for what an « Autre » product is (peignoir, déodorant, parfum…). Inserted in place in the filled copy; validations, merged legend rows, filter and frozen panes shifted; every other cell verified unchanged against a backup.
- **Filled (yellow, to check):** Peignoir Cocooning, the deodorant, Eau Qi (perfume) and the bath fizz tablets (was « Accessoire ») → « Autre » with their type; « Lait Corps Qi » « Nettoyant » → « Crème » (a body milk moisturises). Every product row now has a type (3 were empty).
- **Importer** (`product-knowledge.mjs`): `other_type` read for « Autre » only, rejected on a main type; « Hors routine » still read as the same thing. Sample sheets carry the new key (empty).
- **« Démaquillant » is a type of its own, and also a nettoyant** (owner): in the Products and Routines dropdowns; a make-up remover fills a « Nettoyant » step too (`fillsStep`, the foundation engine; `functional_types.makeup_remover` → cleanser for Phase 2), a cleanser never a « Démaquillant » step. Four products moved from « Nettoyant » (yellow): the biphase eye remover, the micellar water, the cleansing milk, the cleansing and make-up removing foam. No routine has a « Démaquillant » step yet. One engine test added.
- **« Coffret » and « Kit » are two types** (owner: not the same thing). A coffret boxes products also sold on their own; a kit is a pack for one ritual or treatment. The 23 « Coffret / kit » rows: 16 « Coffret » (the « Coffret … » titles and the two duos), 7 « Kit » (the « Kit … » titles), yellow. Importer: `coffret` and `kit`, both may list their contents (`isBundle`), the old joint label refused. The engines treat both as before (gifts, standing for their contents, never filling a step, not replenished) until the owner says how they differ. Sample sheets and catalogues: the kit of masks is « Kit », the others « Coffret ». Playbook score unchanged (14/50).
- **Proven:** root suite 3,682 pass, 0 fail; `advisor:score` 50/50 (playbooks 14/50, unchanged); every other cell of the workbook verified unchanged against a backup.

## Storefront advisor: response times measured, and a line of text on a slow reply (2026-10-14)

- **`npm run advisor:try-batch` prints each turn's time** and a summary by number of model calls. One run (gpt-6-luna, 43 turns): median 3.7 s, p90 5.1 s, max 8.8 s; one model call 3.0 s median (20 turns), one tool then the answer 4.3 s (18), two tools 5.4 s (1), code-written turns under 0.1 s (4). Network and widget time not included.
- **The widget's typing dots get a line of text** after 1.5 s (« Je regarde ça pour vous… », « Je vérifie votre commande… » for an order question; EN "Looking into it for you…", "Checking your order…") and « Encore un instant… » / "Just a moment more…" after 6 s; worded from the customer's message only. Streaming is set aside until the app proxy is tested (decision 2026-10-14).
- **Proven:** syntax check, Theme Check clean. **Not proven:** in a browser (VALIDATION_LOG 56, step 4).

## Storefront advisor: purchase history, Phases 2–3 — their products fill the routine, running low is asked about (2026-10-13)

- **Phase 2, routine gaps** (`advisory/recommend.mjs`): a product the customer said they still use fills its routine step and counts toward the routine size (`skipped` reason `already_owned`, with the product); it is never recommended again, not even as an alternative. Which step comes from the brand's knowledge (« Type fonctionnel », « Zone ») through the new config section `functional_types` in `data/advisor/qiriness.json` (validated: every kind must exist in the slots), else the step's catalogue rules. One product fills one step at most; a kit fills the steps of its contents. A step asked for by type is still filled. « Ne pas conseiller » products are excluded (`not_advised`).
- **Phase 3** (`advisory/replenishment.mjs`, `purchase-turn.mjs`): PURCHASES carries `may_be_running_low` for daily care whose interval has passed (measured median with 10+ repurchases, else « Durée d'utilisation »; silent after three intervals; never masks, kits, tools, treats or gifts, nor once they said finished or a gift) and `bought_repeatedly`. Ranges of products they use add 0.15 to routine fit (`customer_range`), re-ranking the advice once purchases are read. The prompt asks the model to ask (« il vous en reste ? »), never claim. Commercial adjustments and measurement are not built.
- **The importer's rules** (`advisory/product-knowledge.mjs`): spreadsheet rows → checked records (dropdowns, the 20 concerns, weeks 1–104, kit contents, blank = not stated, « À valider » skipped). The file step (JSON vs an Excel library) is still the owner's decision.
- **Sample set** `data/advisor/sample/`: 14 invented products, every column filled, invented measured repurchase. **Measurement script** `npm run advisor:repurchase` (`scripts/advisor/measure-repurchase.mjs`, read-only, aggregates, direct connection) writes `data/advisor/repurchase/<shop>.json`.
- **Tried with the live model** (`npm run advisor:try-purchases`: the real agent and model on the invented set, no database, FR and EN). It found three faults, fixed: the purchase question was asked while the engine still needed the concern (the text asked the concern, the chips answered the purchase), so it now waits for a recommended routine; a turn that received an answer asked the next purchase straight away, now it acknowledges and waits; the model sometimes skipped the question or asked it again, so the prompt now says the reply must end with it and never re-asks after `just_answered`. A product probably running low is now asked about first. Final run: every scenario in both languages as intended (restock asked « il vous en reste ? », a kit kept three steps and left only the mask, « what did I buy » named the free gift as a gift). One English turn of the first run came back not as JSON (the widget's fallback reply); not seen again.
- **Not wired yet:** the service passes no product knowledge or measured file to the agent, so live behaviour is Phase 1 plus step filling by catalogue rules.
- **Proven:** 19 new tests (14 on the engine, importer and replenishment under the real playbooks, 5 through the agent with a scripted model); one Phase 1 agent test updated (the step is now filled, not marked). Root suite 3,609 pass, 0 fail. Web typecheck clean. **Not proven:** no real knowledge row exists yet; never run in the widget.

## Storefront advisor: adding to the cart, and a customer batch (2026-10-13)

- **« Ajouter la routine au panier »** under every recommended routine (the widget adds each single-size product; products with several sizes are named, to choose on their page), and **« Souhaitez-vous que je l'ajoute à votre panier ? »**, « Oui, ajouter » / « Je cherche encore » (owner's wording; typed answers count): after a routine (the treat follows the answer) and after a single product once the routine offer has had its turn. « Oui, ajouter » is a code-written turn; the widget adds and confirms (« C'est dans votre panier. »). Never the model: it has no cart tool and the server never holds the cart.
- **A customer batch** (`npm run advisor:try-batch`, `scripts/advisor/try-customer-batch.mjs`): 13 situations × FR/EN written from the customer's side and judged on what they see (cards, buttons, follow-ups, contact link, cart), with the live model on the routines bench. First run 13/26. Fixed from it: « cette crème » on a product page is that product (it resolved to another cream); a short typo keeps its first letter (« tight » had become « Light »); « après la douche » is not body care, and a body area guessed by the model reader is ignored; birthdays and holidays read as gifts; « plus que ce que je voulais mettre » / "more than I wanted to spend" as a small budget; a man's range first among suitable products; « autre chose ? » gives new products for the same need; top choices always shown as cards; the page product counts for the routine offer; a named product carries its offer; the order apology without a gendered form (« Toutes nos excuses »); the cart question when the model builds the routine itself. Last runs: 23–25/26; the misses were a provider timeout and, once, the routine offer coming a turn late after the model ran the engine itself.
- **Proven:** root suite 3,681 pass, 0 fail; `advisor:score` 50/50; web typecheck clean; Theme Check clean. **Not proven:** the cart in a real browser (VALIDATION_LOG 56).

## Storefront advisor: top choices for a need, and a cheaper product before a treat (2026-10-13)

- **Top choices** (owner): outside the builder, a need gets the best product of each type that targets it, up to three (dehydration: serum, cream, lotion; dark spots: serum, SPF, cream), shown as cards with their facts; no cleanser unless the foundation's cleanser treats the need. A type asked for keeps its own alternatives.
- **« Trop cher » just after one product** (owner): the cheapest product of the same type for the same main need first (`playbook cheaper`, `cheaper_than` in the prompt); the « petit plaisir » only when there is none. Read from the words of that turn only; the builder keeps its budget rules.
- **Proven:** 6 new bench cases (top choices, cheaper first, no cheaper → treat, FR/EN): `npm run advisor:score` 50/50; 2 engine tests, 1 agent test; root suite 3,678 pass, 0 fail; web typecheck clean. Foundation engine only: the live shop is unchanged.

## Storefront advisor: one product proposed comes with its offer (2026-10-13)

- When the foundation engine proposes a single product, the public offers running on it now reach the prompt with it (`promotionsForProduct` in `shopping-evaluator.mjs`: its own, its collection's or every product's; never free shipping, expired or private; at most two) and its trace (`trace.advice.promotions`). The model mentions it once, exactly as given, without promising it applies to the cart. Not for routines, not in the playbook engine (the live shop is unchanged).
- **Proven:** 3 tests (`product-promotions.test.mjs`): which offers count, the offer in the prompt for one product, none for a routine or the playbooks.

## Storefront advisor: budget in the foundation engine (2026-10-13)

- **The words, either way (FR/EN):** « petit budget », « pas cher », and now « trop cher », « c'est cher », « vous avez moins cher ? », « pas les moyens », « hors budget », "too expensive", "cheaper", "can't afford", "over my budget" → `budget: small`. **Amounts:** « moins de 60 € », « 40 euros max », « pas plus de 50 », "under 60", "50 max" → the new `budget_max` (not « moins de 30 ans », not « max 3 produits », nothing under 5).
- **A small budget gets a « petit plaisir » for the concern instead of a routine** (owner: treats are usually cheaper; the plan said « no upsell »). No routine offer and no second treat after it.
- **A ceiling cuts the routine to fit** (optional steps, then the required ones that are not the concern's step, the concern's last), says what it left out (`over_budget`), and gives a treat within the ceiling when even the concern's product is over.
- **With a budget, the cheaper of two products that fit about as well** (within 0.15). The routine's `total_price` reaches the prompt formatted; each size button shows its price (« Essentielle (2–3 produits) · 98 € »).
- **Proven:** 6 new bench cases (« petit budget », « trop cher », a 60 € ceiling, a 15 € ceiling, FR/EN): `npm run advisor:score` 44/44; 4 new engine tests and 1 agent test; root suite 3,672 pass, 0 fail; web typecheck clean. Only in the foundation engine: the live shop's playbooks ignore budget.

## Storefront advisor: the routine engine follows the foundations (2026-10-13)

- **`advisory/foundations.mjs`**, the plan's § 3.1–3.4 as an engine: a routine is a foundation's ordered product types, each step filled by the product of that type that best targets the customer's concerns, all from the brand's routines and product knowledge. Foundation by a chosen concern, else votes and the brand's priority; dry skin is Hydration only alone; the eyes module alone or added; G only on request. Sizes as rules (essential, complete + modules, spa, targeted, small budget = essential). An owned type is not doubled unless the step is the one the concern needs. Hard rules then a score (concerns, skin, texture, range, premium only when justified, men first). Gift sets for a gift, the spa routine for a spa evening, no treat on a small budget. Questions only when they change the routine, in the brand's order, size chips from the routines.
- **Side by side** (owner): `createAdvisor(…, { knowledge, routines })` uses it; without routines the playbooks run, so the live shop is unchanged.
- **Lexicon (FR/EN):** new profile fields `request` (basic routine, gift, spa) and `budget` (small); « le visage sec » / "a dry face" / "my face is oily" now say the skin type. `routine_scope` accepts `spa`.
- **Routines data:** `concern_map` (the 41 customer keys → the 20 standard concerns), `premium_concerns`, `foundation_priority` (proposed C, F, E, B, A, D; Qiriness to confirm), `eye_concerns`.
- **Proven:** `npm run advisor:score` 38/38 (was 14/38 with the playbooks, still reported by `--engine playbooks`), saved as `score-foundations.json`; 13 rule tests (`foundations.test.mjs`); root suite 3,668 pass, 0 fail; web typecheck clean. **Not proven:** on real products (the spreadsheet is not filled) and in the chat (the live shop still runs the playbooks).

## Storefront advisor: a bench to optimise the routine builder (2026-10-13)

- **Invented routines** (`data/advisor/sample-routines/routines.json`) for plan § 3.1–3.4: the 7 foundations as ordered product types (daily / occasional, required / optional, preferred range, premium variant), secondary effects, skin type → texture, the eyes / SPF / occasional modules, sizes (essential, complete, spa, one product, never pad, owned types not doubled unless a concern points to a product), preferences (men, budget, exclusions, basic routine), the question order and chips (FR/EN), treats and the « Soirée spa » / « À partager » treat routines.
- **51 invented products** that fill them (catalogue + every knowledge column): each a type targeting a concern or a combination, across 9 invented ranges, men's, premium, eyes, SPF, treats, gift sets, one out of stock and one « Ne pas conseiller ».
- **38 cases** (`scripts/lib/advisory/routine-cases.mjs`, 19 scenarios × FR/EN): § 4 of the plan plus the owner's rule that a product type they already have is not doubled unless their concern points to a specific product. Judged on product types and the concerns their products target, never on names (owner: a routine is built from products whose types target concerns).
- **`npm run advisor:score`** (`scripts/advisor/score-routines.mjs`): the engine through the chat path (lexicon → profile → engine), no model, no database. **Baseline 14/38 (37 %)**, saved as `score-baseline.json`; each failure is an unticked § 3 item (listed in the plan's § 4).
- **Proven:** `routine-cases.test.mjs` keeps the bench consistent (every required step fillable, every module and treat present, every case in FR and EN naming real types, concerns and products). The engine's score is measured, not tested.

## Storefront advisor: the routine builder as a skill, order status by number, the contact form link (2026-10-13)

- **The routine builder is a skill** (`storefront-chat/skills.mjs`, `skills/routine-builder.mjs`): its instructions, tools (`advise` in routine mode, `get_past_purchases` when signed in) and guardrails are in the prompt only while it is open (`mode === 'routine_builder'`). The code opens it (the offer's « Oui », `build_routine`, routine words, and now a routine size in the customer's words); the model can open it with the new `use_skill`. Outside it, `advise` is targeted only (its scope enum and its runner). The builder rules left the base prompt.
- **`get_order_status`** (`order-tools.mjs`, `order-status.mjs`, `order-status-repository.mjs`): an order's status by its number, for anyone with the number (owner). Being prepared / delayed / on its way / late from the shop's `dispatch_days` and delivery days in working days, plus delivered, cancelled, partly shipped; the dispatch and delivery passages come with it. Nothing about the person; the destination country only chooses the delivery time. Marketplace orders not found, 3 lookups a conversation, every lookup logged in `data_access_events`. The model may now ask for the order number, and only that. Off unless `STOREFRONT_CHAT_ORDER_STATUS=on`.
- **The contact form link**: a new parameter `contact_form_path` (default `/pages/contact`, a path on the shop only), the reply's `contact`, forced on order answers and on any « contact us » (FR/EN); the widget shows « Formulaire de contact » / "Contact form" under the bubble.
- **Tried with the live model** (`npm run advisor:try-flow`, new scenarios `skill`, `orders`, `ask_number`, invented orders): the four order answers in FR and EN each ending with the contact form; the fourth lookup refused; the number asked for alone. Found and fixed: the model built a whole routine through the targeted `advise` (now targeted only), a routine was followed by the offer (no longer), a routine size in the customer's words did not open the builder (now it does).
- **Proven:** root suite 3,651 pass, 0 fail (new: order-status, skills; prompt, company and data-access tests updated); web typecheck clean; Theme Check: no offences. **Not proven:** no real order has been read (REST restricted until 2026-10-15), the link never seen in the widget (VALIDATION_LOG 55).

## Storefront advisor: the routine builder flow (2026-10-13)

The owner's design: a conversation leads naturally to a personalised routine, decided by code (`storefront-chat/routine-flow.mjs`), not the prompt.

- **A second message** (`reply.followUp`), words and buttons from the code: after a reply about products, « Souhaitez-vous que je vous construise une routine personnalisée ? » (Oui / Non, or typed). « Oui » enters the builder, and drops a one-product limit from the first question.
- **The anchor:** the page product, the one they named, or our top pick, is built into the routine (`pinned` in `advisory/recommend.mjs`: its step, added when the size lacks it; refused with its reason when unsuitable).
- **The purchase question moves into the builder** and becomes its own turn, with no model call: « Construire ma routine autour » / « Il m'en reste peu » (its card next, view or add to cart, and it goes into the routine) / « Me concentrer sur ma préoccupation ». The Phase 1 question (still using / finished / a gift) is gone; old sessions read « still using » as « around ».
- **One treat** after the routine or after « Non » (`advisor.treat()`: knowledge « Petit plaisir », else the new config `treats`, masks and patches under €25).
- **« Ajouter au panier » on cards** with one size to buy (`variantId`; the widget posts to the shop's `/cart/add.js` and records `added_to_cart` through `/event`). The widget shows the follow-up as a second bubble. The block's strings in FR and EN.
- **The prompt got shorter:** the Phase 1 question rules and « offer a routine » are gone; the model is told only that a follow-up comes and what it does.
- **Tried with the live model** (`npm run advisor:try-flow`, replacing `advisor:try-purchases`; 4 scenarios × FR/EN, 3 runs). Faults found and fixed: no offer on a product page answered without a card; the reply asked a question beside the follow-up's; « Oui » rebuilt one product; the concern question lost its buttons after the offer; the model copied the follow-up's words; the purchase question still came with a second question (now a code-only turn). Seen once, not fixed: in English the model re-ran the engine through its tool and chose a serum over the product they were running low on.
- **Proven:** 345 storefront and advisory tests (new: `routine-flow.test.mjs`, engine tests for pinned and treats, the agent purchase tests rewritten for the builder). Root suite 3,632 pass, 0 fail; web typecheck clean; Theme Check on the block: no offences. **Not proven:** never run in the widget; the cart button never clicked on a store (VALIDATION_LOG 54).

## Product knowledge spreadsheet: measured repurchase (2026-10-13)

- Two grey, read-only columns after « Durée d'utilisation » in `data/advisor/qiriness-knowledge-template.xlsx`: « Rachat mesuré (semaines) » and « Détail de la mesure ». Measured on own-store orders (2024-05-17 → 2026-10-11): the median gap before a customer rebuys the same product and size, the middle half, the repurchases seen and the share of buyers who rebuy. Paid and kept lines only, marketplaces excluded, gaps under 7 days dropped, 10+ repurchases required: 40 of 94 rows filled, matched by handle (titles have changed since many orders). The grey legend now covers them.
- **Proven:** every other cell is unchanged (compared with the backup, columns shifted by two), the Routines and Rules tabs are identical, and the dropdowns moved with their columns. Aggregate figures only; no customer-level row left the database.

## Storefront advisor: which purchase to ask about, ties broken by price (2026-10-13)

- `purchaseToAsk` (`purchase-turn.mjs`): most recent first, then the product bought most often, then the more expensive (current shop price, cheapest variant). Before, a same-day tie went to whichever line came first. The price is not shown to the model. 1 new test.

## Storefront advisor: purchase history, Phase 1 — the consultant asks about what you bought (2026-10-13)

A signed-in customer's past purchases now reach the consultation, as questions rather than assumptions. Off unless `STOREFRONT_CHAT_PURCHASE_HISTORY=on`.

- **The reader** (`storefront-chat/purchase-summary-repository.mjs`) is the one storefront file that reads orders. It reads the signed shop's orders for the signed customer: online store only (marketplaces from `sales_channels`), with cancelled and deleted orders left out. Named columns only, no personal or order-total field. Each read writes a `data_access_events` row (hashed id, counts), and a read that cannot be logged is not used.
- **The summary** (`summarisePurchases`): per product, the first and last day, the orders that held it, `free_gift` (every line €0) and `returned` (nothing kept).
- **The turn** (`purchase-turn.mjs`): read only on a consultation turn, a purchase chip or a message about past purchases, with a 1.5 s cap and a 10-minute cache per customer. It asks about the latest purchase the customer paid for, kept and can still buy (at most two questions a conversation), with chips « Je l'utilise encore / Je l'ai terminé / C'était un cadeau » (or in English). The answer is kept in `context.advisor.purchases`. A routine step filled by a product they still use is marked `customer_already_uses_it`.
- **The prompt** gets a PURCHASES block (names, days, counts, flags, what the customer said) and rules: a purchase is never a profile, there are no order numbers or amounts to mention, and order status still goes to customer service.
- `MERCHANT_DATA_USE_DISCLOSURE.md` states the new use. `T.ORDER_LINES` added to `tables.mjs`.
- **Proven:** 21 new tests, 7 of them through the agent with a scripted model: one read per consultation, none on « Bonjour », chips in French and English, the answer recorded and not asked again, gifts never asked about, a failed read leaving a normal reply. Root suite 3,591 pass, 0 fail (3,578 with these changes stashed. The Phase 0 run earlier the same day counted 5,617; why the totals differ was not investigated). Web typecheck clean. **Not proven:** no real order has been read. A read of production orders was blocked by the permission check, Supabase's REST API is restricted until 2026-10-15, and the dev store has no orders in the database (VALIDATION_LOG 52).

## Storefront advisor: purchase history, Phase 0 — who is asking (2026-10-13)

The advisor can now tell a signed-in customer from an anonymous visitor, safely, and the rule for what it may ever read of their purchases is code. It reads nothing yet: Phase 1 adds the reader. Approved by the owner the same day.

- **Identity from the signature only.** `storefront-chat/customer-identity.mjs` takes `logged_in_customer_id` from the app-proxy query the route has already verified. Never from the body. Off unless `STOREFRONT_CHAT_PURCHASE_HISTORY=on`.
- **One conversation, one person.** A signed-in customer's replies carry `context.identity`, an HMAC of shop + id (no migration, no stored id). Another customer, or the same tab after signing out, gets a new session. The widget drops its stored bubbles when the theme's viewer changes (`viewer` in the embed config).
- **The model's view of purchases is a fixed shape.** `purchase-summary.mjs` (`toPurchaseSummary`) keeps product, title, first/last day, count, returned and free-gift flags, and drops everything else.
- **The data rule is a test.** `data-access.test.mjs` fails if any storefront file but the future purchase reader names `customers` or `orders`.
- `npm run storefront:chat -- --customer <id>` signs a request as a test customer.
- **Proven:** 12 new unit tests; root suite 5,617 pass, 0 fail; web typecheck clean. **Not proven:** nothing ran on the dev store. Supabase's REST API is restricted until 2026-10-15, and Theme Check was not run on the embed change.

## Storefront advisor: a model reader backs up the lexicon (2026-10-12)

The lexicon reads only the phrasings written into it. When it reads part of a message, the engine decides from a partial profile, and the reply model never corrects it. « My skin feels really tight and dull lately » was read as « dull » alone, and the engine recommended a firming serum.

- **The lexicon now says what it did not understand.** `residueOf` returns the words left once every pattern, marker and filler word is removed: « my face feels like sandpaper » leaves « sandpaper ». Fillers are a list in each language table.
- **The reader** (`storefront-chat/profile-reader.mjs`) is one structured model call. It reads the message into the shop's own profile values, before the engine decides. It runs only on a consultation turn where the lexicon left words unexplained or read nothing. It never runs for a chip, a product question or a policy or cart question. Its values merge as `model_inferred`, so the lexicon wins any conflict. A failure or a timeout (2.5 s) leaves the turn as it was. The trace records `advice.reader` (reason, status, ms, fields added) but never the words. Its tokens count on the assistant row.
- **Reasoning off for the reader.** `completeWithTools` takes an optional `reasoningEffort`. At the model's default effort, readings took 2.2–3.9 s and 2 of 8 timed out. At `none`, all 8 took 0.9–1.8 s, with the same or better readings.
- « tight » with an adverb in between (« feels really tight ») is now in the English lexicon.
- **Measured.**
  - Replayed on the 172 stored dev-store messages, the reader would run on 7 (4 %): a Spanish message, typos (« creme nbuit … peuax sensibles », « chereche »), and product names the dev catalogue lacks. All 39 messages judged « not a consultation » are orders, delivery, prices, stock or a prompt-injection attempt.
  - Live on `gpt-6-luna`, 8 of 8 read correctly: « papier de verre » and « sandpaper » → dryness, « white bumps » and « breaks out » → imperfections, the Spanish message → sensitive, « tight and dull » → both. About 600 input and 35 output tokens each.
  - `eval:advisory` 47/49 (the « tight and dull » case added in both languages). Root suite 5,540, 0 failures. Web typecheck clean. Not yet seen in the widget (VALIDATION_LOG 51).

## Storefront advisor: French and English, everywhere (2026-10-12)

The owner's first rule for the chatbot: everything works at least in French and English (together about 99 % of customers). The dev-store conversation of 2026-10-08 showed it did not. « Can we build a full routine together? » never started the routine builder, and an English speaker got French chips. Every deterministic layer was then tested in both languages, and each English gap found was fixed. Chatbot only; nothing in the email agent changed.

- **Consultation lexicon.** `advisory/lexicon.mjs` is one engine over two tables of the same shape, `lexicon-fr.mjs` and `lexicon-en.mjs`. All tables run on every message, because customers mix languages and a one-word answer (« Tache », « Dry ») has none of its own. English word order is handled (« very dry and dehydrated skin »). A test fails when one table has a key the other lacks.
- **Exclusions are one ingredient in every language.** `advisory/ingredients.mjs`: « sans parfum » and « fragrance-free » both store `fragrance`, which excludes a product listing « Parfum ». A value stored before (« parfum ») still expands to its group.
- **The routine builder starts in words, in both languages.** « Can we build a full routine together? » and « On peut construire ensemble une routine ? » now start it; « can we do a full routine? » still only sets the scope.
- **Chips in the customer's language.** The 41 English concern labels were empty (they fell back to French). They are filled in `data/advisor/qiriness.json`, and a test requires every label in both languages. Chip language is now the message's language (`detectLanguage`), then the conversation's, then the page's. Before, it was always the store locale.
- **Policies and FAQs.** English routing words added: ship, dispatched, canceled, offer, deals, voucher, instalments, how long, worldwide, and others. FAQs are all French (9 documents), so the `search_faqs` tool now tells the model the FAQ language, taken from the documents. A product FAQ that shares no word with the question (an English question, French entries) now returns every entry, on-topic first; before, it returned only the first.
- **Shopping opening.** « What offers are available? » was read as a stock question, and « my code isn't working » as a code named « ISN ». Both are fixed in the server and the widget rule (`advisor-cart.js`).
- **Product names.** English puts the type after the name (« the Source d'Eau serum »), and its type words are English (cream, mask, toner, gift set, night). `toCatalogueWords` maps everyday care words to the form the catalogue uses, in either direction. References (« the two », « the first two », « this cream », « it ») and the English shapes of discovery were added. Common words are never typo-corrected: « your » had become « jour ».
- **Proven.** Live catalogue, no model:
  - `eval:resolution`: 123/123 (French 71/71, English 52/52), 0 silent wrong picks.
  - `eval:advisory`: 45/47 (French 23, English 24) and 0 rule violations over 3,936 profiles. The 2 failures are one French case and its English twin, both caused by the catalogue: « Voile Source d'Eau » is no longer in any moisturiser collection, so a combination-skin routine gets the standard Source d'Eau cream (VALIDATION_LOG 50).
  - Unit tests cover the same sentence in both languages, routing pairs (23 English policy cases, 12 shopping pairs) and label parity. Root suite 5,515 tests, 0 failures. Web typecheck clean.
  - **Not yet seen in the widget or with the live model** (VALIDATION_LOG 50).
- The Supabase REST API was restricted for exceeding the egress quota during this work. The evals ran over a direct database connection through a scratch shim; nothing in the repository depends on it.

## Migrations: one baseline, generated from production and proven by a fresh build (2026-10-13)

- **Found.** The repo could not build a fresh database. Applying the 98 files in order on an empty Postgres, 8 failed: redefined functions, a table created twice, views dropping columns. So a new deployment (another company, a dev project) could not be made from the repo.
- **Changed.**
  - `supabase/migrations/00_baseline.sql` (6,300 lines) and `00_baseline.catalog.json` are generated by `scripts/generate-baseline.mjs` (`npm run db:generate:baseline`) from the production catalogue, in dependency order:
    - extensions and the chat role with its settings, then text search;
    - functions (bodies unchecked at creation) and tables;
    - views topologically, then functions that take a table or view row;
    - indexes before foreign keys (one foreign key relies on a unique index);
    - triggers, RLS, exact privileges, comments.
  - The 98 old files are in `supabase/migrations/archive/`, never run.
  - Their 99 per-file tests are removed. `00_baseline.test.mjs` keeps what they checked against application code, read from the catalogue: 43 constraint ↔ constant mirrors, plus the `tables.mjs` names, `COLUMNS` projections, RLS, invoker views, chat grants, vector columns and `updated_at` triggers. `00_baseline.behaviour.test.mjs` is the old `_live` test, now on PGlite in every run instead of skipped.
  - Seeds left the migrations: `supabase/seeds/issue_families.sql` (61 had seeded only the shops that existed when it ran, which is none on a fresh database) and `carrier_aliases.sql`.
  - `@electric-sql/pglite` 0.3.11 is a dev dependency.
  - The workflow is in `docs/schema/database.md`, the rule in `docs/decisions/migrations.md`.
- **Proven.**
  - `npm run db:check:baseline`: a fresh build is **identical** to the committed catalogue and to production (`-- --production`) — 81 tables, 25 views, 77 functions, 195 indexes, 44 triggers, 487 comments, privileges and the chat role. One allowed rewording (`((A AND B) AND C)` → `(A AND B AND C)`) is listed with its reason.
  - The invariants test fails when a constant is corrupted.
  - `npm test` 3570 pass, 0 skipped (the drop is the removed per-file text assertions); web `tsc` clean.
- **Found on the way.** Every constraint that mirrors an app constant matches it in production: no drift. Three social tables keep `updated_at` in the app rather than by trigger; they are named in the invariant.

## Egress: every write whose result is discarded asks for no row back (2026-10-12)

- **Found.** Of 133 REST write calls, 58 were `await …;` statements that threw the response away while asking PostgREST for every written row. The hot ones: the ingestion direction fix on `ticket_messages`, the `llm_usage` insert, the forwarding store, blocklist hit counts, the social/TikTok syncs. The rest are dashboard admin actions and CLIs.
- **Changed.**
  - `supabaseUpdate` and `supabaseDelete` accept `{ returning: 'minimal' }`, as the other writers already did.
  - The 58 calls pass it. They were edited by script with an arity check, and 0 were skipped.
  - **Two were wrong and are reverted:** the forwarding destination insert and update (`forwarding-service.ts`) sit inside `withLabelCheck(() => …)`, and their rows ARE used. The scan had read "nothing before the call on its line" as discarded.
  - The 2 calls followed by `.catch(() => {})` discard the value too; there are no `.then` uses.
  - New `scripts/lib/rest-writes-minimal.test.mjs` fails on any discarded write without `minimal`. Proven by reverting one fix: it names `usage-store.mjs:40`.
- **Proven.** `npm test` 5604 pass / 1 skipped; web `tsc` clean; the diff holds nothing but these edits. **Not measured**: egress, until the block lifts on 2026-10-15.

## Analytics: order lines are a table (2026-10-12)

- **Changed.**
  - Migration `96_order_lines.sql`. `public.order_lines` holds one row per `orders.line_items` element, kept current by trigger. Scalar columns are the exact text `->>` returned, so values are unchanged by construction and a cast can never block an order write. `line_items` stays the snapshot.
  - Eleven functions (`insights_collection_sales`, `_country_product_sales`, `_inventory_exceptions`, `_product_customer_mix`, `_product_orders_per_customer`, `_product_pairs`, `_product_sales`, `_promotions`, `_sales_overview`, `open_orders`, `orders_list`) and `chat.order_lines` now join it instead of unnesting JSON. They were rewritten mechanically from the live definitions.
- **Proven, on production in rolled-back transactions.**
  - Fingerprints identical on all 386 calls.
  - Controls: a backfill missing first lines changed 71 calls; a wrong `product_id` changed 108. Every rewritten function moved under at least one.
  - `chat.order_lines` identical over all 19,126 rows, with the same columns and types. The backfill gives 19,126 lines = JSON elements.
  - Triggers: an unchanged save touches nothing, an edit rewrites, an insert adds, a delete cascades.
  - All-time reads are faster (`product_sales` 281 → 179 ms, `promotions` 226 → 164, `sales_overview` 112 → 81); 30-day reads are unchanged.
  - `npm test` 5604 / 1 skipped.
- **Harness bug found and fixed on the way.** `db-fingerprint.mjs` chose the most frequent `product_id`, which is null, so the two per-product functions matched nothing and had **no real coverage**, in 95 as well. It now picks the most-sold paid product, and both functions return 26–36 non-empty variants. **95 re-verified:** their pre-95 definitions, put back in a rolled-back transaction, give output identical to the live post-95 functions.

## Analytics: one definition of "the orders in this range", and a fingerprint to prove rewrites (2026-10-12)

- **Found.** The order filter for ranged insights is seven conditions: shop, not deleted, not cancelled, `[p_from, p_to)` in the shop's zone, channel include/exclude. It was spelled out in 10 functions. Seven more vary **on purpose**: `orders_summary`/`orders_series` read `order_fulfilment_timing` and count cancelled orders, `orders_by_channel` has no channel filter, and three have conditions of their own. Unifying those would have changed figures.
- **Changed.**
  - Migration `95_orders_in_range.sql`. New `public.orders_in_range(…)`: SQL, stable, one select, no SET, not definer, so Postgres inlines it. The 10 functions were rewritten **mechanically** from `pg_get_functiondef`: the seven conditions removed, the table swapped for the helper, everything else byte-identical. Only service_role may call it.
  - New `scripts/db-fingerprint.mjs`: calls all 51 analytics functions with arguments built from their parameter names and the shop's own data, 386 calls. It records counts and hashes, never rows. `--prelude x.sql` fingerprints a candidate inside a rolled-back transaction.
- **Proven, on production before applying.**
  - Fingerprints identical: the candidate, then the real migration file, both in rolled-back transactions. Two baseline runs were identical, so the harness is stable while data is frozen.
  - **Negative control:** the helper without "not cancelled" changed 45 calls in 8 of the 10 functions. (`product_pairs` and `product_orders_per_customer` were not sensitive to it; their coverage is weaker.)
  - Timing 1,244 → 1,248 ms over the ten.
  - As service_role the functions answer; anon and authenticated are refused as before.
  - `npm test` 5584 pass / 1 skipped.

## Management chat: every migration is checked against what the chat relies on (2026-10-12)

- **Why.** The chat model queries the 14 `chat` views as its own role and learns them only from their names, types and comments. A migration could break a view the chat role runs (a grant, a function inside a view) or change what the model is told, and nothing would fail until a question did. The analytics rewrite (D4) is next, so this guard comes first.
- **Changed.**
  - `scripts/lib/chat-contract.mjs` + `scripts/check-chat-contract.mjs` (`npm run db:check:chat`, `--update` to accept). Every `chat` view is run as the chat role: one row, counted, inside a rolled-back read-only transaction, with no row data read out. The rendered schema text is compared with the committed `supabase/chat-contract.snapshot.txt` (182 lines, 14 views).
  - `apply-supabase-migration.mjs` runs the check after every migration and fails the command when it does not pass.
- **Proven.** Against production as the chat role: 14 views run and the text matches the snapshot. With one comment altered in the snapshot, it reports exactly that line and exits 1. Six unit tests cover a failing view, a changed line, a missing snapshot and the count-only query shape. `npm test` 5565 pass / 1 skipped.

## Reusability: carrier names fold by data, and the schema map is checked (2026-10-12)

- **Found.** A scan of live function bodies and `chat` comments on production for business names: the only runtime literal left was `normalise_carrier`'s CASE (COLISSIMO, LA POSTE, CHRONOPOST, MONDIAL RELAY…). `21_chat_vip.sql`'s marketplace array is a superseded copy; 60 replaced it with a `sales_channels` lookup.
- **Changed.**
  - Migration `94_carrier_aliases.sql`: a `carrier_aliases` table (pattern → canonical, by position), seeded with exactly the old rules. `normalise_carrier` now reads it as `security definer`, so the chat role still needs no table grant. It matches with `strpos`, not LIKE, and is now `stable` (no index uses it). The chat column comment no longer lists carriers.
  - `docs/schema/database.md`: rows for `ticket_case_state`, `support_parameters`, `dropped_mail_clears`, `dropped_mail_list`, `social_audience_manual`, `social_post_manual_metrics` and `carrier_aliases`.
  - New `scripts/lib/schema-docs.test.mjs` fails when a name in `tables.mjs` is missing from the map. It would have caught the two dropped-mail objects.
- **Proven.** On PGlite with the real baseline, 17 and 94 (twice): all 12 distinct carrier names in production fold exactly as today. A new alias row changes the output with no SQL edit. The chat role cannot read the table, yet the function and `chat.fulfilment_timing` still answer it. `npm test` 5559 pass / 1 skipped.

## Schema: sixteen views nothing read are dropped (2026-10-12)

- **Found.** 16 views in `06_analytics.sql` are the whole-book, pre-range versions of Insights figures. Examples: `fulfilment_summary`, the seven `fulfilment_by_*`, `support_by_category`, `support_purchase_*`, `agent_pipeline_funnel`, `investigation_verdicts`/`_evidence_gaps`, `llm_usage_*`. `11_insights_ranges.sql` gave each a ranged function twin, and the dashboard reads only those. No code, test, prompt, other view or function (public or `chat`) reads them; checked by a code scan and a body scan on production.
- **Changed.** Migration `93_drop_superseded_views.sql`. The baseline no longer creates them (06: 4017 → 3497 lines). `tables.mjs` no longer names them. `docs/schema/database.md` lists what remains. Function comments that mention one by name ("the ranged twin of fulfilment_summary") are left as they are in the live database.
- **Proven.** `93_drop_superseded_views.test.mjs` asserts each view is gone from the baseline and from `tables.mjs`, and that nothing left reads one. The edited baseline still applies from empty on PGlite, then 92 and 93, each twice: 11 public views remain. `npm test` 5533 pass / 1 skipped; web `tsc` clean.

## Nightly sync: a write that changes nothing is not written (2026-10-12)

- **Measured.** Between the last two nightly runs, **14 of 61,452 customers and 12 of 6,168 orders** changed in Shopify. The nightly still rewrote all 67k rows: 2.08M customer updates and 231k order updates since 2026-08-07, with the `customers` indexes (26 MB) bigger than the table (21 MB). Every rewrite also moved `updated_at`, which the worker's change gate, `changedOrderRefs` and the customer lookup each read as "changed". After every nightly they redid their work over the whole table.
- **Changed (migration `92_skip_unchanged_sync_writes.sql`, unapplied).**
  - A BEFORE UPDATE trigger on `customers` and `orders` drops an update that would change nothing but `synced_at`/`updated_at`. That includes the nightly's `ON CONFLICT DO UPDATE`. The generated `on_email_marketing_list` is excluded from the comparison, because a BEFORE trigger sees it uncomputed. It is derived from compared columns, so nothing is lost.
  - `insights_freshness` reports orders/customers "synced" as the later of the newest row change and the last **completed** nightly. Without that, a quiet night would show as stale after 30 h.
  - `synced_at` on these two tables now means "last written", not "last seen". Nothing reads it for them; `deleteExpiredOrders` uses `retention_delete_after`.
- **Proven.**
  - The repo's real baseline plus 92 (applied twice) on an in-process Postgres (PGlite 0.3.11). An unchanged customer upsert affects 0 rows and keeps its `synced_at`. A changed `rfm_group` is written. The generated column is still recomputed on a real change. Orders behave the same way. Freshness returns the last completed nightly when no row moved.
  - `92_skip_unchanged_sync_writes.test.mjs`. `npm test` 5489 pass / 1 skipped.
  - **Not run** on Supabase: the dev project no longer exists (`tenant not found`), and the Barbara Gould host is IPv6-only from here.

## Database load: full-table reads page by key, not by offset (2026-10-12)

- **Found.** Ranking `pg_stat_statements` by buffer blocks (since 2026-08-07): one statement was **71% of all buffer reads**. That was `supabaseSelectAll` paging `customers (id, email)` with LIMIT/OFFSET: 16,018 calls, 501M blocks, 1,699 s of database time. The same pattern on `customers (id, shopify_customer_id)` was second, at 130M. An offset makes Postgres read and discard every earlier row, so one pass over 61k customers costs O(n²).
- **Changed.**
  - `supabaseSelectAll` pages by keyset (`id=gt.<last id>`) on its default `id.asc` order. If the caller's select leaves `id` out, it is fetched for the cursor and stripped, so every caller gets back exactly the columns it asked for. Another sort order, or a filter on `id`, keeps offset paging.
  - New `scripts/lib/postgrest-paging-fake.mjs` serves test pages as PostgREST does (id order, cursor, Range, 1000 cap). The six test fakes that sliced by `Range` alone now use it.
  - Migration `91_redundant_indexes.sql` (**unapplied**) drops three indexes another unique index already provides, and the baseline no longer creates them.
- **Proven.** On production, read-only `EXPLAIN ANALYZE`: page 61 is 72 ms / 61,452 blocks by offset and 2.7 ms / 1,010 blocks by key. A full pass is 2,028,954 blocks by offset and 62,093 by key (33× less). New client tests cover the cursor, the id strip and the offset fallback. `npm test` 5464 pass / 1 skipped; web `tsc` clean. **Not proven** through PostgREST itself, which is blocked until 2026-10-15.
- **Likely side effect, unmeasured.** `insights_freshness` averaged 2.3 s over 1,614 calls but runs in 18 ms on an idle database. The difference is most plausibly CPU contention from these scans.

## Docs: the per-session read drops from ~52k tokens to ~3.5k (2026-10-12)

- **Why.** `APP_SCHEMA.md` (read every session) had grown to ~51k tokens, and `DECISIONS.md` to ~210k in one file.
- **Changed.**
  - `APP_SCHEMA.md` is now a ~2k index. The map, database, surfaces and worker sections moved verbatim into `docs/schema/*.md`.
  - `DECISIONS.md` is a ~700-token index. Its 28 sections moved verbatim into `docs/decisions/<area>.md`, with headings unchanged, so the 78 `DECISIONS.md § <heading>` citations in code resolve with `grep -rn "^### <heading>" docs/decisions/`.
  - `CHANGELOG.md` keeps entries from 2026-09-12 on, newest first. Some had been appended at the bottom and are now in date order. 127 older or undated entries are in `docs/archive/CHANGELOG-to-2026-09-12.md`.
  - `VALIDATION_LOG.md` moved its 8 struck-through RESOLVED/FIXED/APPLIED/VALIDATED items to `docs/archive/VALIDATION_LOG-closed.md`.
  - `AGENTS.md` and `CLAUDE.md` describe the new layout.
- **Proven.** Every move was done by script with a content check: all `###` headings present exactly once, and the body text identical apart from blank lines and `---` separators. Nothing was reworded. The one hand-written part is the new `APP_SCHEMA.md` index.
- **Sizes (~tokens).** `APP_SCHEMA` 50.8k → 2.0k; `DECISIONS` 210.5k → 0.7k (+ section files); `CHANGELOG` 143.4k → 68.6k; `VALIDATION_LOG` 46.1k → 39.5k.

## Egress: three writes stop returning rows nobody reads (2026-10-12)

- **Measured.** `pg_stat_statements` since 2026-08-07, sized on live rows. Live re-measurement is blocked: Supabase restricted the project over egress until 2026-10-15.
- **Changed.**
  - `ticket-record.mjs` `patch()` (every ticket write except `linkOrder`) returns no row. It used to return the full ticket (~3 kB avg) on ~15.6k calls a day, the largest single egress statement. All 45 call sites only `await` it.
  - `recordDataAccessEvent` (~915 a day) returns no row; `supabaseInsert` gained the `{ returning: 'minimal' }` option the other writers already had.
  - `spam-body-backfill` `saveBody` (~254 a day) no longer gets the body it just wrote echoed back.
- **Proven.** A new `ticket-record` test pins `returning: 'minimal'` (fails on the old code). `npm test` 5456/5456; web `tsc` clean. **Not proven** in production: the before/after egress comparison waits for the block to lift.
- **Not done.** Flipping every write helper's default to `minimal` (`docs/database-refactor-plan.md` X1): about 133 call sites, some through injected transports, so it is done call site by call site.

## Compliance: a customer redact searches every customer, not the first 1000 (2026-10-12)

- **Found.** `findMatchingCustomerRowIds` (`scripts/lib/shopify-compliance-webhooks.mjs`) read the shop's customers in one PostgREST request, which stops at 1000 rows silently. On production's 61,452 customers a `customers/redact` searched an arbitrary 1000 and reported 0 deleted for anyone else. `processShopRedact`'s deleted count had the same cap (the delete itself cascades and was correct).
- **Changed.** Both read through `supabaseSelectAll` (paged). Matching stays in JS, so no email or phone reaches a request URL or the API logs — a server-side `ilike` would also have been unsafe: 2,207 stored emails contain `_`, a LIKE wildcard.
- **Proven.** New test puts the match on row 1501: fails on the old code (`expected 1, actual 0`), passes now. `npm test` 5455/5455. **Not proven** with a real Shopify redact delivery.

## Shop switcher: a menu of the other shops' dashboards (2026-10-12)

- **Why.** A second shop (Barbargould) gets its own deployment, Supabase project and accounts, so there is no shared session to switch. The switcher is a list of links, not a context change.
- **Changed.** `scripts/lib/shop-links.mjs` parses `SHOP_LINKS` (`Name|https://host`, comma separated; malformed or non-http(s) entries skipped, duplicates dropped) and marks the one matching the request host. `/api/auth/me` returns it as `shops`; `UserMenu` draws « Switch shop » with the others, only when there are any. Strings in `en.ts` / `fr.ts`.
- **Proven.** `shop-links.test.mjs` (6 tests) pass; `tsc` clean. **Not proven in a browser** (not checked: Chrome use is limited) or with `SHOP_LINKS` set on a real deployment.
- **To use.** Set the same `SHOP_LINKS` on both Vercel projects; unset, nothing changes. Signing in again on the other shop is expected.

## Egress: the drafting passes stop re-reading what they refused (2026-10-11)

- **Measured first.** A `pg_stat_statements` comparison over an hour of production, then each repeated read sized on live rows. The two drafting passes were ~270 MB of the ~450 MB a day: 210 kB a poll, mostly the full case files of the 28 cases waiting on us and the threads of 6 candidates refused every poll.
- **Changed (`agent/src/drafting/draft-runner.mjs`, `agent/src/index.mjs`).**
  - The queue is decided on four narrow columns; full case files are read for the claimed rows only.
  - Refused candidates are remembered per pass until their ticket, case file or case version moves, or for 15 minutes.
  - The brand voice is read once a poll instead of twice.
- **Proven sealed on live data:** 210 kB per poll before; 153 kB on the first poll after and 24 kB on the next, with the same refusals for the same reasons. That is ~43 MB a day instead of ~270. Full test suite passes, 8 new tests (`draft-refusals.test.mjs`).
- **Then the rest of an idle poll**, measured by running the whole worker sealed (reads real, writes faked, Graph empty, no model):
  - the customer index is rebuilt only when customers changed;
  - forwarding runs behind the change gate;
  - the reply pass drops two jsonb columns it never reads;
  - the cutover date is read as one key;
  - delta-cursor saves return nothing;
  - the brand voice is re-read only when edited.
- **Result:** 41 kB → 33 kB per idle poll, about 42 MB a day for the worker, down from ~350 MB.
- **Not done, measured:** `mail_jobs` is checked every ~6 s (~15k small requests a day). Paged reads end with an empty extra request. The dashboard's share is unmeasured: the sample hour was a quiet Sunday.

## Social media report integration (2026-10-09)

- Added a report download card below the organic All-platforms overview, with calendar end month, MoM/6m/12m comparisons and platform inclusion checkboxes. Downloaded HTML retains revision 6 styling, editing, sections, branding, images, print/PDF and pagination; platform checkboxes also work inside the editor.
- Connected enabled shop accounts, daily activity, dated post/audience observations, post tags, platform engagement bases and saved colour bands. Live unique reach is reused only for supported complete periods on one Instagram account. Missing historical evidence stays unavailable. Reports contain aggregate social metrics and brand captions only.
- Verified focused adapter/band tests and related social/access regressions, TypeScript, ESLint and the production build; Chromium checks cover all periods, inclusion, exact configured shading, historical snapshot exclusion, editing/reopening, 90-post tables, long commentary and PDF generation. The supplied stylesheet is asserted byte-identical. Real authenticated exports and provider reconciliation remain in VALIDATION_LOG.

## TikTok connection and worker sync (2026-10-09)

- Reused Clara's TikTok Login Kit/Display API client in Qiriness. Added connect/reconnect/disconnect and Sync now through the existing signed OAuth routes and `sync_social` queue. The existing worker, nightly and CLI share the TikTok sync; GitHub Actions now forwards the two TikTok app secrets.
- Added migration 85 for TikTok provider/account/band constraints, follower reads and a service-role-only Vault rotation RPC. Tokens rotate before subsequent requests; original connection attribution is retained. Sync verifies login identity, snapshots current followers, pages public videos for a year, preserves manual annotations, and leaves unsupported daily metrics null. Reconnects preserve tracking/engagement choices; old login history is retained with tracking disabled.
- Added TikTok platform/report support and English/French labels. New accounts use views-based engagement. OAuth completion now enforces its signed user binding as well as shop/browser/provider binding.
- Verified 118 focused social/report/migration/worker tests, including a claimed TikTok job executing the real sync against dummy API/database responses. Dashboard TypeScript, lint and production build passed; the first build hit a transient Next.js page-cache failure and the retry completed. Migration 85, approved TikTok app credentials, production OAuth and worker/provider reconciliation remain open in VALIDATION_LOG. No live TikTok connection or deployment was performed.

## TikTok migration applied (2026-10-09)

- Applied `85_tiktok.sql` to the verified Qiriness Supabase project `gvgcvftjtgtnpkdonooh` through the existing migration runner; PostgREST schema reload requested.
- Verified the four TikTok constraints, widened follower read, security-definer/pinned-search-path token refresh and service-role-only execute permissions. Social table counts were unchanged: 1 connection, 10 accounts, 731 account-day rows, 60 posts, 8 bands. No tokens or personal records were fetched for verification. Live OAuth, token rotation with real TikTok credentials and web/worker deployment remain pending.

## Historical social report post tables fixed (2026-10-09)

- Reproduced December 2025's empty table in the actual renderer: a post published in December but synced in October was excluded by the historical observation cutoff. A read-only Qiriness audit confirmed 11 Instagram and 11 Facebook December posts, all observed later.
- Connected exports now select posts by publication date and display latest stored lifetime figures with observation dates and an explicit distinction from period-only activity. Daily totals and strict imported historical-snapshot behavior remain unchanged; the supplied stylesheet is unchanged. No migration or production data write was needed.
- Verified the real stored December data through the browser renderer using anonymized IDs/captions: 22 post rows, Instagram 422,383 views / 1,069 interactions / 11 posts, Facebook 11 posts with unavailable daily views preserved as null. Added adapter and browser regressions; six adapter tests, existing editing/pagination/PDF browser checks, TypeScript, lint and production build passed. Fix is local; deployment and a fresh authenticated download remain pending.

## Social report audience, follower and comparison wiring (2026-10-09)

- Connected the latest dated audience snapshot (gender, age, countries and cities) and daily follows/unfollows previously omitted from the report query. Followers now use dated snapshots independently of unrelated activity coverage; net changes prefer fully measured daily flows, otherwise a labeled snapshot delta. Later current counts are never substituted for missing historical endpoints. Manual post non-follower percentages retain their entered value with the unrecorded denominator disclosed.
- Shared pure period calculations with the offline renderer; verified actual adjacent 1/6/12-month values and calendar boundaries, including negative net changes and a leap-year comparison. Annual trends now span 12 months. Added current/previous per-metric availability explanations for incomplete history, unsupported unique counts, missing snapshots and unavailable splits/activity times. The supplied stylesheet is unchanged.
- Read-only live audit/browser checks matched December net change -49, September Instagram views 2,395 / net -186, and Apr–Sep views 20,309 / net -841. Missing early October 2025/older history correctly blocks incomplete comparisons. Eleven adapter/availability tests, report browser regressions, editing/pagination/PDF checks, TypeScript, lint and production build passed; deployment and reconciliation against Meta remain pending. Temporary live audit data/scripts were removed; maintained tests use dummy data.

## Social report presentation corrections (2026-10-09)

- Country audience cards exclude cities; removed lengthy current/previous availability sections and shortened post observation labels.
- Post captions use one-line ellipsis with full text on hover. Original report styles remain intact with scoped overrides.
- Best posting hours/days share the dashboard calculation and update with the offline report period using publication timestamps, timezone, average engagement and post counts.
- Verified 19 focused tests, browser report checks, editor/PDF/pagination, lint and TypeScript. Deployment and a fresh authenticated export remain pending.

## Production blank-report repair (2026-10-09)

- Reproduced fresh production-generated HTML failing with `w is not defined`: minification renamed external posting-time constants that were missing from the embedded script.
- Moved those constants inside the shared posting calculation so its serialized function contains all dependencies. Added a maintained production-bundle browser regression covering rendered posts, activity and period controls.
- The exact production regression now passes, as do 19 focused tests, source browser wiring, lint, TypeScript and production build. Deployed verification follows the repair merge.

## Social posts: views for older posts, rank by date, the team's own tags (2026-10-08)

- **Three engagement rates (migration 82).** Interactions ÷ followers, ÷ reach or ÷ views, chosen per platform (one at a time, default reach) from a selector on each platform's Profile and Posts views. Every post's rate, the per-platform figures and the KPI follow it. All platforms shows the nine best posts of the period as cards, ranked by each post's own platform rate (the basis is on the card); the table stays on the per-platform view. Platforms on different bases are not pooled into one KPI, which says why. On real data, Instagram reads 5.24 % by reach, 2.09 % by views, 0.12 % by followers. Facebook reads 0.04 % by followers and nothing by reach or views until `read_insights` is granted.
- **Colour bands (migration 83).** Per platform, each post metric can be coloured low / medium / high from two limits (below the first is low, the second and above is high). The limits are measured as a fixed number, a % of followers, or a % of the median post of the period (the engagement rate: fixed or median only). Suggested start: views 50 % / 150 % of the median, reach 100 % / 300 % of followers, engagement rate 3 % / 10 %; the other metrics start off. Edited in a « Colour bands » panel above the per-platform table; each cell also says its band in words for readers who cannot see colour. Pure rules in `scripts/lib/social-bands.mjs`.
- **Layout fixes.** The engagement-rate choice moved from the table area to the top right, under the platform controls (`SocialHeader`). The tag menu is drawn in a portal on `<body>`: positioned inside the table it opened in the middle of the page whenever an ancestor had a transform. A divider now separates the header's sync row from the Meta row.
- **Top 9 redesigned, platform colours.** Cards are three to a row (two, then one on narrow screens), each with the platform's icon instead of its name, the type, the rank, views / likes / comments as icon figures, the rate with its basis, and « View post ». Instagram pink, Facebook blue and TikTok yellow are tokens (`--social-*` in `globals.css`): they edge the cards and the All-platforms platform cards, and on a per-platform screen they set `--chart-line` / `--chart-area`, so the trend chart and every bar list take the platform's colour. TikTok has a colour and an icon but no connector yet.
- **Non-followers reached, typed by hand (migration 84).** Meta gives no per-post figure, so the Posts table has a Non-followers column the team fills from Instagram's own app: click the cell, type 0–100, Enter. Empty clears it. The sync cannot overwrite it. Columns now read Views, Reach, Eng. rate, Likes, Comments, Shares, Follows, **Total engagement**, Non-followers.
- **Not built (from the API): share of non-followers reached per post.** Meta refuses the follower breakdown for every post metric (`Incompatible breakdowns (follow_type)`, checked on a feed post, a reel and a carousel). It exists only for the whole account.
- **Later the same day:** « image » reads « Static » (« Statique ») in the Posts table, display only. A per-platform **Content activity** section sits under Audience in the Profile view: posts by type, posts by tag (with an « Untagged » row), and the best hours and weekdays. Peak times rank the hours and days by the average engagement of the posts published then, in the shop's timezone, because Meta timestamps no like or comment. A slot needs two posts to be ranked unless none has. The counts cover the posts listed (200 at most). Facebook's engagement is likes + comments + shares until `read_insights` is granted.

- **Why no post had views.** All 60 stored posts (31 Facebook, 29 Instagram) had null views, reach and engagement. Insights were read only for posts of the last 30 days (90 on a first sync), and every post on the connected accounts dates from 2025-10-15 to 2026-03-16. Their insights had never been requested once.
- **Fix.** `social_posts.insights_at` (migration 81) records when Meta last answered a post's insights. The sync now also reads every never-read post once, whatever its age, newest first, at most 50 per account per sync (`POST_BACKFILL_PER_SYNC`).
  - A post refused for want of a permission is not stamped, so it is retried once the permission is granted.
  - An Instagram post Meta cannot answer at all, such as one published before the account became a business account, no longer adds every metric to the skip list for its media type. Before this, one such post blinded the rest of the sync.
- **Ranking.** # is still the post's place in the current sort. Clicking # sorts by date posted (1 = newest), and ties in any column fall back to newest first.
- **Manual tags.** There is a new Tags column with a « + » editor: tick a tag, type a new one and press Enter, or delete a tag everywhere (two clicks). A tag filter also offers « Untagged ». Tags are written at once through `/api/insights/social/tags`, and read live rather than through the 15-minute Insights cache.
- **Proven:** migration 81 applied, and a live round-trip worked: a duplicate name in another case is refused, a re-link is idempotent, and deleting a tag cascades to its links. Sync tests cover the backfill, the not-again rule and the skip-list fix. Web typecheck is clean. **Not yet seen:** real views on these posts. That needs the worker deployed and a Meta sync run (VALIDATION_LOG 49).

## Storefront advisor: the beauty consultation — profile, Qiriness playbooks, merchandising, events (2026-10-07)

Chatbot only. Nothing in the email agent, its prompts, tickets or the dashboard changed. The one shared-app change is that the middleware lets `/api/storefront/event` through (same guards as `/api/storefront/chat`).
- **Conversation first.** « J'ai la peau sèche et je commence à avoir des rides » becomes `skin_type: dry` and `primary_concern: early_signs_of_ageing` through a French lexicon before the model is called. Each profile field keeps its value, source and confidence. Chips appear only when the engine has a question, and they fill the same profile (`quick_choice`).
- **Qiriness playbooks as data.** The 11 playbooks supplied today are in `data/advisor/qiriness.json`, loaded by `npm run advisor:load` into three new tables (migration 80). Families, slots, concerns, textures and areas resolve through collections, tags, care types and name words. There are no product ids, and every reference resolves on the live catalogue.
- **Recommendation engine** (`scripts/lib/advisory/`, channel-free, 0.1 ms):
  - hard eligibility: stock, area, men only on explicit request, bundles, exclusions;
  - the playbook by area then concern, with one distinguishing question when two are plausible;
  - steps for the scope, minus the current routine;
  - suitability: concern > sensitivity > secondary; skin type chooses the texture; age at most 0.05;
  - then the preferred family, then a merchandising tier, only within a tie window.
- **Routine builder** (« Construire ma routine »): it asks only the fields whose answer would change the routine, in the brand's priority order. It never asks sex or age, never asks twice, and ends in a routine.
- **Analytics:** `advisory_events`, channel-aware (`storefront_chat` now, `email` reserved), with codes and ids only. Card clicks arrive by beacon.
- **Measured** on the live catalogue (`npm run eval:advisory`): 21/21 French conversations, and 0 violations of the brand's rules across 3,936 profile combinations. Tests: 5,222 pass (23 new advisory unit tests, 7 chat-turn tests, 24 migration tests). Web typecheck clean.
- **Applied and loaded the same day:** migration 80 and the 11 playbooks. Signed requests to a local server proved free text, ambiguity with chips, the routine builder and the events. Two fixes came out of that: a treatment step needs a concern match, and a targeted reply hides the steps passed over. Not yet seen in the storefront widget (VALIDATION_LOG 48).

## Dev-store conversation fixes: policies after a pause, offer names, « why this offer and not that one » (2026-10-07)

From one conversation on the dev store (2026-10-06), diagnosed from the stored traces.
- **Policies « unavailable » after any pause.** The agent was served stale while it refreshed, but its policies expire at the same five minutes, so the first question after a pause found none (payment in three instalments, with an active `payment_policy`). Now it refreshes a minute early and is never served past its lifetime.
- **« TEST02 » became « ce code ».** The code backstop masked an automatic offer's name. Public automatic offer names are now exempt, and are loaded before the backstop even when no shopping tool ran. Real unreturned codes are still masked.
- **« pourquoi TEST02 ne s'active pas » → not found.** A « code » that is a public automatic offer's name now evaluates that offer.
- **TEST02 always « unknown ».** Its spend threshold carries no currency, and the catalogue currency was only trusted for the dashboard shop. The dev catalogue's shop now counts too.
- **« Why did September Rose apply and not the free Eau Qi? » fetched nothing** (no matching keyword). A shopping question with a cart now always gets the cart and its evaluation, and every cart evaluation comes with `simulate_offers`.
- **A product's FAQ answers questions its headings don't word.** `get_product_policy` matched keywords against FAQ questions only. « Comment utiliser le masque LED avec la télécommande ? » shared one word with « La télécommande de mon masque ne fonctionne plus », and the usage steps sit in the answers. When no single question matches, it now returns that product's entries that share words with the question (answers included), most relevant first, within 6,000 characters (`product_faq_digest`). Replayed on the real mask FAQ: 5 entries, about 4 KB, including the remote and the session steps.
- **Product FAQs reach dev products (dev only).** « Comment utiliser le masque LED avec la télécommande ? » found no FAQ on the dev store: the FAQ is linked to the main store's product id. Under a dev catalogue, the lookup now maps by handle (`masque-led-visage`: 0 records → 12), and the records carry the dev id too (the tool keeps only records listing the product asked about; the first version missed that). Production is unchanged.
- **A private code gets reasoning, not « cannot confirm ».** « J'arrive pas à appliquer QIRINESS10 » now comes with `cart_reasoning`: applied offers that refuse other order/product/shipping discounts, the 5-code limit, else the usual conditions. Nothing about the typed code is read. The customer's own typed code is no longer masked as « ce code ».
- **Stacking rules are stated, not implied.** Production checked through the Admin API: « Shopify » plan, not Plus, so one product discount per item. Offer and evaluation results carry `stacking_rules`, so « can I combine two promotions on one product? » is answered even without a cart.
- **Offers described by what they do.** Offer data now carries the reward items and what a Buy X Get Y requires (`requires`). Customers describing an offer (« l'offre qui donne une Eau Qi dès 65 € ») are matched to it (`mentioned_by_customer`). Replies lead with the description, not the internal name, and say « Shopify kept the best offer for your cart » without a price breakdown (`not_chosen_by_shopify`).
- **A Buy X Get Y whose items take a better offer** is `line_already_discounted` (`blocked_by`), not « spend more ».
- **Proven:** the question replayed offline on the synced dev data. The opening now carries: TEST02 `line_already_discounted` by September Rose, and the best combination (September Rose on everything −116,66 € vs TEST02 + September Rose on the rest −111,09 €). Root suite 5,165, web typecheck. **Not yet re-run in the widget.**

## Egress: the draft stage reads its context only when it writes a reply (2026-10-07)

- **Measured (2026-10-07, live):** an idle worker still downloaded about 360 MB a day. Both draft passes, run on every poll (about every 33 s), each re-read promotions, company policies, policy links, pinned articles and parameters. That is about 69 kB a read, nearly always for nothing, and it accounts for the 181 MB PostgREST egress by morning.
- **Change:** `runDrafting({ loadContext })` loads them the first time a candidate reaches the composer. The worker gives both passes one memoised loader per poll. The CLI still passes the values. Brand voice is still read up front: the run refuses an unapproved voice before it considers any ticket.
- **Proven:** `draft-runner.test.mjs` checks that no read happens when nothing is drafted and that there is one read for two drafts. The root suite passes 5,225 tests. **Not yet:** the deployed egress chart.

## Shopify's discount rules: Buy X Get Y lock, minimums by class, combination solver, sale prices (2026-10-06)

The four gaps in `docs/shopify-discount-rules.md` § 7.
- **Buy X Get Y locks both items.** An applied Buy X Get Y holds its « buys » and « gets » lines against other product discounts (non-Plus), though `cart.js` allocates nothing to the « buys » line. `shopifyPlus` option, default false.
- **Minimums by class.** Order: met before and after product discounts. Product: after other product discounts. Buy X Get Y: « buys » items at full price, without other product discounts or the reward units. Results carry `measured_on`. The French « threshold-straddle » case changed from `unknown` to `not_eligible` (5 € missing), which is Shopify's rule for an order minimum.
- **Combination solver** (`offer-solver.mjs`) and the `simulate_offers({ add })` tool: every allowed set of public automatic offers and entered codes, priced product → order → shipping, largest saving kept. Additions only for products resolved that turn.
- **Sale prices.** The product sync stores `compare_at_price`; search, detail and cart context report `on_sale` and the original price.
- **Proven:** unit tests only, on the dev-store worked example (cream + Eau Qi → TEST02 37,80 € beats September Rose 32,03 €; cream alone → September Rose, 48,26 €; « what if I add the Eau Qi » → TEST02). Root suite 5,161, web typecheck. **Not yet run against the dev store:** needs `npm run dev-store:sync` (compare-at and TEST02), then the chat.

## Entered codes named; one product discount per line; follow-ups keep the cart (2026-10-06)

- Codes the shopper applied are named back (`cartCodeRows`, recognition only) and used for stacking. Private codes are still never listed or offered.
- One product discount per line: the widget sends each line's discounts, and the evaluator returns `line_already_discounted` with `blocked_by`.
- Follow-ups carry the cart (widget, plus a server follow-up route). A discount amount (« 30 % ») or an offer name evaluates that offer first, marked `mentioned_by_customer`.
- The prompt never translates product, offer or code names.
- **Proven:**
  - The user's own conversation replayed through the route: « QIRINESS20 and BIENVENUE20 codes are shown as applied, along with "serum anti tache 2 for 1" and "Kit Revitalisant offert" » / « The 30% "September Rose" offer did not apply because the products in your basket already have product discounts… Shopify applies only one product discount per item », 3 runs out of 3.
  - Root suite 5,152, web typecheck. One of my own changes (the "percent" vocabulary) briefly emptied the retrieval for the follow-up; the follow-up route now covers it, with a test.

## An applied discount is recognised and stated plainly (2026-10-06)

- **From the store:** « J'ai droit à quelle promotion ? » answered « votre panier affiche une réduction de 6,28 €, mais je ne peux pas confirmer ». September Rose was applied, but the reduction was never matched to it (`current_discount_combination_unknown`), so stacking was never checked either.
- `fromAjaxCart` now reads both `cart.js` discount shapes (`line_level_discount_allocations[].discount_application`, falling back to per-line `discounts[]`). A discount whose type the cart doesn't give is matched by title, to exactly one public offer.
- The reply trace records `cart_discounts` (type, title, amount, matched offer; codes never named), so an unmatched discount on the store shows what actually arrived.
- Prompt: `applied` and `not_eligible` are definite and stated plainly with their reason; « cannot confirm » is for `unknown` only.
- **Proven:**
  - Through the route, a `cart.js`-shaped cart (Baume + Kit Spa Corps, September Rose applied) gave: « La remise September Rose de 9,83 € est déjà appliquée… il manque 47,05 € [livraison gratuite]… le Masque Revitalisant offert ne se cumule pas avec la remise déjà appliquée ».
  - Root suite 5,148, web typecheck.
  - **On the store, unconfirmed:** whether the real `cart.js` used the first or the second shape. The trace will show it.
- **Reward availability, corrected after a 2-for-1 was added on the dev store:** the check now runs only while the reward is NOT in the cart, and a negative synced stock counts as sellable (Shopify sold past zero). Zero stays `unknown`. On real dev data: 1 sérum → « add a 2nd, free » (`reward_not_in_basket`); 2 sérums → 2-for-1 and September Rose both `applied`. Root suite 5,148.

## Dev store synced; free delivery evaluated against the cart (2026-10-06)

- `npm run dev-store:sync` ran: a development shop with 16 products (all with stock), 3 collections (24 memberships) and 6 discounts (1 automatic free delivery from €70 in FR, plus 5 codes). Production is unchanged (119 / 331).
- `get_active_promotions` lists free delivery by default. `evaluate_promotions_for_cart` evaluates its minimum against the cart (amount missing, destination condition, never a cost). A free-delivery question that comes with a cart now runs the evaluation.
- **Proven:**
  - Live on the dev data through signed requests: €11.83 → « il lui manque 58,17 € »; €80.78 → « éligible, destination France »; « offres du moment » → the free-delivery offer; « un code promo ? » → no code disclosed.
  - Root suite 5,145 and agent suite 2,126 pass, plus the web typecheck.
  - One reply added « métropolitaine », which the rule does not say: watch for it.
- **Same day, from the store:** « Quelle offre puis-je avoir ? » only listed the offers and said « je ne peux pas confirmer » about the cart, because only `get_active_promotions` ran. An offers question with a cart now also evaluates it, using the widget's own `needsCartSnapshot` rule, so « quelles offres en ce moment ? » stays a listing. Live: €11.83 → « ne remplit pas encore ce minimum »; €80.78 → « remplit le seuil », destination France. Root suite 5,146.
- **Gift offers check the gift can be bought.** The dev store's « Masque Revitalisant offert » (buy the Kit Rituel Spa Corps, get the Kit Rituel Éclat free) has its gift as an unpublished draft with no stock, so « add the gift to your cart » would send a shopper looking for nothing. A named reward that isn't live is now `reward_unavailable`; one that's live but at stock ≤ 0 is `unknown` (`reward_out_of_stock`), since Shopify may allow overselling. On real dev data: the kit alone → `reward_unavailable`; kit + gift applied → `applied`, with free delivery `not_combinable` (the offer combines with nothing). Root suite 5,147.

## Dev store synced as its own shop, removable (2026-10-06)

- `scripts/dev-store/`, dev only: `npm run dev-store:sync` runs the production product, promotion and collection syncs against the dev store, using the advisor app's credentials (client id from its toml, secret from `STOREFRONT_APP_CLIENT_SECRET`), with production's token blanked and `APP_ENV=development`. It refuses the production store or any shop not allow-listed. `npm run dev-store:remove -- --yes` deletes the development shop row (its data cascades) and the dev chat sessions.
- The advisor app requests read-only scopes (`read_products, read_inventory, read_discounts, read_metaobjects, read_metaobject_definitions`), for that sync only.
- `STOREFRONT_CHAT_CATALOGUE_SHOP_DOMAIN` (dev only) points the advisor's catalogue at the synced dev shop. Brand, policies and FAQ stay production's. Unset, nothing changes.
- The advisor's turn-deadline error now reports the turn's deadline, not the remainder. A test failed about 2 runs in 5.
- Removal checklist: docs/storefront-chatbot.md § Dev store.
- **Proven:** guard tests, root suite 5,143, web typecheck. **Not yet run:** the sync itself, which needs the new scopes deployed and approved.

## Database size, phase 5: what nothing reads is not kept (2026-10-06)

- **`79_unread_data.sql`** (applied):
  - drops 8 indexes no query has used (41 MB, the two HNSW indexes included; the vectors stay);
  - empties `raw_shopify_payload` on customers and orders (51 MB);
  - collapses the syncs' per-page `data_access_events` rows into one row per run (53,807 rows became 91, counts kept).
- **Code:**
  - The customer and order mappers write `raw_shopify_payload: {}`.
  - The customers, orders and promotions syncs log one access row per run through `createSyncAccessLog`, written in a `finally`.
- **Then:** `VACUUM FULL` on customers, orders and `data_access_events`, and dropped the leftover `tmp_baseline_c24b…` schema.
- **Proven:**
  - **314 MB to 151 MB**: customers 104 to 33 MB, orders 52 to 17 MB, `ticket_messages` 46 to 28 MB.
  - The migration was rehearsed in a rolled-back transaction on production before it was applied.
  - Root tests 5,089 pass.
  - The first nightly sync on the new code is not yet run.

## Egress, phase 4: the dashboard reads what it shows; Insights is cached and pre-loaded (2026-10-06)

- **Sidebar badges:** `queue({ openOnly: true })` (52 rows, 50 kB instead of 993 kB on every page), shared for 60 s (`unstable_cache`, tag `tickets`), and cleared by `ticketsChanged()` in the 7 dashboard routes that change a ticket.
- **Irrelevant list:** no email text. `GET /api/dropped-mail/[id]` serves the dialog, `hasBody` comes from an id-only read, and the unused columns are gone.
- **Priority:**
  - only the two situation keys out of `exemplar_match` (38 kB instead of 256 kB, same situation for 193 of 193 runs);
  - a slim order projection (252 kB instead of 718 kB, same state, dates and country for 180 of 180 orders).
- **Orders marks:** order-linked threads plus their case siblings, not the whole queue.
- **Insights:**
  - `callRpc`, `readView`, the freshness row and ShopifyQL go through Vercel's Data Cache (15 min, tag `insights`).
  - The ↻ button clears it (`POST /api/insights/refresh`).
  - « Live · HH:MM » shows when the figures were read.
  - The other tabs are prefetched in full.
- **Ticket detail:**
  - It reloads on the selected id, not the row object.
  - The waiting-reply poll backs off from 15 s to 60 s and skips hidden tabs.
- **Agent Setup article list:** named columns instead of `*` (40 kB instead of 128 kB).
- **`77_updated_at_indexes.sql`:** `(shop_id, updated_at)` on customers, orders and tickets, for the cold 12 s `insights_freshness` and the worker's change gate.
- **Closed tickets load when the Closed tab opens.**
  - `listTickets(…, { scope })`, `countClosedTickets` and `GET /api/tickets/closed`.
  - A deep link to a closed ticket is read on its own.
  - /tickets drops from ~1 MB of queue to 51 kB.
- **The Irrelevant list is paged** through `78_dropped_mail_list.sql`: `dropped_mail_clears` plus the view `dropped_mail_list`.
  - `GET /api/dropped-mail?offset=&q=` serves 200 rows a page with the total, and searches server-side.
  - `POST` / `DELETE /api/dropped-mail/clears` clear for the shop and restore.
  - localStorage clears are moved to the server once.
  - The preview reads the text on selection.
- **Proven:**
  - Migrations 77 and 78 are applied. The indexes are used, and `insights_freshness` takes 151 ms.
  - Live, the view equals the old logic (1,272 rows, 1,171 with text), and the closed count equals the tab's rows (847).
  - Web typecheck, lint, production build, and the size and equivalence checks above.
  - **Not yet:** deployed, timed in a browser.

## Egress, phase 3: the other per-poll passes run on change (2026-10-06)

- **`createChangeGate`** (`agent/src/lib/change-gate.mjs`, 4 tests) wraps customer resolution, order context, the change router and auto-close. A pass runs when the newest `updated_at` of `tickets` (and `orders` where relevant) moved, or every 15 minutes. Rule: DECISIONS.md, « The other per-poll passes run on change ».
- **The fold's `staleTicketIds` is incremental.** It reads rows changed since the last poll plus the stale carry-over, with a full scan daily and on restart.
- **Narrower reads:**
  - the router drops `metadata` and reads investigation jsonb for the newest run only;
  - customer resolution reads `metadata->customer_resolution`, and `linkCustomer` merges into the stored metadata;
  - `findBuiltContext` is narrow unless given `ids`;
  - casework's `otherMessagesDue` reads ids first and bodies for due messages only.
- **Test support:**
  - the memory transport understands `alias:column->key` selects;
  - the schema-contract test resolves them to their column.
- **First deploy broke the poll** (`b3bc979`, reverted by `2d918f3`). The gate was called `gate`, and the spam filter's local `gate` shadowed it, so every poll stopped after ingestion from 06:52 to 07:15 UTC. Renamed `changeGate`, with a guard in `poll-order.test.mjs`. Found by running the deployed commit once in a sealed sandbox: « gate.run is not a function ».
- **Proven:**
  - Tests: agent 2,125 pass, root 4,965 pass.
  - Live dry run, two consecutive polls: 723 kB, then ~0 kB.
  - One sealed poll of the real worker (writes blocked, Graph faked) runs every stage with no error.
  - **Not yet measured after deploy.**

## Collections can be a « Gamme » (2026-10-06)

- Migration 77 (**applied**): `advice_collections.axis` accepts `range`. Agent setup → « What we can advise on » has a third button, « Gamme » / « Range ».
- The storefront resolver answers « la gamme X » from an active range collection's membership first, with title-derived ranges as the fallback; `range.source` is `collection` or `titles`.
- The support agent filters range collections out of its intersection (`supportCollections`), so its recommendations are unchanged.
- **Proven:** migration 77 tests, a resolver test (a curated range that adds and removes products versus the titles), a support test (ranges never reach the intersection), root suite 5,002, agent suite 2,126, web typecheck. **Not yet used:** no collection is marked Gamme yet.

## Storefront advisor: product resolution (2026-10-06)

- `product-resolver.mjs` plus `conversation-refs.mjs`: deterministic resolution of the products a customer names or points at. It runs before the model, and is also a `resolve_products` tool. `get_product` takes `id`, and results carry `id`.
- Stages: SKU, exclusive commercial name, line + care type / brand synonym, descriptive (support matcher IDF), conversation (« les deux », « l'autre », « le premier »), page (« ça »), typo correction. All vocabulary is derived from the catalogue titles.
- Ambiguity returns a clarification from the data (3 products, or the care types), shown as widget chips; a click sends `choice`. Nothing about products or types is in the prompt.
- Memory: `context.refs` and `context.resolution` on assistant rows, read back as history. No migration.
- Samples are excluded from the advisor's catalogue (they were included in Phase 3).
- `npm run eval:resolution`: 71 French cases on the live catalogue.
- **Proven:**
  - 71/71 on the live catalogue, 0 silent wrong picks, median 0.5 ms per message.
  - 80 advisor unit tests (on an invented brand), root suite 4,960 pass, web typecheck, Theme Check.
  - Live through signed requests: a named product in 1 call with no tool; « le soin Source d'Eau » → chips Crème / Coffret / Sérum, and « Sérum » → Élixir Source d'Eau with its card; « les deux premiers » after a single card → the advisor asked which two, instead of inventing one.
  - **Not yet seen on the store.**

## Storefront policies and FAQs over existing sources (2026-10-06)

- Added read-only `get_policy`, `search_faqs` and resolved-product-only
  `get_product_policy`, with deterministic opening retrieval and bounded lexical
  matching. Policy facts use existing parameter references; passages preserve
  conditions and exceptions. Policy-linked FAQ answers are replaced by references.
- Shopify product FAQ snapshots now join normal catalogue facts. Approved linked
  product guidance loads only after resolution and product-data access, with a
  separate bounded cache. No storage migration, shared editor/writer changes,
  support retrieval changes, embeddings or new integrations.
- Added optional validated country context, topic/country follow-up handling and
  retrieval provenance/timing in the existing assistant trace. Expired or unavailable
  sources fail closed; no customer/order reads or policy actions.
- Verification: 169 relevant storefront/shared-source tests passed; web TypeScript
  and lint passed. Live read-only retrieval evaluation passed 15/15, median 0.59 ms,
  no models or writes. French case expectations live in `knowledge-cases.mjs`.
- Generated replies and widget latency have not been reviewed on the dev store;
  `VALIDATION_LOG.md` item 45 records that check and current source gaps.
- Final verification after the account-FAQ distinction: 170 tests passed,
  TypeScript and lint passed again; live retrieval remained 15/15, warm median
  3.03 ms while the local checks ran concurrently.

## Storefront cart, stock and public promotions (2026-10-06)

- Added four read-only shopping tools and deterministic opening retrieval. Existing
  promotions/rules/classifications and variant quantities are combined with the
  current cart; no schema or shared sync/support behavior changes.
- Added a shared browser/server cart whitelist, locale-aware GET with a timeout,
  country/market/currency/selected-variant/logged-in observations, stable product-ID
  mapping and ephemeral cart payloads. No tokens, notes, properties or identities.
- Public-code filtering occurs before tool retrieval. Unknown discounts are
  unnamed; a reply backstop removes codes not supplied by public tool results.
  Missing customer/collection/currency/stock evidence remains unknown.
- Reused promotion mechanics, stacking and common basket checks; added separate
  buy/reward quantity accounting. No delivery calculations, checkout writes,
  code application, product changes, history personalization or post-purchase access.
- Verification: 230 relevant tests passed, web TypeScript and lint passed. Live
  read-only inventory confirmed production shopping sources and the unsynced dev
  shop. Widget/generated reply validation remains open in validation item 46.

## Cart product labels visible without synced dev data (2026-10-06)

- Fixed the owner's reported cart visibility failure: the shared whitelist had
  discarded product/variant titles, and the backend returned names only from the
  unsynced dev database. Bounded plain cart labels now survive both validations
  and reach the model, with explicit observation provenance. Same-shop database
  titles still win; no stock, promotion or suitability facts are inferred.
- Cart-page pronoun/suitability follow-ups also trigger fresh context. The prompt
  allows naming observed items and avoids asking shoppers to retype supplied names.
- Five regression cases reproduce the original browser/parser/prompt path and
  cover safety boundaries. Real widget reply review remains open in item 46.
- Verification after the fix: 235 relevant tests passed; web TypeScript and lint
  passed. The original two message regressions failed before the change and passed
  afterward; no live widget/model review or deployment was performed.

## Conversation language and country follow-ups (2026-10-06)

- Fixed the reported English conversation switching to French after “France”:
  neutral messages retain the assistant's recorded language in existing context
  JSON, while explicit/substantive language switches still take precedence. The
  reply schema records the actual language; older sessions use history as fallback.
- Bare country replies now continue the immediate delivery topic deterministically.
  Cart listing instructions suppress technical verification/missing-variant wording
  while retaining limitations when they affect the customer's question.
- Five regressions added; 240 relevant tests and web TypeScript passed. Generated
  dev-widget language replies still need review. Dev promotion data remains absent;
  choosing a public Qiriness preview versus syncing dev rules is pending.
- Added explicit public free-shipping offer-term lookup with country-follow-up
  continuity. No shipping options, cost estimates or shipping eligibility calculations.
- Final checks: 241 relevant tests, web TypeScript and lint passed. Promotion
  source selection and live generated dev-store conversation review remain open.
- Added a separate public Qiriness offer preview for an allow-listed unsynced dev
  shop. The reader queries public promotion rows only; stock and cart eligibility
  remain scoped to the signed shop. Preview is explicit in results and never masks
  a real source outage. Four additional tests cover its boundaries and the reported
  English → France/public free-shipping terms flow. Live widget review remains open.
- Live read-only preview check passed: 11 current public non-shipping offers plus
  one free-shipping offer. Dev-cart eligibility stays unconfirmed. Code redaction
  now preserves English/Spanish reply wording instead of inserting French text.
- Final regression checks: 246 relevant tests passed; web TypeScript, lint and
  `git diff --check` passed. Generated dev-widget replies still need review.

## Egress, phase 1: order resolution re-reads only what changed (2026-10-05)

- **Order resolution keeps state between polls** (`createOrderResolutionState`). It re-resolves tickets touched since the last pass, plus tickets quoting an order that changed. The whole queue is redone once a day and after a restart. An unchanged outcome is no longer written. Rule and measurements: DECISIONS.md, « Resolution re-reads only what changed ».
- **`firstInboundByTicket(ids)` and `laterInboundByTicket(ids)` are id-scoped.** The shop-wide reads of every opening body and of `ticket_message_counts` are gone.
- **The REST client takes `returning: 'minimal'`** on `supabaseUpdateById` and `supabaseUpsert`. It is used by `linkOrder`, the message upsert, spam audit, `case_current`, the nightly customers / orders / products / promotions / collections / content syncs, the order webhook, the Klaviyo and social syncs, and knowledge chunks. None of them read the echo.
- **`supabaseSelectAll` never asks for a bigger page than its `limit`.** A limit of 500 used to fetch 1,000 rows and drop half.
- **Idle polls log nothing**: `ingest.poll*`, `categorise.pass`, `customer.resolution(.pass)`, `order.context(.pass)`, `order.resolution.pass`, `forward.pass`.
- **Fixed:**
  - the queue starved past the first 500 UUIDs. 154 tickets were never resolved, and 36 now confirm an order;
  - a 10-digit « order number » failed the whole `orders` query.
- **Proven:**
  - Tests: agent suite 2,120 pass, root suite 4,915 pass, web typecheck clean.
  - Live dry run on 488 tickets: 303 would be skipped as unchanged. A full pass reads 3.1 MB.
  - **Not yet measured after deploy.** Steady-state polls should read only touched tickets. Re-measure `n_tup_upd` on `tickets` over 10 minutes.

## Storefront advisor, Phase 3: read-only product tools (2026-10-05)

- `search_products` and `get_product` (`product-tools.mjs`) are pure functions over an in-memory catalogue. `product-repository.mjs` is the only reader of `products` and `advice_collections`, using named columns of live products only. `collection` is an enum of the 28 active advice collections.
- Product cards come from the catalogue (name, price from, link) with the model's one-phrase reason, and only for handles a tool returned or the page's own product. At most 3. No images yet: the sync stores none.
- Speed: the page product goes into the prompt; searches run in parallel within one round; at most 2 tool rounds, then a forced answer with a note; no search before a need is known; the catalogue refreshes stale-while-revalidate; and the service's database calls run in parallel. Each reply row carries `context.trace` (ms per model call, each tool call).
- `STOREFRONT_CHAT_PRODUCT_BASE_URL` (dev only): the dev store holds a few products, not the catalogue, so card links can point at the production product page, opened in a new tab. https origins only. The widget now accepts an https link besides a same-site path. Unset, links stay relative.
- The advisor never genders itself (« Je comprends », never « désolée »).
- **Proven:** 32 new unit tests, root suite 4,934 pass, web typecheck and build. Live on the real catalogue with `gpt-6-luna`, through signed requests: dry skin, LED mask stock, anti-taches, night-cream price, dark circles in English, a product-page question and a two-concern routine. The right products came back with real prices and stock, nothing was invented, and replies took 1.7–4 s (one 6.6 s). **Not yet seen on the store.**

## Storefront advisor, Phase 2: AI replies, no product data (2026-10-05)

- `storefront_sales_agent` answers with `gpt-6-luna` (`llm-agent.mjs`; first built on `gpt-4o-mini`, switched the same day: 1.6–3.5 s, same cost, the same eight checks passed) through the existing OpenAI client, with one call per message and no tools. It is turned on by `STOREFRONT_CHAT_AGENT=llm`; the default stays the mock.
- System prompt (`system-prompt.mjs`): the brand comes from shop data, replies are in the customer's language (French and *vous* by default), and it states no product, price, offer, delivery or return fact. Health questions go to a professional and orders to customer service, and it never asks for personal data. It is written in English because a French prompt kept answering English questions in French.
- Bounded wait: a 12 s request timeout plus a wall-clock deadline, with no rate-limit wait. A failure answers 503 and the widget shows « Réessayer ».
- `storefront-app/backend/shopify.web.toml` now declares both roles. With `backend` alone, the CLI tunnel answered « Invalid path » for `/api/storefront/chat`, so the store's Server mode never reached the backend; the earlier "server mode works" was the browser's Demo text, identical word for word.
- **Proven:** 16 new unit tests, root suite 4,902 pass, web typecheck. Live, through a proxy-signed request: 25 replies; English, Spanish and French each answered in their own language; the price, order, offer, delivery and pregnancy questions handled as the prompt says; the injection attempt declined. **Not yet seen on the store**, which needs `STOREFRONT_CHAT_AGENT=llm` in `.env.local` and a restart of `shopify app dev`.

## Storefront advisor, Phase 1: widget + proxied backend round trip with mock replies (2026-10-05)

- **A separate dev-store-only Shopify app** in `storefront-app/`, with its own toml, no scopes and an `[app_proxy]` block. Its theme app extension `storefront-advisor` has one app embed, *Beauty advisor* (`target: body`). The production support app and its `shopify.app.toml` are untouched.
- **Widget:** launcher, panel « Conseiller Beauté {shop} », opening line, 5 quick actions, customer and advisor bubbles, typing state, error with retry, product card component (demo card), phone full-screen sheet, history per tab. French default, English included. The 4 KB loader fetches the panel on first open. Replies come from the browser (Demo) or the server (app proxy), chosen in the embed settings.
- **Backend:** `POST /api/storefront/chat`, public to the middleware. It checks the app proxy signature (`STOREFRONT_APP_CLIENT_SECRET`, 404 while unset), then the shop allow-list, then the body. `storefront-chat-service.ts` handles the session (token minted server-side), the per-session and per-shop daily caps, the last 20 messages as history and the log. `storefront_sales_agent` is a deterministic mock.
- **Seen on the dev store 2026-10-05.** First fix from it: Liquid's `t` filter HTML-escapes translations, so the Demo reply showed « dites-m&#39;en ». The loader now decodes the config strings once (an inert `DOMParser`), and the widget still writes text only, never HTML.
- **Migration 76** (`storefront_chat_sessions`, `storefront_chat_messages`, three service-role functions). **Applied 2026-10-05**: RLS on, anon has no table or function access. `npm run storefront:chat` sends one message signed exactly as the proxy does.
- **Proven:** 19 new unit tests (the signature matches Shopify's documented worked example, plus validation and the mock agent) and the migration 76 tests. Root suite 4,886 pass. Web typecheck and build pass. Theme Check is clean on the extension. On a local `next start`, unsigned → 401, production shop → 403, malformed body → 400, GET → 405. **Not run:** the 200 path (needs migration 76), and anything on a store (needs the advisor app linked to the dev store).

## Closed tickets in order of closure (2026-10-05)

- The Closed section lists the earliest closure at the top, by `closed_at` (or `resolved_at` for a resolved ticket).
- Migration 75 appends `resolved_at` and `closed_at` to `ticket_queue`. **Applied 2026-10-05.** `TicketListItem.closedAt` carries the time.
- **Proven:** migration tests (75, and 48/61 now point at 75), web typecheck. Root suite 4,845 pass, agent suite 2,113. On the live view, all 962 closed or resolved tickets have a time: the earliest is 17 Sep 23:52, the latest 5 Oct 13:16. Not checked in the browser.

## Settling the check that blocked a snooze now snoozes (2026-10-05)

- « Mark done » / « No longer needed » re-folds the ticket. If our message is the last one, the case now only waits on the customer, a colleague or a partner, and that message never auto-snoozed, it snoozes now, with that message's deadline (`settledByPerson` through `refoldTicket` → `runFold` → `snoozeDecision`).
- Still one automatic snooze per message of ours. A woken or unsnoozed case is not snoozed again by a later action.
- **Checked first on `b2789896`:** replaying the rule on its stored state gives `support_owes_a_check`. With that check removed, or marked done, it gives a snooze on the customer until 8 Oct 12:32.
- **Requires `AGENT_AUTO_SNOOZE=true` on the dashboard**, which runs this re-fold, as well as on the worker.
- **Proven:** rule and fold unit tests, web typecheck. Root suite 4,826 pass, agent suite 2,113. Not run live.

## The Case Manager and the closure reader can be given a model in Settings (2026-10-05)

- Settings → Agent settings now lists **Case Manager** (`casework`) and **Closure reader** (`closure`): their calls, cost and model, and a model picker. Before, both ran on `gpt-4o-mini` (the env default) and did not appear on the page at all.
- Migration 74 widens `agent_models_agent_check`. **Applied 2026-10-05.** `AGENT_MODEL_KEYS` maps both onto `caseworkModel` / `closureModel`. The worker picks up a choice on its next poll. An empty env var still turns either pass off.
- **Proven:** migration tests (74, and 53/61 now point at 74 as the latest step), web typecheck. Root suite 4,824 pass, agent suite 2,111. Not checked in the browser.

## Our question to the customer no longer opens a check of ours (2026-10-05)

- **Found on `b2789896`:** our sent reply asked for the promo code and the account e-mail. The Case Manager put both in `asked`, and also opened a support `promotion_validity` check that quoted the same question. The fold still said « waiting on the customer », but the snooze rule saw a check of ours open (`support_owes_a_check`), so the ticket stayed in the queue with `AGENT_AUTO_SNOOZE` on.
- **Now** `normaliseCaseReading` drops a support check, opened by our own message, whose quote is made only of questions. A declarative sentence in the quote (« Nous vérifions… ») keeps it. A partner's check and a customer's request are left alone.
- **Proven:** unit test with the live quote. Agent suite 2,111 pass. **Not re-applied to `b2789896`:** its stored reading still holds the check, and the snooze is edge-triggered on the send, so re-folding will not snooze it. It needs a manual snooze.

## P-15 gives the newsletter code instead of asking for it (2026-10-05)

- In a situation whose rules offer one code, a customer who names no code is taken to mean it. That code is looked up, and never asked for. The case is answerable and the reply gives it with its Shopify conditions.
- The stacking condition is now one line (« Cumul : possible avec … ; impossible avec … »), so the drafter cannot drop the half that allows delivery discounts.
- **Proven:** unit tests (situation code, identification, lookup guard, case file). Agent suite passes. 6 rehearsals of Céline's first message: all give BIENVENUEQIRINESS with its conditions. Stacking is still worded too broadly in 1 of 3 runs after the one-line change (2 of 3 before). A message naming the code goes to P-18 and gets its conditions. **Not yet seen on live mail.**

## An offered code's conditions come from Shopify (2026-10-05)

- **The drafter gets the real conditions of the code a rule offers** (`describeOfferTerms`, loaded with the offerable codes): advantage and scope, eligible customers, minimum, stacking, once-per-customer, end date. They are the only conditions it may give that code.
- **Company policies:** what a policy presents as possible must be told as a possibility, not a certainty (`POLICY_INSTRUCTION`).
- **Found on `35e0afd9`:** the sent reply stated « non cumulable avec d'autres promotions » and two other conditions taken from the policy's « peut » list. Shopify has the code combinable with delivery discounts.
- **Proven:** unit tests (terms, prompt, instruction). For the 5 live offerable codes, the rendered terms match Shopify's admin for BIENVENUEQIRINESS line for line. On this ticket's own case file, the rebuilt prompt carries them. **No new draft was generated by the model**: the ticket is resolved, and its newest case file is keyed to the out-of-office.

## Closing a snoozed ticket ends its snooze (2026-10-05)

- **Closure takes precedence.** A ticket moved to `resolved` / `closed` has its open snooze ended (`resolved`), whether a person closed it in the dashboard (recorded with their id) or the fold resolved it, with or without `AGENT_AUTO_SNOOZE`.
- **Backstop:** the deadline sweep ends a due snooze on a closed ticket as `resolved` instead of « snooze time reached ».
- **In the dashboard:** a closed ticket cannot be snoozed, and its row and page show no snooze chip or banner.
- **Applied to the one existing case:** `35e0afd9` (resolved, with a manual snooze until 8 Oct). Its snooze was ended.
- **Proven:** unit tests (sweep, fold, record). Agent suite 2,098 pass; root suite 4,789 pass with the same 3 known failures in 61/62; web `tsc` clean. **Not clicked through in the dashboard.**

## An out-of-office no longer reopens a case (2026-10-05)

- **Ingestion recognises automatic replies** (`ingestion/auto-reply.mjs`): RFC 3834 and vendor headers (iCloud's `X-Apple-Action: VACATION` included), with the subject as the fallback. They are stored as the new `automated` actor, and the signal is kept in `raw_graph_payload.autoReply`.
- **An automatic reply no longer:** requeues or reopens the ticket, wakes a snooze, counts in the fold, or becomes the trigger of the investigation, the categoriser or the Case Manager.
- **Migration `73_automated_actor.sql`** widens `ticket_messages_actor_check`. **Applied 2026-10-05.**
- **Backfilled:** 5 stored auto-replies re-filed (`actors:backfill`), all checked by hand. A refold of their 5 tickets moved `35e0afd9` from `open` to `resolved` (`next_actor` nobody after our P-15 reply). `055fea38`, a thread made only of a colleague's out-of-office, now folds to no actor and stays `open`.
- **Proven:** unit tests (detector, mapper, actor, fold, writer, migration 73). Agent suite 2,095 pass; root suite 4,785 pass, and its 3 failures (61/62 « copied from 04 ») fail the same way without this change. The headers were read off the real message via Graph. **The live worker has not yet ingested a new auto-reply with this code.**

## A refund recorded in Shopify is told to the customer (2026-10-05)

- **The change router finds refunds nobody has reported.** It looks at tickets in the answer set of the rule marked `notify_on = 'refund_recorded'`, in any status but spam or forwarded. A refund created after our last message on the case, and within `refund_notice_window_days` of the ticket's last message, records `fact_drift.notice`. A closed or resolved ticket is reopened to `awaiting_human`.
- **The fold keeps the case on us until we have written**, and raises the version once. After the notice is sent the case resolves on its own unless a check is still open.
- **The notice is drafted in the `draft` stage whatever `DRAFT_IN_POLL` says.** It uses the template rule's skeleton and a « Message à notre initiative » section, and drops the order-only claims. It is `purpose = 'refund_notice'`, never auto-sent, with a hold line for the reviewer. Also available as `npm run draft -- --gates=notice`.
- **`preSendCheck`** counts only our messages after the notice as « already answered ».
- **Switched on from the dashboard:** a « Tell the customer when a refund is recorded » box in the rule editor, shown only in the returns set (any set whose rules read `refund_state`) and locked on every other rule while one holds it, and `refund_notice_window_days` on Parameters.
- **Migration `72_refund_notice.sql`** adds `support_answers.notify_on` and `ticket_drafts.purpose`. New parameter `refund_notice_window_days`. **Applied 2026-10-05**; not switched on (no rule marked, parameter unset).
- **Proven:** unit tests only (`refund-notice.test.mjs`, `refund-notice-draft.test.mjs`, fold, outbound, migration 72). Full suite: 4,758 pass. **Not run against the live database**: VALIDATION_LOG item 39.
- **Known gap:** refund lines are not synced, so the notice cannot name the refunded products.

## Paid Ads: a campaign table, with links (2026-10-05)

- **The Paid view lists every campaign that delivered in the range**, Meta Ads and Google Ads together:
  - columns: spend, impressions, clicks, CTR, conversions, revenue, ROAS, CPA;
  - sortable, searchable, and filterable to active campaigns;
  - money in each campaign's own currency.

  Each campaign opens in Meta Ads Manager or Google Ads (`campaignUrl` in `social-model.mjs`; neither platform documents these URLs).
- **Posts show a visible ↗ link** to Instagram or Facebook. The caption already linked there.
- **Sync:** `campaignStep` in `social-sync.mjs` reads campaign-level insights (Meta `level=campaign` + the campaign list; Google GAQL `FROM campaign`).
  - It has its own 13-month backfill, so accounts synced before this still get their history.
  - Its own failure is recorded without losing the account totals.
- **Migration `71_ad_campaigns.sql`** (`ad_campaigns`, `ad_campaign_days`, `insights_paid_campaigns`). **Applied 2026-10-05**, read back in a read-only transaction: both tables empty with RLS on, the read returns 0 rows, and it is not executable by `anon` / `authenticated`.
- **Proven:** unit tests only (root 4,719, agent 2,065), plus `tsc` and lint.

## Social media: Meta and Google Ads connectors, and the Insights tab (2026-10-05)

- **New Insights tab « Social media »** (`/insights/social`), built from the owner's mockup (`HTML_DROPFILE/qiriness_social_media_dashboard_mockup.html`). It has two modes:
  - **Organic** (Instagram, Facebook Page): KPI row, trend with a metric switch, « What moved », platform cards, post insights (search, type filter, sortable) and audience demographics.
  - **Paid Ads** (Meta Ads, Google Ads): spend, impressions, clicks, CTR, conversions, ROAS, trend, efficiency (ROAS / CTR / CPC / CPA), and a per-platform table.

  The platform selector and the Organic / Paid switch are URL state (`?mode=`, `?network=`, `?view=`). The tab is closed to the contact team, like Marketing.
- **Connect through OAuth, then the data arrives.** Connections (in the panel, and on Settings → Integrations) sends the person to Meta or Google. The callback stores the token in Vault (`social_save_token`), finds every Page, Instagram account and ad account, and queues a `sync_social` job, which the worker runs (`agent/src/social/social-job-runner.mjs`). « Sync now » queues the same job. TikTok, YouTube and Pinterest are listed as « Coming soon ».
- **Sync** (`scripts/lib/social-sync.mjs`, clients `meta-client.mjs` / `google-ads-client.mjs`, pure folders `meta-insights.mjs` / `google-ads-reports.mjs`):
  - Backfill on first sync: Instagram 30 days, then 30 more per run up to a year; Pages 365 days; ads 395 days.
  - Each later sync rewrites a trailing window.
  - A metric Meta no longer answers is stored as not measured, never zero.
  - The sync runs last in the nightly and cannot fail it. Also `npm run sync:social`, and `npm run probe:meta` lists which metric names Meta still answers.
- **Migration `70_social.sql`**: six tables (connections, accounts, account days, posts, audience, ad days), the Vault token functions and six ranged reads, plus `mail_jobs.kind` widened to `sync_social` (also in 04 and 46). **Applied 2026-10-05**: six empty tables, the widened check and both token functions closed to `anon` / `authenticated` were read back.
- **Marketing panel:** the Paid and Social tabs of « Channel performance » now read the same sums instead of being blocked.
- **Same day: Google Ads no longer needs a developer token.** Google sunset them on 2026-09-09, and access now belongs to the Cloud project of the OAuth client. Connect needs only `GOOGLE_OAUTH_CLIENT_ID` / `_SECRET`. The header is sent only if the old variable is still set (ignored by Google).
- **Proven:** unit tests only:
  - migration 70, OAuth state, Meta and Google clients and folders, the sync with fake clients, the figures, the worker job, the nightly
  - root suite 4,693 pass, agent suite 2,065 pass
  - `tsc`, `next lint` and `next build` are clean.

  **Never run against a real account** — no app credentials exist yet. VALIDATION_LOG item 38.

## A changed order is routed to the cheapest action that keeps the reply true (2026-10-04)

- **The order bundle is rebuilt whenever Shopify has a newer version.** `context` now also rebuilds a bundle whose order carries a different `shopify_updated_at` than the one it was built from (`sourceUpdatedAt`, stamped on every bundle). Before, a bundle was built once, and a new customer message on `c3efeb4e` (#7093, fulfilled 2026-09-29) was still investigated against « not dispatched ».
- **New `route` pass** (no model), between `link` and `investigate`: `casework/change-router.mjs` + `change-router-runner.mjs`. For open tickets we owe a reply on, it measures the order states at `now`, compares them with the latest case file and replays its stored rule selection (`selectAnswer`):
  - **rule moved** → re-investigate (`needs_investigation`, clocked at the router's time);
  - **rule holds but the reply rests on the moved fact** → `tickets.fact_drift`: the fold raises the version, the drafts go stale, the redraft drops the case file's order-only claims;
  - **otherwise** → nothing.

  Waiting on anyone else → nothing. `npm run route:once [-- --dry-run]`.
- **`preSendCheck` refuses `facts_pending`** when the order's material signature (fulfilment, payment, cancellation, parcels; `scripts/lib/order-signature.mjs`, shared with the snooze wake) differs from the bundle's.
- `orderStatesAt` (`investigation/order-states-at.mjs`) is the one parameter block for the investigation and the router.
- Migration `69_fact_drift.sql`: `tickets.fact_drift`, plus the `facts_pending` cancel reason on the column comment. **Applied 2026-10-04**; `context:build` then rebuilt all 207 bundles (a second run: 0 outdated), and `c3efeb4e` now reads `FULFILLED` / `dispatched`.
- **Proven:** unit tests only (`change-router*.test.mjs`, fold, drafting, outbound, order context, migration 69). Full suite: 4,620 pass. The 3 failures in `61_cases` / `62_case_lead` also fail on a clean checkout of HEAD. **Not run against the live database**: VALIDATION_LOG item 37.

## « Optimize draft » is now « Format as FAQ » (2026-10-04)

- The button in the article editor puts the article into the FAQ format of « How to write an FAQ »: one Heading 2 per question, its rewordings as plain lines, then the answer. It arranges the existing text and keeps every answer word for word. It writes a question only for a topic that has none, and never writes rewordings (DECISIONS.md § « Format as FAQ » arranges an article…).
- `POST /api/knowledge/format`, `scripts/lib/faq-format.mjs` (tests in `faq-format.test.mjs`). Model `gpt-6-luna` by default (`KNOWLEDGE_FORMAT_MODEL`), about $0.0006 for the largest real article.
- The result lands in the editor unsaved; the toast says how many questions, how many lack rewordings and how many paragraphs could not be placed. The button is gone from the brand voice and Brand story articles.
- **Proven:** run without saving on « Masque LED Visage — Questions fréquentes » and « FAQ ». Both came out as 12 questions with the answers unchanged. **Not checked in the browser**: typecheck and tests pass.

## The stock card lists every active product under 50 units (2026-10-04)

- **Inventory exceptions now lists active products with fewer than 50 units, whatever their cover** (first set at 30, raised to 50 the same day), beside those out of stock or with at most 30 days of cover. They read « Watch ». On 2026-10-04 that adds Coffret Énergie Lift (3), Peignoir Blanc Cocooning (17) and Gua Sha Quartz Rose (19) to the five out of stock.
- The Overview card no longer stops at 6 rows, and the monthly report no longer stops at 10.
- Migration `65_inventory_stock_floor.sql` adds `p_max_stock_units` to `insights_inventory_exceptions()`. **Applied 2026-10-04.**

## Orders waiting to ship carry the ticket ring (2026-10-04)

- On Insights → Fulfilment, the customer's name in « Orders waiting to ship » is ringed red / orange / green when an open ticket names that order, exactly as on Orders: same loader (`order-ticket-marks.ts`), same tooltip, same legend under the table. On 2026-10-04 that is #7129 and #7131 of the 8 waiting.
- **Not checked in the browser**: typecheck and lint pass.

## PR-38: a product broken or defective (2026-10-04)

- **New situation PR-38, imported as a draft** (`Email-Example-Queries.md`): a product arrived broken, damaged or leaking, or is defective (pump, missing part, device, texture or smell). Built from 3 tickets that matched nothing (3e28483f, 2aa6604e, a0465150) plus real phrasings from 34 more found in the mail. `collection_mode: rule_directed`, `answer_set: products`. Before importing, the document was diffed against the database: PR-38 was the only difference.
- **7 draft rules** take the order first, then the product, then the photos:
  - No order: ask for the number (+ the e-mail when the sender is unknown), and say that a product bought from a retailer is taken up with that retailer.
  - Order under another e-mail: ask for that e-mail.
  - Order but no product: ask which product.
  - Order and product, no photo: ask for photos.
  - Photos received: a person checks them before any replacement, re-shipment or refund.
  - Every question also asks for the lot number. A base rule routes anything else to a person.
  - 168 combinations, no ties, every branch reachable.
- **`getOrderContext` added to the `product` tools.** These tickets are filed `product`, situations are matched by subject, and without it the order could never be identified.
- **Not proven:** the situation has no vectors until it's approved and `embed:exemplars` is run. Embedded in memory, its phrasings score 0.757 and 0.643 on the two `product` tickets, ahead of every approved situation, but only 0.535 on the uncategorised a0465150, where PR-29 (0.603) wins. These scores are flattering, since the phrasings come from these tickets.
- **Translated into en/es/it/de** (40 phrasings, `translate:exemplars --exemplar=PR-38`, reviewed in the diff: only additions) and imported. PR-38 was **approved by the owner and embedded 2026-10-04** (50 phrasings). The live matcher puts it first on 3e28483f (0.757) and 2aa6604e (0.643, a near miss for the chooser). It doesn't reach the top 3 on a0465150, where PR-29 (0.603) leads. `pr38_defaut_signale` is still a draft.
- **Three variants swapped** (PR-38 sits at the 10-phrasing ceiling): a leak (92ea2c39), a broken cap (530fbed6), and a0465150 as actually written (batch reference first), replacing two of the four pump variants. Translated, imported, re-embedded (15 phrasings). Replayed over the stored opening-message vectors of 954 tickets, the winner changed on 14:
  - **Into the match band (≥ 0.65), all right:** a0465150 0.788, 92ea2c39 0.679, 5ced0e4e 0.667 (defective bottle, was CV-01).
  - **Into the chooser band (0.55–0.65):** 51e37fac 0.639 (pot under-filled, seal pushed in, was D-08; right), 80e00c96 0.625 (smell changed, batch code; right), and **a5ec7a20 0.565, a fragrance question: wrong**, now left to the chooser and the choose_rule.
  - **Lost:** 6125fac1 (pump, its variant removed), now D-36 0.563 just ahead of PR-38 0.561, both in the chooser band.
  - The other 7 changes are below 0.55 and select nothing either way.

## A missing gift carries its stock now (2026-10-04)

- **`checkPromotionOutcome` now reports the stock of the free item today**, read from the product sync. It shows in the prompt as « Stock actuel de l'article offert : « Wrap d'Or » en stock », and in the case file as the new need `promotion_reward_stock` (`in_stock` / `partial` / `out_of_stock` / `no_reward` / `unknown`). Rules can branch on it to choose between sending the gift and offering a replacement.
- The gift is the one on the order, otherwise the one the offer names; for a 3+1, it is the qualifying lines. See `DECISIONS.md` « A missing gift's remedy reads today's stock ».
- Migration `66_promotion_reward_stock_need.sql` widens the situations' needs check. **Applied 2026-10-04.**
- **Samples too: need `sample_stock`**, read by `checkOrderPromotion` from the order's samples (`buildPromotions` now keeps each sample's `productId`). The prompt shows it as « Stock actuel des échantillons : … ». The gift and sample checks share one reader, `agent/src/retrieval/stock-by-id.mjs`. Migration `67_sample_stock_need.sql` was **applied 2026-10-04**.
- **The P-20 rule `p20_echantillons_manquants` has a false premise and is not yet corrected in the database.** It says samples aren't order lines, but every one of the 722 sample lines in the last 90 days is an order line with a product id. Old text, kept here in case the edit needs undoing: « Le client dit ne pas avoir reçu les échantillons offerts. NOUS NE POUVONS PAS LE VÉRIFIER : les échantillons ne figurent pas comme articles de la commande, donc ni leur présence ni leur absence n'est lisible dans le dossier. Accuser réception, dire qu'une personne regarde, et ne rien promettre — ni renvoi, ni geste commercial, ni explication de l'absence. Ne pas laisser entendre que le client s'est trompé. »
- **15 draft rules** carry `promotion_discount_policy`'s last paragraph (and what the owner added on 2026-10-04): if the item is in stock, it is sent; if it isn't, the customer is asked whether they want an alternative or would rather wait for the restock. Each draft is the approved rule's conditions **plus** the stock fact, so `unknown` stock still gets today's wording:
  - Gift left out of the basket: `offre_auto_article_offert_absent_{en_stock,rupture}` and `p18_code_article_offert_absent_{en_stock,rupture}`.
  - Gift applied but missing from the parcel: `offre_appliquee_reclamation_{en_stock,rupture}` and `p18_code_applique_{en_stock,rupture}`. They only talk about sending or stock if the customer reports the gift missing, and both route to a person.
  - P-17, gift won't add to the basket (out of stock only, one per checkout branch): `p17_cadeau_rupture`, `p17_panier_retrouve_cadeau_rupture`, `p17_panier_introuvable_cadeau_rupture`.
  - S-34: `s34_cadeau_{en_stock,rupture}`.
  - P-20: `p20_echantillons_en_stock` and `p20_echantillons_rupture` (`partial` included in the second). **These handle samples only, and P-20 also covers gifts**, so they're superseded by `p20_offerts_manquants_stock` (draft): it requires `order_identity: resolved` plus both `sample_stock` and the new **`order_gift_stock`** to be known, routes to a person, and handles only the items the customer says are missing. `p20_echantillons_rupture` was approved before this was found and is live; it should be withdrawn.
- **`identifyPromotion` no longer turns a campaign name into a code.** An unknown "code" written as two lowercase words in the message (« promo octobre rose ») is dropped, so the case file can't state « le code OCTOBREROSE n'existe pas » for a customer who never typed one (ticket 424b4702, seen on dry-runs). Known codes, codes in capitals (« PANIER 10 ») and single words are kept. Replayed on the 9 stored identification calls (one code reported between them): nothing dropped.
- **`order_gift_stock`**: `checkOrderPromotion` now reads the stock of the order's gift lines too (gifts keep their `productId`) and prints « Stock actuel des cadeaux : … ». Migration `68_order_gift_stock_need.sql` was **applied 2026-10-04**.
  - Checked against the agent's own validation and enumerated for ties over every combination of the facts they touch. No ties were introduced. **One existing tie** surfaced: in P-18, `p18_promotion_automatique` and `code_actif_ne_sapplique_pas` both match an automatic offer with validity `active`.
- **`checkOrderPromotion` is now callable by the planner** (`argsFor`). It takes no arguments but was missing from that list, so `order_promotion` (P-22) and `sample_stock` (P-20) were only collected when the model happened to call it.
- **Not proven:** none of the drafts is approved, and no real ticket has been re-run. Every current reward product and sample is in stock, so `out_of_stock` has only been exercised in tests.

## GPT-6 models are priced (2026-10-04)

- **Why:** since 2026-09-30 Settings runs seven agents on `gpt-6-luna` / `gpt-6-sol` (`agent_models`), and neither was in `llm-rates.mjs`, so their spend showed as unknown on Insights and Settings.
- `DEFAULT_MODEL_RATES` gains `gpt-6-luna` (0.10 / 0.01 cached / 0.50), `gpt-6-sol` (2 / 0.20 / 10) and `gpt-6-astra` (10 / 1 / 50), USD per 1M, Standard tier, read from developers.openai.com/api/docs/pricing on 2026-10-04. Applied at read time, so history since 09-30 is priced too.
- Not automatic: OpenAI publishes no pricing API. A newly picked model is still unpriced until it is added here or to `LLM_RATES`.

## Casework and closure calls are costed under their own pass (2026-10-03)

- **Why:** the first live poll with the casework stage on (Render `--stop-after=categorise --also=send`, 2026-10-03 08:50 UTC) recorded its 13 Case Manager calls in `llm_usage` as `other`. The call sites already said `casework` / `closure`; the check constraint and `USAGE_PASSES` did not list them, so the sink fell back to `other`.
- Migration `64_casework_usage_pass.sql` widens `llm_usage_pass_check` (baseline `06_analytics.sql` updated to match); `usage-sink.mjs` lists both passes. **Applied to the live database first** — a worker emitting `casework` against the old constraint would lose each poll's whole usage flush. The 13 earlier rows stay `other`.
- Tests: 64's clause equals the baseline and the sink's list; 61's test now checks its passes are kept by the baseline rather than equal to it. Full suite 4,458 pass. Not yet seen on a live row: needs this commit deployed to Render and a poll with casework work.

## An automatic snooze follows the party the case waits on (2026-10-03)

- **Why:** `ticket_snoozes.waiting_for` was fixed at the send. A case snoozed on the customer that later waited on a partner kept `customer`, so an order update never woke it and its deadline was the wrong one. DECISIONS.md § Snooze.
- `snooze-rule.mjs` returns `retarget` when an open **automatic** snooze's case moves to a different waiting party and is still only waiting; it wakes (`case_changed`, or `deadline`) when the switch made it work, left no delay, or the new deadline has passed. The eligibility checks are shared with the first snooze (`whyNotWaiting`). `snooze-record.retarget` updates the open auto row in place; the fold counts `retargeted`.
- Tests: rule (both directions, the four wake cases, manual and same-party left alone), the record's write and refusals, and the fold wiring. Agent suite 2,003 pass. Not proven on real data: `ticket_snoozes` has 0 rows and `AGENT_AUTO_SNOOZE` is not on locally.

## Linked threads tab is amber (2026-10-02)

- The « Linked threads » tab and its messages are amber instead of teal, matching linked mail in the Activity tab, so another thread's mail never reads as this thread's. Done by re-pointing the teal tokens inside the section (`.linkedSection`); new tokens `--warning-strong` and `--warning-ink` in `globals.css`. Typecheck clean; not looked at in a browser.

## Health questions never send themselves; the cosmetovigilance gate actually fires (2026-10-02)

- **Why:** ticket `ba09c1ae` (« déconseillé … GLAUCOME ? ») was filed `product`, level 1, matched no situation, and every auto-send gate would have let its draft go. DECISIONS.md § *A health condition never sends itself*.
- **Health-topic hold:** `drafting/health-topic.mjs` reads what the customer wrote (their inbound messages up to the one answered, quotes stripped, colleagues excluded) against a word list in `health-terms.mjs` (five languages, data only). A hit holds the draft whatever the category, level or situation. Over 1,116 customer messages it flags 10 tickets, all real or harmless.
- **Per-situation switch:** « never sends itself » on the Rules page, beside the collection switch (`support_exemplars.never_auto_send`). Set on CV-01 to CV-04.
- **Reasons stored and shown:** `autoSendEligible` is now `autoSendBlockers().length === 0`; every reason is saved in `ticket_drafts.auto_send_blockers`, and the health, situation and cosmetovigilance holds are shown above the draft in the ticket panel and the thread dialog. `draft -- --dry-run` prints them.
- **Bug fixed:** `COLUMNS.ticketForDrafting` never selected `category`, so the cosmetovigilance auto-send gate and the `tracking_number_given` check were dead on every real draft since drafting began.
- **The parcel-number check is now a warning, and only on « where is my parcel » replies** (DECISIONS.md § *The parcel number is a warning*). It runs when the selected rule branches on `delivery_state` / `delivery_delay_state`, or the situation declares it; it never fails a draft or stops a send. Shown amber above the draft (« Check before sending: … ») and as « Draft warning » in the Activity tab. On the 19 live drafts it would have failed by category, it warns on 7, all shipped-parcel questions.
- **Corpus fix:** P-22's moved Spanish variant had been imported as French (`_(es, …)_` is not a language marker); now `_(es — …)_`, re-translated from Spanish, re-imported and embedded. A stale P-20 translation removed.
- **Migration 63, applied.** Two columns, no data written; the CV switches were set afterwards.
- **Proven:**
  - `ba09c1ae` re-drafted in a dry run: written, and held with `health_topic (glaucome, deconseille)`;
  - the drafting store reads CV-01 to CV-04 back as held;
  - root (4,427) and agent (1,991) tests pass, and the web typecheck is clean.

  The Rules switch and the ticket-panel lines were not clicked through in a browser. Nothing auto-sends today (`DRAFT_ONLY=true`).

## Order situations: O-14 / P-20 / P-22 redrawn, rules collect, general rules writable from the editor (2026-10-02)

- **Situation boundaries:** O-14 is now any change to the *purchased* products of a placed order (add, remove, swap, size/shade/quantity). Free items are P-22 before the parcel arrives and P-20 after it, whether they are samples, gifts or anything else offered. D-02's « do not choose » now names gifts too. Titles, choose_rules and variants rewritten in `Email-Example-Queries.md`; every new variant is a real message (#3895, #2707, #4765, #5137, and four undated-order ones). Forgotten free samples moved from O-14 to P-22.
- **No real message asks to remove or swap a product**, so that half of O-14 rests on its choose_rule alone.
- **Collection:** O-09, O-12, O-13, O-14, P-17, P-20, P-22 set to `rule_directed`, in the database. `collection_suppresses` unchanged (off).
- **Rule editor:** « Use a general rule » used to only pick an existing general rule, and was hidden when the set had none. It now always shows on a new situation rule and offers « Write a new general rule », which keeps the picked findings and drops the situation.
- **Proven:** import and embed ran (60 phrasings embedded, approvals unchanged); the mode change was read back; `tsc --noEmit` clean. The editor change was not clicked through in a browser. The chooser was not re-evaluated on the new boundaries.

## Cases: linked threads tab, live lead, same customer within 14 days (2026-10-02)

- **New « Linked threads » tab** next to Conversation and Activity, on any thread whose case has others. It shows each other thread (subject, status, dates, how it joined, « the reply goes here ») and its mail, read-only. The queue shows one row per case, so this is where the hidden threads are read.
- **Migration 62, applied:** with nothing owed, a case leads with its latest thread still live. `cddd49b6` (awaiting_human) had gone to Closed behind its resolved twin. Afterwards, no case led with a finished thread while it had a live one.
- **Candidates:** another case of the same customer active within 14 days is now a candidate (`recent_same_customer`). It still needs the model or an order or parcel to link.
- **Case Linker input:** it now reads 400 characters of each candidate's opening message. In the model replay, results went from 34 right / 4 wrong links and 9 missed to 42 right / 4 wrong and 1 debatable miss. The 4 wrong are supplier mail (GLS, santediscount).
- **Backfill:** `cases:link -- --open [--with-model]` re-decides the Queue and Backlog threads and their customers' earlier threads. Two runs gave 18 links; 1003 → 985 cases.
- **Proven:**
  - migration 62 applied and checked by query;
  - every backfill link read by hand;
  - agent, root and migration tests pass, and the web typecheck is clean.

  The tab was not clicked through in a browser.

## Rule editor: link a policy where you pick the article (2026-10-02)

- **Added:** the rule editor's Reply card has a « Linked policies » field beside « Answer from an article ». It writes the same `company_policy_links` rows as the inspector's block. Before this, a rule's policies could only be linked from the right-hand inspector, and the editor never showed them.
- An existing rule's links save as soon as you pick them. A new rule has no id yet, so its picks are held, count as unsaved work, and are linked right after its first save. If a link fails, the error shows on the page; the rule itself stays saved.
- The situation's own policies show greyed, as in the inspector. O-12, for example, already gets « Modification d'adresse » from its situation.
- **Proven:** dashboard typecheck and lint only. There are no component tests for these screens, and it was not clicked through in the browser.

## Rulebook: migrated order-identity rules can be edited again (2026-10-02)

- **Fixed:** Rulebook rows now pass through the agent's `answerFromRow` normalizer before reaching the editor. Migration 59 deliberately retained legacy `order_identity: none` beside its five replacements for deployment compatibility; the dashboard previously submitted that hidden value unchanged, so saving D-01 failed with `« none » is not a finding of order_identity`.
- Save-time validation remains strict. The compatibility value is removed only while reading stored rows into the current UI contract; new invalid findings are still refused.
- **Proven:** focused mapper regression test with the migration-59 six-value shape; rule-selection and migration-59 suites; dashboard typecheck and production build.

## Cases: several email threads, one customer problem (2026-10-02)

- **Built:**
  - **Schema.** Migration 61 (not applied; copied into baselines 04/06):
    - `cases`, `case_links` and `issue_family_members` + `issue_family_transitions` (seeded);
    - `tickets.case_id` + `case_link_state`;
    - `case_message_counts` and `case_facts`;
    - the queue's case columns, and the Insights support functions + `customer_ticket_facts` on cases;
    - `case_link` in `agent_models` / `llm_usage`;
    - `chat.tickets.case_id`.
  - **Shared modules.** `scripts/lib/case-record.mjs` and `case-reply-target.mjs`.
  - **The `link` pass** (`agent/src/cases/`), between `context` and `investigate`. Its rules are deterministic, and the Case Linker is off unless `CASE_LINKER_ENABLED=true`.
  - **Ingestion.** A new conversation opens a case. A duplicate joins its original's case. The related link is no longer written. A new message wakes every snooze of the case.
  - **Investigation and drafting** read the whole case, with other threads marked. Only the reply thread is investigated, and `not_reply_target` skips the rest of drafting.
  - **Sending.** `preSendCheck` reads later messages across the case.
  - **Lifecycle.** Auto-close, the forwarding acknowledgement and priority all work per case.
  - **Dashboard.**
    - the queue shows one row per case, with « Show every thread of a case », « N threads » and « Linked thread »;
    - the thread dialog lists the case's threads, and a manual reply is refused on a thread that is not the reply thread;
    - Insights labels say « Cases ».
  - **CLIs.** `cases:link`, `cases:targets`, `cases:replay`.
- **Proven:**
  - agent suite 1969/1969; root suite 4367/4367 (the 19 old analytics failures were line endings of the working copy, cleared);
  - web `tsc` clean;
  - migration 61 applied twice to the committed baseline in a throwaway schema (duplicate chains joined to their root, idempotent, projections answer), then dropped;
  - `_live.test.mjs` checks a two-thread case in `case_facts`, the queue and `insights_support_summary`.
- **Applied 2026-10-02** (3.5 s) after two fixes:
  - a flagged duplicate never holds the target;
  - trigger `tickets_open_case`, so a worker on the old code keeps ingesting;
  - mutual duplicate pairs are joined into one case.

  Read back: 1015 tickets → 1003 cases, 0 without a case, 12 backfill links, every duplicate in its original's case, queue 1003 leads, `insights_support_summary` counts cases.
- **Not yet:**
  - the new worker and dashboard code deployed (the deployed worker runs old code; the trigger keeps its inserts working);
  - `cases:replay` run on real mail;
  - the queue and dialog seen in the browser.

  See VALIDATION_LOG item 36 and DECISIONS § Cases.

## Marketplaces configured in Setup, not in code (2026-10-02)

- **Built:** `sales_channels` (migration 60, applied; baseline 02) with `platform_key`, `label`, `handles`, `analytics_names`; `scripts/lib/marketplaces.mjs` replaces `MARKETPLACE_CHANNELS`, `ALL_MARKETPLACE_HANDLES`, `PLATFORMS` and `MARKETPLACE_SALES_CHANNELS` in every consumer (Insights services and filter, orders, VIP rule, order resolution, chat prompt, `chat.vip_customer_rows()`); twelve UI strings say `{marketplaces}`; Setup → Sales channels (`SalesChannelList`, `/api/sales-channels`) lists every handle in the orders beside the configured marketplaces. This shop's Amazon and Yves Rocher rows inserted.
- **Proven:** agent suite 1928/1928; root suite the same 19 old analytics failures, with new `marketplaces.test.mjs` and `60_sales_channels.test.mjs`; `tsc` and lint clean; order resolution dry run unchanged. **Not yet:** the Setup screen and Insights filter seen in the browser; `next build` (dev server running).

## The dashboard names the shop from its data (2026-10-02)

- **Built:** `web/lib/shop-context.tsx` (`ShopProvider`, `useShop`, `shopLabel`), filled by the root layout from `getShop()` (now with `storefrontUrl`); a title template « %s · <shop> Support OS » replaces the literal suffix on 16 pages; `useT` resolves `{store}` to the shop's name (`makeTranslate` takes defaults); sidebar store link and name, logo alt texts, login wordmark, outbound sender name in the ticket thread, the support mailbox as a recipient, the brand-voice placeholder and the demo data no longer say Qiriness. Logo renamed `brand/logo.png`.
- **Proven:** `tsc` and lint clean; root suite the same 19 old failures. **Not yet:** seen in the browser; `next build` not run (the dev server holds `.next`). **Open:** the marketplace list (see DECISIONS).

## Company name and partners read from data (2026-10-02)

- **Built:** `scripts/lib/company.mjs` (`loadCompany`, `serviceClientOf`); the shop's name (`shops.shop_name`) and two new text parameters, `company_description` and `logistics_provider_name`, replace the literals in the investigation, categorisation and spam-filter prompts, the label on our replies, the priority reasons, the management chat prompt and the sales report. The draft check and brand-voice notice no longer name the company at all. Parameter descriptions no longer carry « Qiriness: N ». Both parameters set for this shop to the old literal values, so the prompts are unchanged.
- **Proven:** agent suite 1927/1927; root suite the same 19 old analytics failures; `tsc` and lint on `web/` clean; a test caught « du le service client » before it shipped. **Open:** the web dashboard's own literals (page titles, store link, logo alt, reply name in the thread) and `MARKETPLACE_CHANNELS`.

## Investigation transcript: time, the message to act on, no company names (2026-10-02)

- **Built:** transcript labels carry date and time in shop time (`loadShopTimeZone`); the newest message is marked « DERNIER MESSAGE DU FIL » and the newest customer message, when different, « DERNIER MESSAGE DU CLIENT »; both are always kept within the budget; the heading names what the text is (customer message, someone else's, or a thread). Sender roles are generic nouns (« nous (service client) », « collègue »), and `distributor`/`supplier`/`partner`/`other` no longer fall back to « client » (also in the closure check). Applies to the Case Manager, closure and drafting history too, which share the labels.
- **Proven:** agent suite 1926/1926, new tests for each. **Not yet:** a live investigation read with the new marks.

## A customer's address given when we asked for it links them (2026-10-02)

- **Built:** customer resolution, when the sender's address finds nobody, reads what the customer wrote after we asked for `account_email`/`purchase_email` (`record.addressAnswersByTicket`) and links the one customer those addresses lead to (`matched_by: reply_email`; two customers → no link). A new message re-runs the ticket at once. `lookupCustomer` falls back to `tickets.customer_id`, so a linked customer is no longer reported to the model as unknown.
- **Proven:** agent suite 1920/1920 (runner, record and lookup tests); replayed on `c3efeb4e` it links the customer linked there by hand; dry run on 337 unlinked tickets: none qualifies today. **Not yet:** a live account ticket where the customer answers our address question.

## Partial-thread readers audited; three fixed (2026-10-02)

- **Built:** the investigation reads the whole conversation (was the newest 10 rows, which lost the opening message on 11 threads); the categoriser reads the first and the true latest inbound message (was the 10th on 7 threads); transcript labels use the sender directory (every inbound message was « client »). Audit table in DECISIONS § Audit: which passes read only part of a thread.
- **Proven:** agent suite 1915/1915, with a test per fix. **Open at the time:** an address given in a reply was not used to find the customer; built in the entry above.

## Order identity: later replies read; five situations instead of `none` (2026-10-02)

- **Built:**
  - Order resolution reads the customer's own words in every later inbound message (`record.laterInboundByTicket`, only on threads with 2+ inbound messages). An address given there confirms the order; a number given there counts only if it confirms.
  - `metadata.order_resolution` records `found_order_name` (the order a reference led to, even unconfirmed) and `unmatched_reference`.
  - `order_identity` values: `resolved`, `no_number_known_sender`, `no_number_unknown_sender`, `number_not_found`, `other_email_same_name`, `other_email` (`none` removed). They appear in the Rulebook as conditions; the rule text per situation is to be written there.
  - Code trims the questions to the situation, for the rule's asks and the model's alike: known sender → number only; order found under another address → the address only, naming the order (« Nous avons bien retrouvé la commande #6668… »).
  - `getOrderContext` tells the model which situation it is and, when found, the order number, with « ne pas le redemander ».
  - Migration 59: the 16 rules on `order_identity: none` also carry the five new values (`none` kept). Applied.
- **Proven:** agent suite 1912/1912; migration 59 tests; root suite the same 19 old analytics failures. Dry run over 492 unlinked tickets: 5 newly confirmed, all by ownership, nothing else moved; the one false hit seen (« exemple # 5012 » from our auto-reply) is now refused. On the test ticket that exposed it (`c3efeb4e`, « Order Problem - TEST », linked to #7093 by hand), a dry run of the new resolver confirms #7093 from the third message (`message_email`); the old one says `no_candidate`. Its first replies asking for both were right: the sender matched no customer (`no_number_unknown_sender`). **Not yet:** a live investigation + draft on an `other_email` ticket; the Rulebook showing the new values in the browser.

## Situations: a choose rule for the chooser (2026-10-02)

- **Built:**
  - `support_exemplars.choose_rule` (migration 57, applied) with the owner's 40 rules written in.
  - A `**choose_rule**` line under each entry of `Email-Example-Queries.md`, read by the importer.
  - The situation chooser shows each candidate's rule and is told to apply it, including when not to choose.
- **Proven:** chooser, parser and migration tests; all 40 rules read back from the database. **Not yet:** a near miss or tie seen settled with a rule.

## Knowledge articles become FAQs (2026-10-01)

- **Built:**
  - Article categories read « <subject> FAQ » (« Order FAQ », « Product FAQ »…); `faq` reads « General FAQ »; Brand story is unchanged. Ticket labels are untouched.
  - `other` is no longer an article category: removed from the picker, `KNOWLEDGE_CATEGORIES` (both copies) and `knowledge_documents_category_check` (migration 58, applied to dev; 0 rows moved). New articles and unplaceable imports default to General FAQ.
  - `categoriesToSearch`: order, delivery and promotions tickets search all three of those FAQs; `other` is dropped from the always-searched set.
  - FAQ sections stay one chunk up to 1,200 tokens; brand stories keep the 450-token packing. No existing chunk changed.
  - « How to write an FAQ » button in the article editor (hidden on brand stories): one question per Heading 2, 2–3 rewordings as plain lines, a short answer, rules go in Policies; EN and FR.
  - The same guide as a popup from the top right of the Knowledge page, above « Test the agent » (`FaqGuideDialog`, on the shared `Dialog`).
- **Proven:** retrieval 274/0; chunker, taxonomy and category tests pass; migration 58 tests pass and the live constraint matches; root suite 4114 pass (the same 19 old analytics failures); `tsc` and lint on `web/`. **Not yet:** the panel and labels seen in the browser; a retrieval eval run with the new groups (`npm run eval:diagnose`).

## Cosmetovigilance on its policy; forwarded tickets tagged (2026-10-01)

- **Built:**
  - The cosmetovigilance rules branch on `policy_attached`, as D-33 does. CV-01, CV-02 and CV-04 each have two rules on `attached` (product named or not) that answer from `product_reaction_complaint_policy` only: product and batch number, place of purchase, an optional photo, what happens next for each purchase route, and see a specialist if symptoms persist. Each also has a `not_attached` fallback that hands over to a person. CV-03 has both branches too. 11 rows written to `support_answers`; `reaction_signalee` is unchanged.
  - The « stop / layering / cautious reintroduction » advice is gone: the policy does not contain it.
  - The ticket queue tags a ticket the forwarding pass is handing to a colleague: after first reply, pending, failed, or forwarded. A chip on the row and a line under the header. The Rules page tags a situation whose category is forwarded, in the rail and under the canvas title (`situationForwarding`, the worker's `planRoute`); 4 of 40 today, CV-01 to CV-04. `scripts/lib/forwarding-tag.mjs`, `readForwardingFacts` in `forwarding-service.ts`, `ForwardingTag.tsx`.
- **Proven:** rule selection checked offline for every situation, policy state and product state. A rehearsal selected the attached CV-01 rule with every check passing. forwarding-tag 10/0; agent 1835/0; root 4044 pass (the same 19 old analytics failures); `tsc` and lint on `web/`. **Not yet:** the tag seen on a real ticket; the fallback rehearsed with the policy switched off (VALIDATION_LOG 24).

## Promotions: P-18 rebuilt kind-first, as drafts; the lookup refuses codes not in the message (2026-10-01)

- **Built:**
  - 14 P-18 drafts as a tree: kind, then validity for codes, then outcome under an active code. They replace the four approved validity-only rules; approve and withdraw together.
    - The draft `aucun_code_identifie_code_seul` is superseded and removed.
  - `lookupPromotion` refuses ANY code absent from the message, before looking it up; the refusal reads as validity `unknown`, never `not_found`.
  - Two-word codes are accepted.
  - P-18's needs: `promotion_eligibility` replaced by `promotion_outcome`, in the source file and the row.
- **Proven:**
  - 360 combinations: one rule each, no ties, no gaps.
  - Agent 1890/0.
- **Not yet:**
  - Drafts unapproved; the four approved rules are still live.

## Promotions: offers named only if usable, ranked by use; P-21 drafts (2026-10-01)

- **Built:**
  - `listActivePromotions` names only offerable codes and describable automatic offers; the rest are counted, not named.
  - `lookupProductOffer` includes automatic offers, on the products that earn them and the one they give.
  - Both lists are ranked by orders in the last 30 days (`loadRecentUsage`).
  - `product_offer` gains `specific_automatic`; `specific` still means a code.
  - P-21 drafts: new `p21_offre_auto_produit`, rewritten `p21_offre_en_cours`. The approved `p21_offre_produit` is unchanged.
- **Proven:**
  - Agent 1887/0.
  - Live:
    - The Monodose mask gets the 3+1, the LED mask `UKLED20`.
    - The active list leads with Masque Or (61) and wrap vitaminé (59), with 19 codes withheld.
  - P-21 enumerated: each `product_offer` value selects one rule.
- **Not yet:**
  - Drafts unapproved.
  - The free-shipping usage gap (1,659 lifetime against 16 recent) is unexplained.

## Promotions: rules for code vs automatic offers, as drafts (2026-10-01)

- **Built:**
  - 12 draft rules in the `promotions` set. Nine are shared and branch on `promotion_identity` × `promotion_outcome`; three are keyed to P-18.
    - `aucun_code_identifie_code_seul` is the fix for the approved `aucun_code_identifie`. Approve one and withdraw the other together.
  - The promotions rulebook opens whenever identification found a promotion, not only by category.
  - A typed code is looked up deterministically after identification.
- **Proven:**
  - Every identity × outcome × validity combination under P-18, P-17 and no situation (360 cases) simulated: one rule or none, no ties.
  - Both sets validated with the rule editor's own checks.
  - Agent 1881/0.
- **Not yet:**
  - No rule approved: the live agent is unchanged until someone approves them.
  - Wording not reviewed by the team.
  - No end-to-end draft run on a real ticket.

## Promotions: why an offer did or did not apply (2026-10-01)

- **Built:**
  - `promotion-outcome.mjs` (pure) and the `checkPromotionOutcome` tool. They check one promotion against the ticket's order, or else the last abandoned checkout: dates, delivery country, qualifying items, threshold (before and after discounts), the free item being in the basket, and combination with what else applied.
  - It is chained automatically after `identifyPromotion`.
  - A charged free item on the order names the offer when the customer's description pointed elsewhere.
  - New need `promotion_outcome`. Migration 58, applied 2026-10-01, widens the situations' needs check.
  - The collections sync also fills collections an active promotion is scoped to. Run 2026-10-01: « Masques Monodose », 10 products.
  - Ticket panel labels for the new need.
- **Proven:**
  - Agent 1879/0; root 4157 pass (the same 19 old analytics failures); `tsc` and lint on `web/`.
  - 49 real tickets with a confirmed order:
    - #7072 free shipping refused as `outside_destination`.
    - #4687 and #3440 as `expired`.
    - #4977 « produits offerts manquants » as `applied`, which makes it a packing problem.
    - All three #6452 tickets reach « Masque Or offert » `conditions_met`.
- **Not yet:**
  - Gifts left out of the basket or out of stock get no outcome.
  - A 3+1 applied to one product of several reads `applied`.
  - No rule branches on `promotion_outcome`.

## Promotions: a ticket is identified as code or automatic offer (2026-10-01)

- **Built:**
  - `identifyPromotion` (`promotion-lookup.mjs` `identify`) matches the codes a customer typed and the offers they describe against the shop.
    - It covers both kinds: codes, and automatic offers (free shipping, gift, 3+1, % or € off).
    - The decomposer now reports described offers in `entities.offers`.
  - The tool is the promotions opening move. It also runs on `order`, `delivery`, `payment` and `product_stock` tickets when an offer or code is mentioned.
  - `promotion_identity` now takes `code` / `automatic` / `both` / `ambiguous` / `none` / `unknown`, and its details name the matched offers.
  - The ticket panel shows the matched offers, or the candidates.
- **Proven:**
  - Agent 1856/0; root 4117 pass (the same 19 old analytics failures); `tsc` and lint on `web/`.
  - Real decomposer plus matcher over 39 real promotion tickets: 35 agree with the hand label.
- **Not yet:**
  - No rule branches on the new values. P-18's « aucun code identifié » can still ask a free-shipping complaint for a code.
  - The two « le cadeau … » misses are the decomposer's.

## Promotions: offers labelled by what they do; automatic offers on the setup screen (2026-10-01)

- **Built:**
  - `scripts/lib/promotion-mechanic.mjs` labels every promotion from Shopify's structure: free shipping, gift, multi-buy, order or product discount, app. The title is never read, and nobody maintains the labels.
  - The sync fetches the reward of a buy-X-get-Y offer (`DiscountOnQuantity`): how many items, and how much off them.
  - Migration 57, applied 2026-10-01: `promotions.describable_in_replies`, default true. All 331 rows took the default.
  - `/agent-setup/promotions` gains an « Automatic offers » list. Each offer shows its label, Shopify's summary and what it cannot be combined with. Its switch keeps the offer out of replies.
  - `listActivePromotions` skips switched-off offers and marks the rest « offre automatique, sans code ».
- **Proven:**
  - Read-only run against live Shopify: all 331 discounts labelled, none `unknown`. The six gift and multi-buy offers report their item as free.
  - Root 4075 pass (the same 19 old analytics failures); agent 1836/0; `tsc` and lint on `web/`.
- **Not yet:**
  - The screen has not been looked at.
  - The reward value reaches `promotions` at the next sync.

## Promotions sync: complete product lists, shipping destinations (2026-10-01)

- **Built:**
  - The discount sync fetches every product and collection a discount is scoped to. It used to stop at 20 without noticing. `expandDiscountItemPages` in `sync-shopify-promotions.mjs` follows the list only where Shopify says it continues, via `fetchDiscountItemsPage`.
  - `rule_snapshot.destination` stores where a shipping discount applies (`all`, or country codes plus `include_rest_of_world`).
  - First step of the code-vs-automatic promotion work. Measured beforehand: about as many automatic-offer tickets (gifts, 3+1, free shipping, sales) as code tickets, mostly filed outside `promotions`.
- **Proven:** new mapper and expansion tests pass. Read-only run against live Shopify: wrap vitaminé 20 → 98 products, Masque Or 20 → 97, QIRINESS20 20 → 94, BIENVENUEQIRINESS 20 → 55; free shipping from 70 € → `FR` only. Synced to `promotions` 2026-10-01 (331 discounts); stored lists match, and the operator's `offerable_in_replies` choices survived the sync.

## Knowledge: policy search path and « Core setup » retired; list scrolls (2026-10-01)

- **Built:**
  - `policy_answer` removed from the need vocabulary. Policies reach the agent by key only; `searchKnowledge` stays for product and brand questions.
  - The « Core setup » checklist removed from Knowledge; `core_topic` is `brand` only.
  - Migration 56, applied 2026-10-01: strips `policy_answer` from 20 situations, adds `policy_attached`, and narrows both checks.
  - New need `policy_attached` (`attached` / `not_attached`). D-33 and D-07's four rules branch on it: answer from the policy, or a fallback when it is gone. D-33 now answers instead of always handing off.
  - The Knowledge article list scrolls inside its panel. The pane was not a flex container, so the list overflowed instead of scrolling.
  - « Other » is the last article group.
  - Articles a test run had tested can be deleted again; the empty « Untitled article » that could not be deleted is gone.
- **Proven:** agent 1834/0; root 4031 pass (the same 19 old analytics failures); `tsc` and lint on `web/`. **Not yet:** looked at on screen; a D-33 or D-07 ticket run end to end.

## Agent Setup: company policies (2026-09-30)

- **Built:**
  - A **Policies** tab before Rules: write a policy once (name, key, when to use it, text with parameter placeholders, active), with its versions kept.
  - **Linked policies** on a situation and on a rule.
  - One agent tool, `getPolicy(policy_key)`, restricted to active keys. A situation's linked policies are read before the model's first turn, a selected rule's are attached, and any other policy may be fetched by the agent.
  - Drafts get the current text under one instruction; the case file and the draft record which policies and versions were used; the ticket page lists them.
  - Migration 55, applied 2026-09-30. The library is empty until the owner writes it.
- **Proven:** unit tests for the record, the tool (enum, inactive, unset parameter), the opening move, the case-file record, the drafting section and migration 55 (root 4012 pass, the same 19 old analytics failures; agent 1834/0). `tsc` and lint on `web/` pass.
- **Not yet:** on screen, a policy written and linked, or D-07 / D-33 moved. See VALIDATION_LOG § 22.

## Situation matching: tie margin 0.01 → 0.05 (2026-09-30)

- **Built:** `DEFAULT_MIN_MARGIN` in `exemplar-retrieval.mjs` raised to 0.05, so a match above 0.65 whose runner-up is within 0.05 is `ambiguous` and goes to the situation chooser instead of being committed on score. Reverses the 2026-08 cut to 0.01, which was made when ambiguous meant discarded.
- **Proven:** agent unit tests (1834/0). Replayed through the live subject-filtered search on 2026-09-30 (158 opening messages, the chooser on `gpt-6-luna`): 15 of 77 matches (19%) go to the chooser, not the ~58% the unfiltered sweep predicted, because the production median margin is 0.108. On the 3 in the 0.01–0.03 band the chooser was right all 3 times when read by hand; the score got 2, having filed a thank-you as D-36. **Not yet:** the 10 tickets in the 0.03–0.05 band read, a sample big enough to give a rate, or seen live in the worker.

## Tickets: snooze (2026-09-30)

- **Built:** `ticket_snoozes` (migration 54, applied 2026-09-30); a **Snoozed** tab; a **Snooze** menu on the ticket (later today, tomorrow, a date, or until the customer / an operations partner / a colleague replies), with Unsnooze and a banner. The fold snoozes automatically after a **sent** reply of ours that leaves the next step to someone else, behind `AGENT_AUTO_SNOOZE` (off). Wakes: new mail at ingestion, the fold when the case comes back to us, a deadline sweep each poll, a person, and an order update on a partner's snooze. New parameter `customer_reply_wait_days`, set to 3 for Qiriness. Auto-close skips snoozed tickets. `npm run snooze -- --dry-run`.
- **Proven:** unit tests for the rule, the record, the fold wiring, ingestion, the sweep, auto-close, the order webhook and migration 54 (root 3974 pass / the 19 old analytics failures; agent 1823/0); `tsc` and lint on `web/`; the dry run against the live data. **Not yet:** on screen, or live in the worker. See VALIDATION_LOG § 21.

## Settings → Agent settings: choose each agent's model (2026-09-30)

- **Built:** a « Change » link under each agent's model (spam, categoriser, situation chooser, decomposer, investigator, drafting, Home chat), listing the chat models the OpenAI key can call. The choice is stored in `agent_models` (migration 53) and overrides `AGENT_*_MODEL` / `CHAT_MODEL`; the worker reloads it every poll and rebuilds its model clients on a change, the test chat and Home chat read it per run. « Back to default » returns to the env var. Contact can see, not change. Reasoning models (gpt-5 and later, o-series) get a 4,000-token completion floor so the worker's small caps are not eaten by reasoning.
- **Proven:** unit tests (`agent-models`, the transport, role gate, migration 53 against the baseline); `tsc` and lint on `web/`; full `npm test` shows only the 19 migration failures that were there before. Migration 53 applied 2026-09-30; the table reads back empty through PostgREST. **Not yet:** the picker looked at in a browser, a worker poll seen picking up a change (`agent.models_changed` in the log).

## Tickets: freshness pills in the header (2026-09-30)

The Insights line (Orders synced · Email last message · Nightly sync) now also sits top right on /tickets. One component, `components/ui/FreshnessStrip`, for both pages, fed by the same `insights_freshness` RPC (`readFreshnessItems`, which never fails the page). Proven: `tsc`, lint; not looked at in a browser.

## Tickets: approved replies step aside, « Create draft », formatted replies (2026-09-30)

- **Built:** an approved draft is greyed, without buttons, until the worker puts it in the mailbox; then only a line says where it went. « Create draft » then opens a reply box of the person's own, sent through the same outbound worker as a `manual` action (`POST /api/tickets/[id]/reply`), threaded under the customer's latest message. The reply box (new and editing) has bold, italics, underline, lists and links. Replies are sent as HTML cut by `scripts/lib/reply-html.mjs`. The draft's `[[marker]]` now goes out as its link; before, the literal brackets were sent. Migration 52 applied 2026-09-30. A manual reply starts no agent pass.
- **Proven:** unit tests for the sanitiser, the manual action, the pre-send check, the runner and the adapter; migration tests; `tsc` and lint on `web/`; migration 52 read back and the new columns returned through PostgREST. **Not yet:** looked at in a browser, or sent through the real mailbox. See VALIDATION_LOG § 20.

## Settings → Dev info: architecture and subscriptions (2026-09-30)

New tab `/settings?tab=dev` (developer and management). A diagram of the stack — Vercel dashboard, Render worker, GitHub Actions nightly sync, Supabase, Shopify, Microsoft 365, OpenAI, Klaviyo, DERET (planned) — and a subscriptions table. Data is hand-kept in `web/lib/dev-stack.ts`; plans and monthly costs are blank until entered. OpenAI models and 30-day spend are read live from the agent roster. Proven: `tsc`, lint, i18n test; not yet looked at in a browser.

## French / English interface: Home and Login (2026-09-30)

- **Built:** the management chat (`components/chat/*`) and the sign-in page read the dictionary. The four starter prompts are translated too, so a French reader's click asks the model in French. Sign-in errors from `/api/auth/login` are mapped to words in the reader's language when the sentence is one of the route's known ones.
- **Not done / to know:** the sign-in page uses the default (French) or the `qos_lang` cookie from an earlier visit; there is no language switch there, because saving the choice needs a session. The chat's SQL, results and the model's answer are as the model wrote them.
- **This completes the screens.** `tsc`, a clean `next build`, 54 tests and the key check (1,933 keys) pass; none of it has been read on screen.

## French / English interface: Orders, Settings, Conversations (2026-09-30)

- **Built:** the Orders list and order page (`components/orders/*`), Settings (My info, Agent settings, Integrations, the Klaviyo key card) and the Conversations page read the dictionary (`messages/pages-orders.ts`, `pages-settings.ts`). **Settings → My info now has a Language card** with the FR | EN switch; it is the same component as the user menu (`components/app-shell/LanguageSwitch.tsx`), kept mounted when the menu closes so a switch in progress is not lost. Role names are shared keys (`role.*`).
- **Shopify status words:** the services word each status once in English (`Partially fulfilled`), so `lib/order-enums.ts` maps the label back to a key (`orderEnum.PARTIALLY_FULFILLED`, `status.*`) and prints the label itself when it has no translation; nothing in the services changed.
- **Still English:** dates baked by the services (`Placed`, `Shipped`, `Cancelled …` — `dateTime()` in `orders-service.ts`), the agent names and jobs in Settings → Agent settings, the long captions on that tab, and server error sentences.
- **Checked:** the `/api/preferences/locale` route is on no role's denied list (`dashboard-auth.mjs`), so every role can switch. `tsc`, a clean `next build` and the key check (1,871 keys) pass; nothing was read on screen.

## French / English interface: Agent Setup (2026-09-30)

- **Built:** the tab bar, header, Knowledge (library, article and brand-voice workspaces, pickers, editor toolbar), Parameters, Promotions, Collections, Recommendations, Senders, Forwarding, the Rules screen and rule editor, and the test chat's controls read the dictionary (`web/lib/i18n/messages/setup-*.ts`). In French the sidebar item is **« Config Agent »**; English stays « Agent Setup ». Article statuses and core-topic names are shared keys (`articleStatus.*`, `coreTopic.*`); `StatusChip` words go through `<Tx>`.
- **Left in English on purpose (long wording, decided with the owner):** the explanatory paragraphs (tab ledes, intros, callouts, hints, the "how a rule is chosen" recap, delete warnings, the long placeholders). Also as written: rule text and keys, situation names, the rule vocabulary (needs, findings, asks, routes, tones), parameter labels and descriptions, knowledge articles and brand voice, forwarding templates and the FR/EN acknowledgement wording, and the test chat's run transcript (the agent's own trace).
- **Known gap:** "Updated 2h ago" on articles comes from `knowledge-mapper.ts`, which words the age in English before the screen sees it.
- **Proven:** `tsc`, a clean `next build`, and the scripted key check (1,708 keys). Not read on screen; French wording is unreviewed.

## Dictionary trim (2026-09-30)

- The browser now receives only the active language's dictionary: the root layout passes `DICTIONARIES[locale]` to `I18nProvider`, and `useT` reads it from context instead of importing both. First load fell from 180 to 157 kB on `/tickets` and from 172 to 129 kB on `/insights/sales`. Server code (`getT`) still imports both. Proven by `tsc` and a clean build; not by a browser.

## French / English interface: Insights (2026-09-30)

- **Built:** all seven panels (Overview, Sales, Customers, Marketing & funnel, Fulfilment, Support, AI agent), the shell (tabs, filter bar, freshness strip, pins, live refresh, report download), the charts and the Segment Finder / VIP rule read the dictionary (`web/lib/i18n/messages/insights-*.ts`, ~700 strings). Numbers, money, percentages and axis ticks follow the language (`1 234,50 €` / `€1,234.50`), hand-built so server and browser print the same characters (`lib/insights-format.ts`, now taking a locale; `useFormat()` / `getFormat()` bind it).
- **Periods:** the shared range module (`scripts/lib/insights-range.mjs`, also read by the monthly report) still words periods in English, so the dashboard rebuilds them from the range's fields in `lib/insights-labels.ts` (range and comparison labels, bucket labels, freshness lines, country names). `InsightsPage` swaps them into the context once, so no panel handles it. Series points carry their `grain` so charts relabel themselves.
- **Reasons are keys:** a `blockedReason`, a panel notice or a scope reason is now a dictionary key when the service knows the sentence (`insights.blocked.marketplace`, `insights.marketing.klaviyo*`, `insights.sales.notice*`); the screen translates it and prints anything else as it came (raw Shopify errors).
- **Segment Finder:** description and validation errors are rebuilt/mapped client-side (`lib/segment-messages.ts`); `segment-finder.mjs` is unchanged.
- **Proven:** `tsc`, a clean `next build`, the i18n and shared-module tests (54 pass), and a scripted check that every `t("…")` / `"insights.…"` key exists (1,338 keys). **Not proven:** nobody has read the French on screen or checked for hydration warnings in a browser; the wording is unreviewed.
- **Still English:** the rule-based "Management signals" text (`sales-overview.mjs`, shared with the report), the monthly report itself, product/collection/campaign names (data), server error messages, page `<title>`s, and Orders / Agent setup / Settings / Home / Login. The client bundle now ships both dictionaries (about +40 kB first load); shipping only the active one is the obvious trim.

## French / English interface: Tickets and Conversations (2026-09-29)

- **Built:** every string in `web/components/tickets/*` (list, detail, draft panel, context rail, Irrelevant tab, dialogs, `/conversations`) and the sidebar badges now read from the dictionary. Messages live in `web/lib/i18n/messages/` (`shared.ts` for enum labels reused across screens: category, status, level, team, order/delivery state, needs, sender, time; `tickets-view|panels|dialogs.ts` for the screens). `lib/relative-time.ts` and `lib/draft-outbound.ts` take `t`; dates and numbers go through `lib/i18n/format.ts`.
- **Server strings:** ticket activity events now carry `tool` / `verdict` codes (`TicketActivityEvent`) that the screen translates; the English `title` stays as the fallback.
- **Proven:** `tsc`, `next build`, `node --test` (i18n + attachment reasons, 10 pass), and a scripted check that every `t("…")` key used in the tickets components exists in the dictionary. **Not proven:** nobody has read the French on screen; the wording is mine and unreviewed (see `web/lib/i18n/GLOSSARY.md`).
- **Deliberately still English:** what the agent wrote per ticket (headline, findings, action, situation names, `detail.facts` labels and lines from `lib/ticket-detail.ts`), the server-side load-error sentences, and page `<title>`s. `TicketStatCards.tsx` is not rendered anywhere and was not converted.

## French / English interface, foundation (2026-09-29)

- **Built:** `web/lib/i18n/` (dictionary, `t()`, plurals, locale-aware formatters), a **FR | EN** switch in the user menu, `PUT /api/preferences/locale`, `<html lang>` from the choice, and the sidebar + top bar translated. Default French. See `DECISIONS.md § Interface language`.
- **Proven:** `tsc`, `next build` and `web/lib/i18n/i18n.test.mjs` (3 tests: default, plurals, FR/EN formatting). **Not yet checked in a browser** (no browser checks unless asked), and the `user_metadata.locale` round trip to Supabase is unproven against the real project.
- **Not done:** Tickets, Insights and the rest are still English. `tsconfig.json` gained `allowImportingTsExtensions` so the pure i18n files load under `node --test`.

## A switch per destination (2026-09-29)

- **Each destination has its own on/off switch** on the Forwarding page, beside the global one. `forwarding_destinations.active_since` (migration 51): switched on at a moment, it receives only mail received after it; off keeps the address and description.
- **Off:** new mail is not routed to it, and follow-ups on tickets already routed to it stay with the contact team. **Back on:** decisions taken before are re-taken; mail from while it was off is never sent. A new destination starts off; removing the address switches it off.
- **Migration 51 applied 2026-09-29**: the six destinations with an address are on; Défectueux has its address back and is off. Rehearsal unchanged: 23 of 35 would go, 12 kept.
- Tests: agent 1,799 pass (runner 22), migrations 04/49/50/51 pass, shared lib pass. Web `tsc` and lint clean. Not opened in a browser.

## Forwarding runs on destinations, with the acknowledgement (2026-09-29)

- **The forwarding pass now routes on `forwarding_destinations`** through `planRoute` and the b2b chooser, whatever the request kind. `category_forwarding` is no longer read.
- **Master switch** (`forwarding_settings.forward_since`, migration 50): « Turn on forwarding » on the page records the moment; only mail received after it is forwarded. Off by default.
- **Decisions stored per ticket** (`ticket_routing`), reused until the category or kind changes; follow-ups go to the same destination.
- **Cosmétovigilance waits for our first reply** (an outbound message on the ticket), and the note says one was sent.
- **The acknowledgement is sent**: after a successful forward, once per ticket, through the outbound worker's reply-draft-and-send path. Never to our domains or to automated senders; `requested` before the send; a failed one retried up to 5 times on later polls. Tickets forwarded while it is off are marked skipped.
- **`forward:dry-run -- --since=<date>`** rehearses on older mail. Rehearsed since 2026-07-01 on the live data: 23 of 35 messages would go (Comptabilité 6, RH 7, Marketing & communication 7, Marché France 1, Export 1, Cosmétovigilance 1), 12 kept (the Nocibé POs, PFAS, TCC); 20 acknowledgements skipped because they are off.
- **Migration 50 applied 2026-09-29.** Forwarding is still **off** (`forward_since` null) and **nothing has been sent**.
- Tests: agent 1,794 pass (forwarding runner 17, rules 17), shared lib 740, migrations 49/50/04 pass. Web `tsc` and lint clean. Not opened in a browser.

## A small router for b2b (2026-09-29)

- **`agent/src/routing/destination-router.mjs`**: `planRoute` (stays / fixed / choose, no model) and `createDestinationChooser` (one `gpt-4o-mini` call, `AGENT_ROUTER_MODEL`, picks a destination by id from the descriptions or keeps the ticket). Usage recorded under pass `other`. 7 tests.
- **`npm run route:preview`** (agent): read-only preview over real tickets.
- **Checked on the 19 real b2b tickets**: 19 of 19 after adding « not existing retailers' orders » to the Marché France and Export descriptions (without it, all 10 Nocibé POs went to France). Stable over five runs except the TCC shipping question (Export or kept).
- **Défectueux switched off** (address cleared); product problems stay in the normal flow.
- **Not wired in.** Nothing forwards on the router's decision yet; the forwarding pass is unchanged.
- Tests: agent 1,792 pass.

## Forwarding destinations (2026-09-29)

- **Named destinations replace one address per category** (`forwarding_destinations`, migration 49). Each has an address (empty = off), the business's description of what it handles, its categories and optional request kinds, whether it only takes mail matching its description, when it is forwarded (at once / after our first reply), and its wording in the acknowledgement.
- **The acknowledgement** (`forwarding_settings`): fixed FR/EN templates with `{service}`, `{note}`, `{shop}`, a per-destination extra paragraph, French for French mail and English otherwise. **Off by default. Nothing sends it yet.**
- **`/agent-setup/forwarding` rebuilt**: where each of the 14 categories goes today, one card per destination, the acknowledgement with a live preview. Shared validation and rendering in `scripts/lib/forwarding-destinations.mjs`.
- **Loaded with the business's seven destinations**: Comptabilité (b2b), Marketing & communication (partner_collaboration), RH (careers), Marché Export and Marché France (b2b), Cosmétovigilance and Produits défectueux (after our first reply; défectueux only on product problems and complaints matching its description). b2b is the agent's choice between three; everything else not listed stays.
- **Migration 49 applied 2026-09-29**: both tables created empty with RLS on, then the seven rows written through the shared validation. The Comptabilité acknowledgement rendered from the stored rows reads « Nous l'avons transmis au service comptabilité », with its extra paragraph, signed « Le service client Qiriness ».
- **Not yet routing.** The forwarding pass still reads `category_forwarding` with the `contact`-only rule, and the live worker does not run it. The router, the dry run on the real tickets, the acknowledgement send and the after-first-reply trigger are the next steps.
- Tests: `forwarding-destinations.test.mjs` 13 pass, `49_forwarding_destinations.test.mjs` 5 pass, `04_support` / `_shared` / routing pass. The 19 analytics copy failures (06 vs 11–37) are unchanged. Web `tsc` and lint clean. Not opened in a browser.

## « Edit case »: a person corrects a ticket (2026-09-29)

- **One « Edit case » mode on the ticket rail.** Category, Level, State, Team, Priority band and Situation become pickers in place; one Save. Investigation, Case, Required action and Rule stay read-only. « Human override » marks a corrected field (the automatic value on hover), with « Reset to automatic » while editing. No approval step, and nothing is sent.
- **What a Save triggers** (`scripts/lib/ticket-overrides.mjs`): a new situation or category queues one investigation for the next poll. A new situation, category or level raises `case_current.version`, so open drafts are withdrawn at once and the pre-send check refuses them. Team, priority and state move nothing.
- **A forwarded or out-of-scope category is never investigated.** The investigation's own `isInvestigable` is asked of the ticket as it will be: kind `contact`, b2b, level 4, duplicates and subjects not enabled. The draft is still withdrawn.
- **Corrections stick.** The categoriser keeps a person's category, level and team and stores its own reading as `ai_value` (the level ratchet reads that). A person's state holds until the customer writes again. A person's situation is carried as `verdict: 'human'` with its own needs, until a later second request is matched on its own. A priority pin sets the band; the ticket still climbs inside it, and level 4 stays high.
- **Situation & rule** leads with the situation's name. While the match is unsettled it offers the nearest three with « Apply ». The matcher now stores the top three (`exemplar_match.top`).
- **Migration 48** (`tickets.overrides`, `ticket_overrides`, `ticket_queue.overrides`). **Applied 2026-09-29**: 1,003 tickets read `{}`, the audit table is empty with RLS on, and PostgREST serves the column on `ticket_queue` and the investigation projection.
- `eval:exemplar-needs` excludes situations a person chose. `eval:fold` unchanged: 79 of 132.
- Tests: agent 1,785 pass. Root suite: new tests pass; the 19 failures are the analytics function copies (06 vs 11–37), already failing before this change. Web `tsc` and lint clean. Not run in a browser.

## The monthly sales report is mailed on the 1st (2026-09-29)

- **The worker mails last month's report** on the 1st of each month from 08:00 Paris time, from the support mailbox, as an HTML attachment. In French: subject « Rapport des ventes E-commerce Qiriness - Septembre 2026 », a one-sentence body signed « Agent Contact Qiriness ». Catches up until the 7th if the worker was down. Not saved to Sent Items.
- **Recipients:** every active `management` dashboard account (3 today) plus `SALES_REPORT_EXTRA_RECIPIENTS`.
- **`GET /api/reports/sales?month=`** (dashboard): the same report for the worker, behind `SALES_REPORT_SECRET`; 404 while unset. Checked locally: 401 without or with a wrong secret, 200 with August 2026 (128 KB, 18 s).
- Once per month via `integration_events` (`sales_report_mail`); failures retry every 30 min, 5 attempts. No migration.
- **Off until configured:** `SALES_REPORT_SECRET` on Vercel and Render, `SALES_REPORT_URL` and `SALES_REPORT_EXTRA_RECIPIENTS` on Render.
- **The body ends with a P.S.** saying to download the attachment and open it in a browser: a mail client's preview runs no script, so the tabs and switch do nothing there.
- **The report works on a phone.** Measured at 375 px in headless Chrome across every tab and comparison. Before: the page scrolled 105 px sideways, three tables ran off screen, only two of the four tabs showed, and the chart's labels were about 4 px. Now: no sideways scroll; tables scroll inside their card; tabs in a 2×2 grid; the comparison switch full width; buttons 36–42 px tall; the trend chart has its own phone drawing (360 wide, every other month labelled). Desktop unchanged. Channels (6 columns) still scrolls 51 px inside its card.
- **Fix: on a phone, YoY and 6M on 6M did nothing, and every version showed stacked with no titles.** The phone opened the attachment in a preview that runs no JavaScript, and the switches were a script. They are now hidden radios and CSS: no script in the file at all. Checked in headless Chrome by tapping every section, comparison and card tab, at 375 px and at 1,280 px: 27 checks each, one view, one comparison and one pane visible every time, no sideways scroll. Sent again to the developer's address for a check on the phone.
- **`npm run report:sales:test [-- --month=YYYY-MM]`** (agent): sends one month to `SALES_REPORT_EXTRA_RECIPIENTS` only, with no record, so it cannot stand in for the 1st.
- Tests: agent 1,780 pass (+8). Web `tsc` and lint clean. **Sent for real once**: August 2026 from contact@ to the developer's address only, via a local dashboard (128 KB).

## Send check fix, and sending from the sync-only worker (2026-09-28)

- **Fix:** the pre-send check cancelled a second reply on a ticket as `already_answered`, because it counted our earlier sent reply to an older case version. It now counts only sends for the same version or a newer one. Found on the test thread `c3efeb4e`: after the fix, the re-approved reply was created in the support mailbox's Drafts folder (held by `OUTBOUND_STOP_BEFORE_SEND`).
- **`--also=send`:** the Render worker (`--stop-after=ingest`) can run the send stage without categorising or investigating. Only `send` is accepted.
- **Live on 2026-09-28:** the Graph webhook. Two subscriptions were created by the Render worker once `MAIL_WEBHOOK_URL` held the full route. A customer reply was stored about 10 s after arriving (notification → `sync_mailbox` job → read).
- Agent tests: 1,772 pass.

## Mail layer v1: provider contract, job queue, dormant Graph webhook, the send path (2026-09-28)

- **Checked the brief against what exists first.** Delta sync of Inbox + Sent Items, per-folder cursors saved page by page, immutable ids and « only new mail moves a ticket » were already built. The 60 s poll already beats the proposed 5-minute reconciliation. The Case Manager's derived queues already are the « process new inbound » signal. None of that was rebuilt.
- **`MailProvider`** (`agent/src/mail/`): the contract, and `OutlookGraphAdapter` wrapping the existing Graph client and mapper. The delta poller now reads only through the provider. Graph's 400/410 on a saved link arrives as `CursorExpiredError`. Column names unchanged (decided).
- **Migration 46** (applied 2026-09-28): `mail_jobs` with `enqueue_mail_job()` / `claim_mail_jobs()` (SKIP LOCKED, leases, retries with backoff, dead after 5), and `mail_subscriptions` (client state hashed).
- **Migration 47** (applied 2026-09-28): `outbound_actions`, one live or sent action per case version, approved → draft_created → send_requested → sent_confirmed / cancelled / failed.
- **Outbound worker** (`agent/src/outbound/`): the only sender of customer replies. `preSendCheck` at send time (five cancel reasons), reply draft via the provider, `send_requested` written before the call, never retried blind, confirmed from the Sent Items delta before the fold. Auto-send path built, inert while `DRAFT_ONLY` is on. New poll stage `send` after `draft`.
- **Dashboard:** with `OUTBOUND_SEND_ENABLED=true`, « Approve & send » / « Save & send » queue an action. A new decision withdraws a queued one. A sent draft cannot be decided on (also refused in `draft-record`). The draft block says how far sending got.
- **Graph webhook** `POST /api/webhooks/graph` (public, clientState-checked): validation handshake, one `sync_mailbox` job per folder, 202. **Subscription manager**: creates/renews per folder only with `MAIL_WEBHOOK_URL`, logs failures at error level. The worker wakes early for due jobs.
- **`npm run mail:status`** (agent): switches, jobs, actions, subscriptions.
- **`OUTBOUND_STOP_BEFORE_SEND`**, added the same day as a testing guard. The worker stops at the threaded reply draft in the support mailbox's Drafts folder and never sends. The buttons read « Approve & draft in Outlook ».
- **The dashboard tolerates an unreadable `outbound_actions` while sending is off.** The dialog and Approve had both failed on the missing table before migration 47 was applied.
- Tests: agent 1,768 pass (+42). Root suite: all new tests pass. The 19 failures are the analytics migration tests (11–37 copies of 06) that were already failing before this change. Web `tsc` and lint clean. **Live:** one `ingest:once --stop-after=customers` through the new provider read both folders from the saved cursors (1 page each) and ingested no duplicates. The missing tables were logged as warnings and did not fail the poll. **Not run:** any send, any webhook delivery.

## Stage 6: one draft per case version, stale drafts, drafting in the poll behind a switch (2026-09-28)

- **Migration 45, applied:** `ticket_drafts` is keyed on `(shop_id, ticket_id, case_version)`, with `trigger_event_id`, `stale_reason` and a `stale` status. The old key (shop, trigger message) is gone (checked in the database) and is kept as an index. The 123 existing drafts are unchanged.
- **The fold stales drafts:** our new reply supersedes every open draft written before it (`superseded_by_outbound`); a raised version stales the older ones (`case_changed`). Approvals of stale text are withdrawn. A stale draft is never decided on or mailed for review.
- **Drafting in the poll:** a `draft` stage after the fold, off unless `DRAFT_IN_POLL=true`, at most `DRAFT_POLL_LIMIT` (10) a poll. The gates are our turn, no pass pending, open, a current case file, a customer message after the cutover, then the existing skips. Candidates start from `case_current`, and every id list is batched.
- **`npm run draft -- --dry-run --gates=poll`:** no model call. It prints the cases waiting on us, the drafts, the median tokens and the cost. Now: 3 waiting on us, none investigated yet, at most $0.02.
- **Ticket page:** a stale draft reads « out of date », says why, and offers no Approve, Edit or Reject.
- The drafting context loaders moved to `drafting/draft-context.mjs`, shared by the CLI and the worker.
- Tests: 1,726 agent tests pass (+10 poll/version, +3 fold), the shared library tests pass 686 of 686 (+3 record), the drafting schema tests pass 211 of 211, and web `tsc` and lint are clean.

## Fix: the Tickets page failed with HTTP 414 (2026-09-27)

« Could not load tickets — Supabase select from ticket_messages failed: HTTP 414 ». The Irrelevant view checks which dropped emails were later promoted to tickets with one `graph_message_id=in.(…)` query. That list was sized for 49 dropped emails; there are now 851, about 64 KB of ids in one URL, which the server refuses. It now asks in batches of 50 (`dropped-mail-service.ts`). Checked against the live data: 18 requests, no error. Web `tsc` and lint clean.

## Stage 5 item C: a rule opens its checks, in order (2026-09-27)

- **Migration 44, applied:** `support_answers.checks`, `[{ owner, need }]`. All 130 rules read `[]`.
- **The investigation** copies the selected rule's steps onto the case file (`exemplar_match.policy.check_sequences`). A rule with none leaves the policy object exactly as before.
- **The fold** opens step 1 when the case file is written and each next step when the one before it is done (by a reading or « Mark done »). « No longer needed » ends the sequence. It adopts a matching check that is already open or already settled, so Deret is not asked twice. `casework/rule-checks.mjs`.
- **Rulebook editor:** « Checks this rule opens », numbered steps (who owes it, what is checked), reorder and remove. Operations partner is offered only when Senders has one. **Ticket page:** « step 1 of 2 (rule) » on an open check and « Then: … » for the queued ones.
- Tests: 1,713 agent tests pass (+11 sequence tests), the schema tests pass 145 of 145, and web `tsc` and lint are clean. `eval:fold` is unchanged at 79 of 132.

## Stage 5c: the ticket status follows who acts next (2026-09-27)

- **`casework/case-status.mjs`:** customer → `awaiting_customer`; support → `open` (an `awaiting_human` ticket stays); colleague or operations partner → `awaiting_human`; nobody → `resolved`. Only the agent's own statuses move. A ticket stays `open` while a pass is pending, and level 4 is never resolved.
- **The fold pass moves statuses** in the worker, in `fold:once` (`--no-status` to skip) and after « Mark done » on the ticket page, which now also returns the refreshed queue row. Each move is recorded in `metadata.case_status`, and the write is conditional on the status it read (`ticket-record.setCaseStatus`).
- **Configurable:** `AGENT_CASE_STATUS_BY_NEXT_ACTOR` (or `off`).
- **`npm run case-status`:** a dry run of the moves; `-- --apply` makes them. Applied: 352 moves, 4 of them on tickets active in the last 28 days. The re-run finds none.
- Tests: 1,702 agent tests pass (+9 rule, +3 fold, +2 record); web `tsc` and lint clean.

## Stage 5d: open checks on the ticket, and the Senders screen (2026-09-27)

- **Migration 43, applied:** `ticket_case_actions`. The fold applies them after the readings.
- **Ticket page:** a **Case** block in the context rail shows who acts next, the open checks with their owner, age in working days and an overdue flag, and the customer's pending questions. « Mark done » and « No longer needed » record an action and re-fold the ticket (`POST /api/tickets/[id]/obligations`).
- **Two parameters:** `colleague_check_overdue_days` (2) and `partner_check_overdue_days` (3). Alert only.
- **Agent Setup → Senders:** add, relabel and remove sender-directory rows, with what each label means for a case, and whether the brand has an operations partner (`/api/senders`, `/api/senders/[id]`).
- Checked: web `tsc` and lint clean; a read of the live directory gives 11 rows and owners support, colleague and partner. **Not yet seen in a browser** (`VALIDATION_LOG.md` item 31).

## Stage 5a–5b: the Case Manager reads every message; obligations and who acts next (2026-09-27)

- **The reading** gains `effect`, `asked` (our messages), and the checks opened and cleared, all from closed lists. Owners are limited to those the brand has in its sender directory.
- **The worker reads our messages and the back office's** received after the mailbox cutover, in date order per ticket. Migration 42 is applied.
- **The fold** applies each reading and derives who acts next from open checks, pending questions and the holding interval (a new parameter, set to 5).
- **Measured** on the 132 labelled cuts: who acts next agrees **91–93** times (stage 4 fold 79, today's pipeline 45); the message's effect agrees 79–80 times.
- **Live:** 5 readings; 995 tickets re-folded after a fold bug found on a real ticket and fixed. `fold:once -- --all` added.
- Tests: 1,687 agent tests pass, and the schema tests pass 110 of 110.

## Current-window queue priority (2026-09-26)

- Replaced the additive, VIP-influenced priority bands with deterministic branch rules while keeping the visible High / Medium / Low labels. High now means an open intervention window; Medium an unresolved service failure or overdue commitment; Low routine assistance.
- The queue bulk-reads the latest stored situation, current synced Shopify fulfilment facts, and the UI's dispatch/delivery parameters. Address changes, cancellations and additions are High before fulfilment or while fulfilment is unknown, then lose that original urgency after fulfilment or completion.
- Dispatch and delivery delay use `max(0, elapsed working days - threshold)` with current 3 / 3 / 6 defaults. Delivery age only affects relevant unresolved delivery/non-receipt situations and never asserts loss; the Deret-before-remedy workflow is unchanged.
- VIP has no score contribution. Age, inbound count, level below 4, `awaiting_human` and excess delay only sort within a band and cannot cross it. Unit tests cover the action window, missing data, completion, service failures, conditional deadlines and determinism. Web lint and typecheck pass.

## Stage 4: who wrote each message, and the current state of each case (2026-09-26)

- **Migration 41, applied:** `ticket_messages.actor` and the `case_current` table. 2,304 messages backfilled with their actor (`actors:backfill`).
- **Ingestion** stamps each message's actor and moves it with a re-filed direction.
- **Drafting** skips a message written by a colleague or an operations partner (`not_customer_trigger`), which closes known gap #2.
- **The fold** (`case-fold.mjs`, pure) and its worker pass (after the investigation) fill `case_current`. All 993 tickets folded; the re-run found 0 stale. `fold:once` runs it alone.
- **Measured:** the fold agrees with 79 of 132 labelled next actors; today's pipeline agrees with 45 and cannot answer 71. `eval:fold` scores it with no model call; `eval:casework` shows both side by side.
- Status from `next_actor`, the case-actions table and re-reads on late events move to stage 5 (`DECISIONS.md`). Tests: 1,677 agent tests pass, and the schema tests pass 86 of 86.

## The requester bug fixed at its cause (2026-09-26)

Ingestion now re-reads a thread's opener and requester from all its messages as each one lands, instead of trusting whichever message created the ticket. A requester that is one of our own addresses moves to the first real correspondent (never a courier). A customer requester never moves. The thread's staff messages are re-filed if either changes. 6 regression tests, including messages in the wrong order; 1,662 agent tests pass. Live poll clean; `requester:repair` finds 0 of 993 left.

## Stage 3 baseline recorded, and 174 tickets given back their customer (2026-09-26)

- **Labels:** the reviewed v3 set (132 labels, 40 threads) is imported and replaces the 25 September batch. Baseline in `DECISIONS.md` (§ *The timeline labels name who owes each check*). Pipeline, where it can say it: next actor 45/61, effect 31/46, next action 32/48. It cannot say 71 of the 132 next actors.
- **Data repair:** 174 tickets had a colleague as requester, because the first full read created threads from a staff reply. `requester:repair` fixed them (25 now match an order they could not before, 0 lost one). `staff-replies:backfill` then re-filed 180 messages as ours and 39 back to colleague. The AI pass's 21 routing corrections all hold in the data now.
- `eval:casework --show` marks an unscored field `–`, no longer `✗`.

## Five new customer questions, and label schema 3 (2026-09-26)

- `MISSING_FIELDS` gains `postal_address`, `preferred_remedy`, `receipt_confirmation`, `skin_type` and `skin_concern`, each with its question and draft-check noun; the dashboard types follow. **Migration 40 is applied**; the live check was verified.
- The labelling page words `photo` more broadly for labellers and exports `labelSchemaVersion: 3`. The importer refuses a newer schema rather than drop its values. The hand-edited `casework-review-v3.html` was checked value by value: everything it can export now imports.
- Tests: 1,656 agent tests pass; migrations 05 and 40 pass 70 of 70; web tsc is clean. **Pre-existing and unrelated:** 19 analytics-migration tests fail (24 on a clean checkout of HEAD).

## Timeline labels: who owes each check, who acts next (2026-09-26)

Stage 3 of `codex_plans/Case_State_Plan.md`.

- **Vocabulary:** `obligations: [{owner, need}]` replaces `waitingInternal`, and `nextActor` is required on every cut. The 52 existing labels were upgraded with `cases:import -- --upgrade`; their 6 old internal checks have no owner yet.
- **`casework/actors.mjs`:** message → actor, through the sender directory and `AGENT_ACTOR_BY_LABEL` (a per-business setting with a default). Shown on the page, not labelled.
- **Page:** a row of checks per owner, a next-actor row, and the actor beside each sender. `--limit` builds a sitting, with labelled threads first and then the groups in turn.
- **Eval:** `nextActor` is scored on both directions against what today's pipeline can say; obligations and case states are counted. **Baseline pending labels:** the run works end to end, and `nextActor` reads 52 unlabelled.
- Tests: 1,655 agent tests pass.

## Sent Items read; two worker options that never arrived (2026-09-26)

Stage 2 of `codex_plans/Case_State_Plan.md`, second half.

- **Sent Items** is read after the Inbox on every poll, with its own cursor. Everything in it is outbound; it never opens a ticket; an outbound copy already stored under another Graph id is skipped. **First read: 98 replies attached, 7 copies and 10 without a ticket skipped**, 0 tickets changed. The second poll read 1 page per folder.
- **Bug fixed:** `runDeltaPoll` never passed `senderLabel` or `detectRelated` to the writer, so in the worker no ticket was labelled at creation, no related link was made, and the staff-reply rule did not run. Repaired: 125 tickets labelled, 58 staff messages returned to inbound (66 replies stay outbound), 9 related links.
- Tests: 1,644 agent tests pass (7 new, including one through `runDeltaPoll` that would have caught the bug).

## Imported history taken out of the categorisation queue (2026-09-26)

`tickets:unqueue-pre-cutover` clears `needs_categorisation` on tickets whose every message predates the cutover, and keeps their labels. Run with `--keep-after` set to 28 days before the cutover: **791 cleared, 0 failed; 40 recent tickets left queued**. Expect the next full poll to auto-close the 791 for inactivity (`DECISIONS.md`).

## A colleague's reply from a personal inbox is filed as ours (2026-09-26)

- Ingestion files an `internal` sender (`qiriness.com`, `lap-groupe.com`) with the ticket's customer in To/Cc as `outbound`, before the reopen and categorisation rules (`isStaffReplyToCustomer` in `ticket-writer.mjs`). Such a reply no longer reopens or re-queues its ticket, and it counts as an answer for drafting.
- `staff-replies:backfill[:dry-run]` applies the rule to stored mail. **Run 2026-09-26 after the full read: 124 messages on 72 tickets re-filed, 0 failed**; a second dry run finds 0.
- Tests: 7 new, 1,637 agent tests pass.

## The mailbox cursor survives an interrupted read, and message ids can become immutable (2026-09-26)

Stage 1 of `codex_plans/Case_State_Plan.md`.

- **Progress is saved page by page** (`sync_cursors.mail_ingest_resume_link`). A saved link Graph rejects (400/410) is logged as `ingest.cursor_expired`, dropped, and the read starts over once. The page cap no longer throws the progress away. Unlimited reads use pages of 50.
- **`mail_ingest_cutover_at`** is written with the first `deltaLink` and never moved; stage 6 uses it to decide which tickets may be drafted automatically.
- **Immutable ids:** `getDeltaPage` sends `Prefer: IdType="ImmutableId"` when `sync_cursors.mail_id_type = immutable`. The one-off `ids:translate` sets that marker after rewriting every stored `graph_message_id` and proving the result against a live delta read. `ingest:reset` keeps the cutover and the marker.
- **Dry run on the live mailbox:** 1,515 of 1,516 message ids and 132 of 180 spam-audit ids translate; 49 are `NotFound` (deleted mail, kept as they are). 151 of 151 joinable messages in the newest 200 match, 0 differ.
- Tests: 1,630 agent tests pass, including 9 new poller tests, 4 Graph client tests and 5 translation tests.
- **Applied the same day:** 1,647 ids rewritten; the first full read committed the cursor, with 0 existing tickets changed. The second poll read 1 page. The read also imported 688 older messages (2025-09-30 → 2026-01-19) as 347 new tickets (`VALIDATION_LOG.md` item 29).

## Klaviyo connected: a key on Settings, a nightly sync, and the Marketing card filled (2026-09-25)

- **Settings → Integrations** (developer and management only): paste the Klaviyo private key; it is checked against Klaviyo, stored encrypted in Supabase Vault, and shown again only as its last four characters. Replace and remove are there too.
- **Migration 39** (applied 2026-09-25): `klaviyo_connections`, `klaviyo_flow_days`, `klaviyo_campaigns`, the three Vault key functions and `insights_klaviyo_messages`. Vault round-trip verified through PostgREST with a dummy key (saved, replaced, read back, cleared, nothing left in `vault.secrets`).
- **Sync** (`scripts/lib/klaviyo-sync.mjs`, `npm run sync:klaviyo`, and last in the nightly): a year of flow days on the first run, then the last 59 days nightly; every campaign sent in the last year. A failure never fails the night.
- **Insights → Marketing → Marketing performance → Klaviyo**: revenue, recipients, click rate and revenue per recipient for the range, and every flow and campaign **with at least one click**, by revenue.
- Tests: client, report folding, sync and migration suites pass; tsc and lint clean. **Not yet run against the real Klaviyo account** — no key had been saved when this was built.

## Report trend: no dotted line for MoM, and a hover label per month (2026-09-24)

At the owner's request the monthly report's trend drops the comparison line in MoM (it was the solid line shifted by one month) and keeps it for YoY and 6M on 6M. Every month now shows its value on hover — and, where there is a comparison, the compared month's value and the change — as SVG + CSS with no script, so it works in the downloaded file offline. Tests pass; not yet looked at in a browser.

## The Overview's money is on one basis: Shopify's (2026-09-24)

The bridge's Total sales and the trend's Revenue disagreed, and so did the bridge's Returns and the refund rate. Measured: our figures count a refund against the order's month and include VAT and shipping; Shopify's count it when it was made, at the goods' value before VAT (30 days: €84.96 of returns = #6711's €73.35 + #7022's €11.61, to the cent). At the owner's request every money figure on the Overview now reads Shopify's ladder: net sales, orders, AOV, refund rate (returns ÷ gross sales), the trend (net sales / orders / AOV per bucket), the drivers, the signals, net sales per session and the platform mix. Verified on 24 h, 7 d, 30 d, 6 m and 1 y: card, chart total, mix total and a plain ShopifyQL query agree to the cent. Units and top products stay ours; our orders are the labelled fallback when Shopify is down. The Sales panel and the monthly report are not moved yet.

## Session cards load on every range; closed months of sessions are stored; money stays live (2026-09-24)

The owner reported session cards blank on 24 h, 7 days, 6 months, 1 year and some months. Measured cause: ShopifyQL's own rate limit (1,000 points a minute, charged per ~30-day slice), which a 6-month (1,118) or 1-year (2,120) panel could never fit, and which left the next range throttled.

- **`storefront_session_months`** (migration 38, applied and backfilled: 36 months, Aug 2023 – Jul 2026). Sessions and the funnel counts per closed month; rewritten by the nightly sync every night, with restated months logged. `npm run sync:storefront-months` runs it alone.
- **Sessions = stored closed months + live** for the last two months and a range's edge days; a missing month is read live. Conversion rebuilt as converted ÷ sessions.
- **Net sales and AOV are always live**, for the exact window, first in the queue.
- **A priority queue for every live ShopifyQL query** (`web/lib/server/insights/shopifyql.ts`): one query per request, waits for the reset Shopify names, never re-asks an answered query, 5-min cache per query.
- **Overview and Marketing stream each Shopify card in on its own** (Suspense), with a loading state; database cards render at once.
- **Fixed, found while verifying:** to-date comparisons dropped their last partial day, and "last 24 hours" read yesterday's whole day — windows that are not whole days are now stated to the second. **AOV is now Shopify's own column**, weighted by orders; the formula it replaced read 64.02 against 64.00 for the year.
- **Verified** against a direct ShopifyQL query on 12 windows (7 d, 30 d, 6 m, 1 y, March and August 2026, each with its comparison): sessions, conversion, net sales, AOV and orders identical on all 12.
- **Not yet seen in a browser**; see VALIDATION_LOG item 16.

## The report's switch now moves every card, and 6M reads on 6M (2026-09-23)

Four things the owner asked for, after reading the first build.

**6M on 6M.** The six-month view compares against **the same six months a year
earlier**, not the half-year immediately before: August 2026 means March–August
2026 against March–August 2025. On the old basis those six months read −26.3%;
on this one, **+48.3%** (€133,966 against €90,128). A half-year against the
half-year before it was mostly reading the seasons.

**The compared period is drawn under the trend, dotted** — one month back for
MoM, twelve for both year-on-year views, both lines on one scale. The series
carries 24 monthly buckets so a 12-month chart has something to lay underneath.

**Growth and declines in the report too**, ten each, ranked in euros rather than
per cent. August MoM: Soin Bonne Mine Homme +€211, Duo Jour & Nuit Temps Sublime
−€3,132.

**Every card follows the switch.** Previously only the chips changed: on 6M the
product table, collection mix, customer counts and platform mix still showed the
*month's* figures under a half-year headline. All of them are now rendered once
per comparison. Cards that genuinely cannot follow it — management signals, the
funnel, the channel table, promotions — say which window they do cover, and a
window outside the synced history says so in words rather than printing a dash.
The drivers card now decomposes the same top line the KPI above it reports; the
two used to disagree by 0.1pt.

**ShopifyQL turned out to have its own rate limit**, separate from the GraphQL
point budget: ten aliased analytics queries returned `THROTTLED` with the
analytics bucket at 0/1000 while the document's own budget read 1,990/2,000 —
so net sales and sessions were blank in every mode while the rest of the report
looked healthy. The five windows are now answered by **two monthly series** that
each window sums, asking for counts rather than rates (a rate cannot be summed;
conversion is rebuilt as completed checkouts ÷ sessions, Shopify's own
definition). Windows that are not whole months — an in-progress month, or a
report filtered to one platform — still go one query per window.

**Checked live against August 2026, all three selections:** MoM €10,242.28 /
152 orders against July €31,331.51 / 451; YoY against August 2025 €17,598.78 /
263; 6M on 6M €133,893.09 / 2,010 against €90,127.96 / 1,325. Net sales
€8,189.73, AOV €53.88, 4,164 human sessions at 2.04% — all matching Shopify.
Sales mix on 6M reads 88% Shopify / 12% Amazon where the month reads 97% / 3%,
which is the error the per-comparison rendering fixed. Build 10 s, 93 KB.
October 2024 checked as the empty case: YoY and 6M both state the absence.

## Product performance, collection mix, and a 6M view in the report (2026-09-23)

**Sales panel.** `Best products` is now **Product performance**: a table
(revenue, Δ €, Δ %, orders, units) with **Growth** and **Declines** beside
Revenue and Orders, keeping the search, the Global / By country switch and the
VIP filter. Growth and declines are global only — a country list is a different
set of products one period earlier — and a product with no sales last period
reads `new` rather than +∞.

**Collection mix**, beside it: the six ranges the owner named — Temps Sublime,
Source d'Eau, Exception, Active Énergie, Eclat Parfait, Rituel Spa — with share
and change, and a row for everything outside them (August: 37.5% of product
revenue). Their memberships had never been synced, because the collections sync
only fetched products for collections switched on for ADVICE; it now fetches
both sets without writing either flag from the other. Migration 36 adds
`insights_collection_sales()`, 37 gives it `p_handles`; both applied 2026-09-23.

**The monthly report** gains **6M vs 6M** (which swaps the figures, not just the
chips), the collection mix card beside the product table, a **horizontal** sales
bridge, and loses the newsletter KPI from the overview row — it keeps its card
in Customers & Products. The headline now takes Shopify's own `total_sales`
where it answered, so the card and the bridge agree exactly.

**Checked against August 2026 on every period selection:** total €10,242.28 and
net €8,189.73 (both matching Shopify), 152 orders, AOV €53.88, 4,164 human
sessions at 2.04%; MoM July €31,331.51, YoY August 2025 €17,598.78, 6M
€133,966 against €181,983; twelve trend months; ten products with their previous
revenue; six ranges plus the outside row.

## Where sessions land, and the product pages they arrive on (2026-09-23)

Marketing & funnel gains two cards, both from the sessions dataset:

- **Where sessions land** — by `landing_page_type`, with each type's add-to-cart
  and conversion rate. August: Product 2,006 sessions converting at 1.2%,
  Homepage 746 at 3.6%, Collection 605 at 2.8%, Blog Article 265 at 0%.
- **Product pages** — the busiest product pages with sessions, visitors and
  cart rate, **named from our own catalogue** by matching the handle in the
  path (all 116 products have one; 12 of 12 matched, no fallbacks). No Admin
  API round trip needed for the titles.

**Entries, not views.** Shopify keeps no product-view metric, so these count
sessions whose FIRST page was that product. The funnel now draws the figure
(August: 2,006, 48.2% of sessions) as a row **outside the chain** — no "from
prior step", and the cart step still measures against sessions — because cart
sessions are not a subset of product entries. `FROM products SHOW view_sessions`
was re-checked and is refused at the dataset level. Both tables filter to human
sessions.

Also: the newsletter rows (churn, movement, capture) moved from Customers to
Marketing & funnel, and the Overview's eight KPI tiles now reflow 8 -> 4 -> 2 as
blocks instead of dropping one at a time.

## The funnel exists after all, and AOV was wrong (2026-09-23)

Two corrections from the owner checking the dashboard against the Shopify admin.

**The funnel is measurable, and this repo wrongly said it was not.** The first
probe mixed one invalid column name (`sessions_with_cart_addition`, singular)
with valid ones; ShopifyQL names only the invalid columns in `parseErrors`, and
the whole-query failure was read as "no cart or checkout dataset exists". That
claim reached DECISIONS, CHANGELOG, README, three cards and the report. August
2026 actually reads **4,164 sessions → 339 added to cart → 252 reached checkout
→ 85 completed checkout**, and the last over the first is exactly Shopify's
conversion rate. Marketing and the report now draw all four steps with each
step's share of the one above; only `product_views` is genuinely missing.

**AOV was Total sales ÷ orders; Shopify's is (gross − discounts) ÷ orders.**
August read €67.38 against the admin's €53.88. Our revenue figure turns out to
be Shopify's **Total sales** exactly (€10,242.28), VAT and shipping included —
so the headline is now labelled Total sales and carries Net sales beside it, and
AOV comes from Shopify's own ladder. The revenue bridge, previously invented
from `total_discounts`, is now that ladder: gross → discounts → returns → net →
VAT and shipping → total. Product, country and promotion revenue keep their line
totals (VAT-inclusive) and now say so.

A marketplace platform keeps its money ladder — Amazon reads net €259.95, AOV
€28.88 — while its sessions and funnel stay blocked, because those orders never
touched the storefront.

## Sessions are filtered to humans, which is what the admin reports (2026-09-23)

Checking the dashboard against Analytics → Reports for 25 Aug – 23 Sep found the
panels reading **6,839 sessions at 1.89%** where the admin read **5,076 human
sessions at 2.46%**. `sessions` counts automated traffic; the admin does not.
The split is the `human_or_bot_session` dimension — 1,707 bot sessions
converting at 0.23% — and every sessions query (totals, series, channels, the
report's three windows) now filters on it. The same window now reads **5,148 at
2.43%**.

It changes sessions, conversion, revenue per session, the sessions trend and the
per-channel table. `sales` is untouched: an order is not made by a bot.
`npm run probe:analytics` keeps a bot-split query so a re-run states the
filter's effect. See `DECISIONS.md` § Insights and `VALIDATION_LOG.md` item 15 —
the check that caught it was a person reading the admin, not a test.

## Sessions, conversion and traffic by channel are live on the panels (2026-09-23)

The blocked cards are measured. Read from ShopifyQL at render time rather than
synced — a rate cannot be summed out of daily rows, so the panel asks Shopify
for the exact range the reader picked (`DECISIONS.md` § Insights, "Storefront
analytics are read live").

- **Overview**: Sessions (with pageviews), Conversion (with bounce rate) and
  Revenue per session are now figures; the trend's Sessions tab draws a real
  series; "what moved revenue" carries storefront sessions and conversion beside
  orders and AOV.
- **Marketing & funnel**: the funnel's first step is measured and its CVR pill
  is Shopify's conversion rate; **Acquisition channels** is a real table —
  sessions, revenue, orders, CVR and revenue per session per channel, both sides
  grouped on `referring_channel`. The three steps between a session and a
  purchase stay blocked: ShopifyQL has no cart or checkout dataset.
- **The monthly report** carries all of it, for the month, MoM and YoY.
- One HTTP request per panel (five queries aliased), a five-minute cache, an
  8-second timeout, and every failure renders as a blocked card with its reason.
- Revenue per session divides **storefront** revenue: marketplace buyers never
  had a session.

Measured on the live store: August 2026 had 5,756 sessions at 1.48% conversion
(€1.72 per session), against 7,015 at 3.35% in July. Overview renders in
~1.6–1.8 s including the Shopify call. **Still not opened in a browser** —
`VALIDATION_LOG.md` items 14 and 15.

## Shopify Analytics: measured what the API will give us (2026-09-23)

`npm run probe:analytics` (`scripts/probe-shopify-analytics.mjs` + the pure
`scripts/lib/analytics-probe.mjs`) asks this store which of the blocked figures
ShopifyQL will answer, and prints what it refuses. Read-only, no model call.

- **Answered:** sessions (1,624 over 7 days), `conversion_rate` (1.60%),
  `pageviews`, `bounce_rate`, sessions by `referrer_source` / `referrer_name` /
  UTM, monthly sessions back to Sep 2024, and `total_sales` + `orders` per
  `referring_channel`.
- **Refused:** `cart_additions`, `reached_checkouts`, `view_sessions`, and the
  `products` / `orders` / `marketing` / `carts` / `checkouts` datasets. The six
  that exist are sales, sessions, customers, inventory, payments, discounts.
- **`read_reports` was already granted** on the live install (27 scopes against
  the 26 in `shopify.app.toml`); the file now declares it, so a reinstall cannot
  drop it.
- The probe introspects the response type rather than trusting the documented
  shape — on 2026-07 `parseErrors` is a list of strings and the rows are `rows`,
  and the documented selection fails on every query.

Nothing is ingested yet: see `VALIDATION_LOG.md` item 15 and `DECISIONS.md`
§ Insights, "Shopify Analytics answers, and what it will not answer".

## Insights: Overview, Marketing & funnel, stock, a month picker and the monthly sales report (2026-09-22)

Built from the owner's example report (mock data), with every figure re-sourced
from the live database or drawn blocked with its reason. Profitability left out,
as asked.

- **Month picker** beside the presets: `?month=YYYY-MM`, drawn by day, compared
  with the previous calendar month (the same elapsed days while the month is in
  progress). A preset, a month and a custom from/to each clear the other two;
  the tabs carry `month` across.
- **Overview** (new first tab, the landing panel): net revenue, orders, units,
  **AOV** (new: net revenue over paid orders), refund rate, and sessions /
  conversion / revenue per session blocked; the trend with a Revenue / Orders /
  AOV / Sessions switch; what moved revenue (orders × AOV); the gross-to-net
  bridge; four rule-based signals; sales mix; stock; the report download.
- **Marketing & funnel** (new tab): discounts & gifts, orders with a promotion,
  full-price revenue, newsletter net; the funnel (purchase measured, the four
  steps above it blocked); acquisition channels and Klaviyo / Paid / Social
  blocked; **promotions & discounting** from `orders.discount_applications`.
- **Inventory exceptions** on Fulfilment (and in Overview and the report):
  active products out of stock or under 30 days of cover.
- **Monthly sales report**: `GET /api/insights/report?month=` downloads one
  self-contained HTML file in the example's layout — Overview, Customers &
  Products (with the new **newsletter subscribers** card: gained, lost, net, vs
  last month and last year), Marketing & Funnel, Operations — with a MoM / YoY
  switch. Renders fully without script, for mail clients.
- Migration **35** adds `insights_sales_overview()`, `insights_promotions()`,
  `insights_inventory_exceptions()`; applied to the live database 2026-09-22.
- Contact role: Overview, Marketing & funnel and the report are closed to it,
  like Sales.

**Proven how far.** Unit tests (range, signals, renderer, migration, auth); `tsc`
and `next lint` clean; every service run against the live database through Node
for August 2026, September (in progress), last 30 days, all time and Amazon.
August 2026 reconciles: discounted €6,346.79 + full price €3,895.49 = the
€10,242.28 net revenue Sales prints. **Not yet seen in a browser** — see
`VALIDATION_LOG.md` item 14.

## Delivery dates are expectations; reconstructions can be corrected in the page (2026-09-22)

**The delivery-date rule, decided by the business:** never promise a deadline,
and a date is given only as what *should* happen. Measured over all 123 stored
drafts, the one future estimate already read « vous devriez le recevoir » — the
model was right and `no_promised_deadline` was wrong, because it could not tell a
carrier window from a promise about our own conduct.

- `no_promised_deadline` now removes a **hedged delivery** sentence before
  matching, and still catches every response deadline it caught before.
- New `no_certain_delivery`, on every verdict: fails « arrivera », « sera
  livrée », « vous le recevrez ». Never fired on a real draft.
- A structural rule in the brand voice states it for the model.
- Both checks now fail **0 of 123** stored drafts.

**`cases:review` now takes corrections.** Each card has two pre-filled answers —
the situation (from the 40 approved keys, or none) and whether anything is still
open — plus an optional note and a « vérifié » box. Answers autosave in the
browser; « Exporter les corrections » downloads `case-labels.json` holding ticket
ids, the answers and the model's original beside them, and **no message text**, so
it can be checked in as the labelled set a regression suite needs. The page makes
no network call.

## The Case Manager layer (2026-09-22)

A follow-up is now processed as *what does this message change about the case*
rather than *how would I answer this email if I saw it for the first time*.

- **`ticket_case_state`** (migration `34_case_state.sql`, and in the `04_support`
  baseline for fresh installs) — one reading per inbound message landing on a
  ticket already read once. Keyed `unique(shop_id, trigger_message_id)`, the key
  `ticket_investigations` and `ticket_drafts` both use.
- **`scripts/lib/case-state-record.mjs`** — its only writer, beside the other two
  single-writer modules so `web/` can read it through `allowJs`.
- **`agent/src/casework/`** — `case-manager` (the call), `case-manager-rules`
  (pure: whether the categoriser re-runs, which situation the case is in, which
  evidence may be reused), `case-runner` (the pass).
- **In the poll after `customers`, before `categorise`** — the one decision it
  feeds is whether the labels need re-reading, which has to be known before the
  categoriser claims its batch.
- **Drafting reads the packet**: what the customer already supplied (so it is not
  asked for twice), what is still outstanding, and which promises are still open.
- **The situation is carried forward** until the reading says the thread has a
  second request in it — closing a question `DECISIONS.md` had left open since
  2026-09-03.

**Verified on four real threads.** `d6d0d1c3` and `1e4890dd` read as
`continuation` (courtesy closures, labels kept); `5836ab80` as `new_information`
(the link we sent leads to an empty basket); `8236165a` as `new_information` from
the **prestataire logistique**, with the commitment « Informer le client que la
commande a bien été retournée, puis réexpédiée » captured as `pending`. Re-drafted
against that packet, the reply now says « Nous examinons actuellement la
réexpédition de votre colis. Je reviendrai vers vous » instead of restarting.

**One bug found by running it.** `evidence_reuse` read `missing` on every need,
because the first version joined ledger entries on a `need` field that does not
exist — a stored entry is `{id, tool, argsHash, outcome}`. The mapping belongs to
the evidence vocabulary (`needsSatisfiedBy`), and now comes from there. On
`1e4890dd`: identity, refund, payment and buyer facts `valid`; the three delivery
states `stale`.

**Deliberately not done: suppression.** Reuse is reported and nothing skips a
tool call. Acting on it needs its own replay, and `stale` covers a narrow set
because with no carrier feed 1,992 of 2,006 orders sit in `dispatched_no_scan`
permanently.

**`AGENT_CASEWORK_MODEL=`** (empty) turns the pass off — the switch is the
absence of the reader, so there is no half-wired state. 1,569 agent and 3,121
root tests green.

## Every message now says who sent it (2026-09-21)

Three prompts had been told separately, in prose, that an inbound message might
not be from the customer. That is a correction the data should have been making.

**Measured: 38 inbound messages from `lap-groupe.com` across 22 tickets, 14 from
Deret across 10, 10 from Nocibé** — most on threads a customer opened, where
`tickets.sender_label` (stamped from the address that OPENED the thread) says
nothing about them. Rendered as « client », they were read as the customer
speaking, and three times they were:

- `c5ec7404` — a draft asked the customer for a screenshot; the trigger message
  is a colleague's.
- `fcf4ca11` — the closure check reported « le client confirme que la commande a
  été traitée » about `tlamzouki@lap-groupe.com` writing to another colleague.
- `e8903620` — **which I had labelled a genuine customer closure.** It is
  `dnouali@lap-groupe.com`. The customer wrote once, at the start, and never
  closed anything.

`senderRole` now resolves a role **per message** from the existing
`sender_directory`, and every renderer uses it — the investigation transcript,
the drafting history, the closure prompt, the reconstruction. The address is
resolved and dropped; what reaches a prompt is « client », « collègue (LAP
Groupe) », « prestataire logistique », « transporteur », « revendeur ». An
unclassified domain reads as a customer, which is the safe direction.

**The closure check refuses a non-customer in code**, not in the prompt. Code
gate 11 → **13 of 16** settled without a model call; `eval:closure` 15/16 with
one unstable case → **16/16 stable over 5 repeats, 0 false closures**.

**It does not fix the underlying problem.** Internal and 3PL mail still lands on
customer tickets — `45c0a2b7` is internal coordination about three different
customers. Naming the sender stops the agent mistaking it for the customer;
keeping it off the ticket is `requester-repair`'s job and is untouched.

## A closed case gets a closing reply, and a sent reply is not written twice (2026-09-21)

Two failures found by reading the drafts, and they are not the same kind of
problem. One was a missing deterministic gate; one needed judgement.

**`already_answered` — 59 of 138 case files sit on a thread where somebody had
already replied after the trigger message, and every one produced a draft.** The
drafting queue goes **138 → 63**. `answeredSince` reads envelopes only — no
model call, no body — and the skip is counted as `skippedBy.already_answered`.
Strictly newer than the trigger, so a customer who writes, is answered, and
writes again is still owed a reply. A consequence for the backlog as it stands:
**59 of the 123 stored drafts are replies to settled mail.**

**`closing` — 5 of the 16 threads where a customer wrote after our reply are
closures.** « La commande a effectivement été livrée. Mes inquiétudes n'étaient
pas fondées. » used to be answered with the dispatch date, the parcel number and
an invitation to write again; it now gets three lines. The decision is made in
two halves: `closureAllowed` asks **in code** whether anything is outstanding —
a `missing` field, a handoff, any verdict but `answerable` — and only then is
the message read, by one constrained boolean on the cheap tier. `d6d0d1c3` is
why that order matters: « J'ai bien réceptionné le colis. Merci encore » closes
the delivery question while the free mask is still missing, and the gate stops
the question being asked at all.

- **`agent/src/casework/closure.mjs`** — the read, the schema, and a failure
  path that is never a closure.
- **`INTENT_RULES.closing`** in the brand voice — the one intent the verdict does
  not choose, and the one place the "pass on established facts" obligation
  **inverts**: once the customer has said they need nothing, a fact is padding.
- **`apologises_for_delay` stands down on a closing draft**, reported as
  `passed: null` with the reason. On `1e4890dd` the thread proves a chase and the
  message being answered thanks us for replying.
- **`AGENT_CLOSURE_MODEL=`** turns it off — the switch is the absence of the
  reader, so there is no half-wired state.

**`npm run eval:closure` scores it over the whole population of 16**, and it
earned its keep on the first run: the model read `fcf4ca11` — a colleague
writing to another colleague that an order had shipped — as *« Le client confirme
que la commande a été traitée »*. Same lesson as the drafting history block, now
in a third place: **inbound is not the customer.** The prompt now says so, and
16/16 agree with the labels.

**Two honest caveats.** The labels are the author's own, which is the weakest
kind of labelled set — read the score as a regression signal, not an accuracy
claim. And the eval takes `--repeat N` because one clean run is not a result:
measured at `--repeat 8`, 0 of 5 open cases were unstable, after one flip on
`fcf4ca11` that 45 subsequent calls did not reproduce.

## Historical cases are reconstructed, read-only (2026-09-21)

The corpus predates the whole architecture: **36 threads carry two or more
customer messages**, and every one was read by the pipeline exactly once, at the
end, as though the conversation had arrived all at once. `cases:reconstruct`
reads a finished thread in one call and says where the case stands — situation,
what we asked and whether it was answered, what we promised, what is still open.

- **`agent/src/casework/reconstruct.mjs`** — the call, the closed vocabulary and
  the pure normaliser. A situation must be one of the shop's own approved
  `exemplar_key`s; an invented key is dropped **and reported**.
- **`backendPosition`** derives the refund position from `tickets.resolved_context`
  in **code**, and the order bundle is deliberately kept OUT of the prompt. The
  model is asked what the conversation *claims* — `not_mentioned` / `promised` /
  `stated_done` — never what happened. `replacement` is `not_representable` and
  will stay so: nothing in the bundle records a free re-send.
- **Read-only structurally, not by policy** — the runner is built with a reader
  and no record module, so there is no write path to guard. The one row it leaves
  is the `llm_usage` line, because the call was billed either way.
- **`cases:review`** renders the JSON plus each thread as a page to disagree
  with, at a gitignored `*-review.html` name.

**First full run: 36 threads, 0 failures, 0 invented keys, 34 matched a
situation, 15 with an open point, 77,621 tokens.** It found two real
conversation-vs-backend contradictions, including `bdc3f08c`, where the customer
was told a refund had been made and **no order is resolved on the ticket at
all**.

**Two findings that change how the output may be used.** The situation choice is
**not stable**: re-run with only a language instruction added, at least 3 of 36
threads changed situation. And the summaries follow the thread's language unless
told otherwise — 1 of 36 still came back in English after the instruction. So
this is a draft reading, never a label, and the hand-correction step is
load-bearing rather than tidy. See `DECISIONS.md` § *The reconstruction's
situation choice is not stable*.

## The agent can read its own half of the conversation (2026-09-21)

Until today **no pass in this pipeline had read a word Qiriness sent.** The
investigation used `record.inboundMessages`, which filters
`direction = 'inbound'`; drafting read the thread as *envelopes only*
(`'ticket_id,direction,received_at,sent_at'`) to answer one question, whether the
customer had been left waiting. **95 outbound bodies were stored and nothing
loaded one.** So « oui, j'ai vérifié les deux » reached the model with no record
of what the customer had been asked to verify, and a draft could re-ask a
question our previous reply had already asked without anything noticing.

**Measured before building.** 172 tickets; **36 (21%) carry two or more inbound
messages**, and **25 carry both a customer reply and one of ours** — the set this
is for and the set to judge it on. Also measured: every ticket holds exactly
**one** `ticket_investigations` row, so the re-run path has never produced a
second reading in production; the failures are visible in the 34 drafts written
over multi-message threads, not in re-runs.

- **`COLUMNS.threadForInvestigation` / `COLUMNS.threadForDrafting`** — the two
  existing projections widened by `direction` and, for drafting, bodies. Neither
  carries `from_email` or `from_name`: the reply is composed from the case file,
  and an address in the prompt is an address the model can quote back.
- **`record.conversation`** beside `inboundMessages`, not replacing it. The
  categoriser and the situation matcher still read the customer's half alone —
  both were calibrated that way, the 0.65 exemplar band over first inbound
  messages.
- **The investigation renders a labelled transcript** (`[client — 2026-08-01]`)
  instead of concatenating the first and latest bodies unmarked. **A
  single-message ticket renders bare, byte for byte as before**, pinned by a
  test: 133 of 172 tickets are one message and their prompts must not move to
  fix the 39 that are not. The budget went 4,000 → 12,000 characters, is spent
  newest first, and is charged for separators and markers rather than bodies
  alone.
- **Drafting shows our own replies above the new message**, in two
  separately-budgeted blocks with quoted chains stripped, with the instruction
  not to re-ask, re-explain or contradict them. The sibling ticket merged into
  `thread` for the chase check is deliberately kept out of the transcript.

**One thing was built, measured and removed.** A check reading our sent replies
back through `ASK_TERMS` to flag a repeated question claimed **2.4 fields per
thread**, and **0.3** once narrowed to request sentences, with about half of the
survivors still wrong. It is not shipped, not even as an advisory counter — see
`DECISIONS.md` § *A re-ask guardrail was built, measured, and removed*.

**Two fixes came out of running it, both measured rather than anticipated.** The
approved signature and closing line are **stripped from every history message**:
`718086fd` is a Spanish thread carrying French replies, and the model reproduced
the French signature in a Spanish draft. Framing alone did not stop it. And the
inbound block is labelled « reçus sur ce fil », not « du client » — on
`c5ec7404`, **four of five inbound messages are internal staff and Deret
coordination**.

**Measured, on the 19 threads that carry both a customer reply and one of ours.**
All 19 drafts changed. `checks_passed` 14 → 12, which is **noise**: `718086fd`
passed on one run and failed on the next with identical code. Register drift is
**1 of 19** (a French closer in a Spanish reply) and **1 of 19** (a lost title
salutation); average length 500 → 529 characters. Continuity improved where it
was read — `8236165a` now continues in the first person our previous reply
established instead of opening as though nothing had been said.

**Proven:** 1,501 agent tests and 3,016 root tests green; the reads verified
against the live database. **Not proven:** the labelled transcript reaching the
*investigation* — `raiseFor` hard-codes `status: 'open'` and 0 of the 25 are
open, so no case file has been rebuilt from it. Both open items are
`VALIDATION_LOG.md` item 28.

## D-37: the carrier says it lost the parcel (2026-09-21)

Two tickets in the corpus carry a carrier's written admission that a parcel is
gone — `bb82f4f1` (2026-07-31, commande #6500) and `de880691` (2026-08-03, the
same parcel, the same order). **Neither matched a situation**: 0.581 and 0.594
against D-36, under the 0.65 floor. With no situation, the shared rule
`expediee_sans_scan` took both — *« La commande est partie… le suivi ne montrera
rien tant qu'il n'a pas été scanné »* — and on `bb82f4f1` the verdict was
**`answerable`**. The customer holding Colissimo's loss notice was one release
away from being told his parcel was on its way.

- **`D-37` in `Email-Example-Queries.md`**, `delivery` · `problem`, 2 msgs,
  `order_identity` + `delivery_state` + `refund_state`. Four real phrasings —
  including the carrier's own boilerplate (« Nous en reconnaissons donc la
  perte… nous vous invitons à en informer votre expéditeur »), which the customer
  recopies and which is the most constant signal the situation has — and one
  authored GLS variant, because both real losses are Colissimo and no customer
  in the corpus has written a GLS loss.
- **Three rules in `orders`, all `draft`.** `d37_commande_non_identifiee`
  (`order_identity: none` → `needs_customer_input`, asks for the order number and
  the purchase e-mail, and says the carrier's parcel number will do — the
  tracking parser already resolves one, which is how `de880691` found #6500 from
  a parcel number alone). `d37_perte_colis_sans_scan`
  (`+ delivery_state: dispatched_no_scan` → `needs_human`): nothing in our record
  contradicts the loss, say so, and never say the parcel is moving.
  `d37_perte_colis_avec_scan` (`+ in_transit | stale_in_transit | delivered` →
  `needs_human`): our record and the carrier's letter disagree, so state what the
  dossier holds and arbitrate nothing.
- **Measured before approval.** The six phrasings were embedded and scored
  against all 43 `delivery` tickets in the corpus, against the same stored
  message vectors retrieval uses. **Exactly two clear 0.65 and they are the right
  two** — `bb82f4f1` at 0.777 (0.581 before) and `de880691` at 0.694 (0.594) —
  with the next ticket at 0.630. The two « I assume it is lost » tickets score
  0.642 and 0.563 and are `return_exchange` anyway, which retrieval never
  compares against a `delivery` situation.
- **Enumerated rather than read.** All 18 evidence positions (six delivery states
  × three delay states) were run through `selectAnswer` with D-37 matched. The
  three rules take the positions they were written for; D-01, D-03, D-05, D-36
  and the situation-less lane are unchanged.
- **The enumeration also found a hole, left open deliberately.**
  `delivery_state: not_dispatched` under D-37 falls to the shared `non_expediee`
  rule, which routes nowhere and answers « la commande n'est pas encore
  expédiée » — to someone holding a loss notice. A fourth rule is proposed and
  not written; `delivery_state: unknown` selects nothing and goes to a person,
  which is the safe direction.

**Live the same day.** Translated into `en es it de` (24 calls, `gpt-4o`, the
only rows in the corpus that were stale), approved — exemplar and all three rules
— and embedded: 30 phrasings vectorised. Re-running `match_support_exemplars`
over the stored vectors of all **169 tickets that carry one**, exactly two match
D-37: the two it was written for, at 0.777 and 0.694, with margins of 0.197 and
0.099 over the runner-up. **No other ticket changed situation.** `DRAFT_ONLY` is
unset, so nothing sends itself; a person still releases every draft.

**What went live unread**, recorded because it is the gate that was skipped: the
three French skeletons and the 24 machine translations were approved without the
operator reading them. `VALIDATION_LOG.md` item 27 carries both as open checks.

## A customer's inline photo was invisible to everything (2026-09-20)

Exchange reports `hasAttachments: false` when a message's only attachment is
inline, which is how Gmail sends a pasted photo. Three readers each treated that
flag as "nothing to fetch", so those rows kept `attachments = null` forever and
the photo check read the null as "no photo attached".

**Found on ticket `d48f1c08`**, parked at `awaiting_human` since July over a
3.6 MB PNG that was in the mailbox the whole time. **199 of 234 inbound messages
were in the same state**; of the 7 whose text claimed an attachment, 6 carried
inline images.

- **`delta-poller`** asks Graph about every kept message, not only flagged ones.
- **`attachment-backfill`** selects on `attachments is null` alone.
- **`summarisePhotoEvidence`** tracks `attachmentsChecked` beside
  `attachmentsKnown`, and reports the new outcome **`not_checked`** — *we never
  asked* — where it used to report `none`. It is deliberately **not** in
  `ASK_ANSWERED_BY`: unlike `attachment_type_unknown` it is no evidence that
  anything arrived, so it must not silence the photo request.
- **`PHOTO_TERMS`** covers Spanish, Italian and Portuguese. « les adjunto foto »
  matched nothing before, which removed the last backstop under this message.

**The repair has run: 292 of 292 rows filled, 0 failed, 0 gone; 25 carry a
photo.** Every message in the corpus now has real attachment metadata, and
`d48f1c08`'s July photo is on the record.

**Covered by 28 new assertions**, including the first tests `attachment-backfill`
and the poller's attachment fetch have ever had — the absence of any is why this
survived. One pins that `has_attachments` appears nowhere in the backfill's query.

**`order` gained `checkPhotoEvidence`,** which is what made the repair reach the
ticket that exposed it. `order/problem` is where a wrong or missing item lands and
it was the only breakage variant without the tool, while still raising
`photo_evidence` at runtime — so the need resolved `unavailable` before any data
was consulted, and the backfill changed nothing for `d48f1c08`. Re-investigated
after both changes:

| | before | after |
|---|---|---|
| tools called | 2 | 3 (`checkPhotoEvidence → attached`) |
| `photo_evidence` | `unavailable` | **satisfied** |
| established facts | 3 | 5 — « Le client a joint une photo à son message » |
| unverified | « la photo n'est pas vérifiable par les outils disponibles » | *gone* |

The verdict stays `needs_human`, which is right: somebody has to look at the photo
and decide. What changed is that the dossier no longer tells them the photo does
not exist. Rationale in `DECISIONS.md` → *`hasAttachments` is not evidence of
absence*.

**Still open:** `product_identity` reports « aucune recherche faite alors qu'un
outil était disponible » on this ticket — a separate, pre-existing gap in what the
model chooses to call, not in what it is offered.

## Dropped mail can be cleared out of the way (2026-09-20)

The Irrelevant tab's list header gained **Select**: it turns every row into a checkbox, **Clear N** hides the ticked ones, **Cancel** leaves without touching anything. Cleared mail drops out of the list *and* the tab count, and **Restore N** in the same header brings it all back.

**Nothing is written.** No route, no service, no migration — the ids sit in `localStorage` under `tickets.clearedMail` and are subtracted in `TicketsView`. `spam_audit` stays exactly what it was, the gate's own record; clearing is one reviewer's reading position, so it is kept where that fact belongs and the list says so in the notice it shows. Per browser, which is a real limit and is written down rather than smoothed over. Rationale in `DECISIONS.md` → *Clearing dropped mail is a browser fact, not a row*.

Also in this change: `CheckIcon` (the bare tick) joins the icon set, and the confirmed order block in the `/tickets` context rail now shows **Items**, which was last-order-only until now.

## A dispatched parcel can now be late (2026-09-20)

`expediee_sans_scan` answered every dispatched parcel with no carrier scan — 99% of shipped orders — so two days out and three weeks out got the same reply. A new state and one new rule split them.

**`delivery_delay_state`**, a need beside `dispatch_state` rather than a fourth `delivery_state` value. `dispatchedAt` now travels on the delivery block so the wait can be re-measured, the shipping `country_code` picks between `france_delivery_days` (3) and the new `abroad_delivery_days` (6), and the count is in working days through the counter `dispatchState` already uses.

**`dispatched_no_scan_delivery_late`** — shared, no situation, `{delivery_state: dispatched_no_scan, delivery_delay_state: overdue}`, route `needs_human`, tone understanding. Two conditions beat `expediee_sans_scan`'s one, so it takes the late slice and the old rule keeps the rest. **Authored `draft`.**

**Simulated across five order states × four situations**, `auditAnswerSet` reporting zero problems:

| | O-09 | D-01 | no situation |
| --- | --- | --- | --- |
| dispatched, past the window | `dispatched_no_scan_delivery_late` | same | same |
| dispatched, inside it | `expediee_sans_scan` | same | same |
| no window set / no country | `expediee_sans_scan` | same | same |
| not dispatched, dispatch overdue | `expedition_en_retard` | `d01_expedition_en_retard` | `non_expediee` |

**D-05 keeps its own rule** and does not get the split: `D05_expediee_sans_scan` names the situation, which outranks a shared rule before depth is counted. Correct — D-05 is « le suivi n'a pas bougé », so the customer has already said it is late and that rule already apologises and already routes to a person.

**The clock moved from `now` to the ticket's latest inbound message**, for every order state and not only the new one. This is what makes the state carry information: the corpus orders are 16–100 days old (median 55), so measured against `now` **all 62** dispatched-no-scan tickets read overdue. Measured against the message:

```
dispatched_no_scan tickets: 62
    23  overdue        -> dispatched_no_scan_delivery_late
    39  within_window  -> expediee_sans_scan
     0  unknown
```

`eval:order-states` now reports that split plus the `dispatch_state` and `delivery_delay_state` axes, and names which clock it used.

**Everything degrades to today's behaviour rather than to a guess** — no parameter, no country code, no dispatch timestamp, or a parcel not yet gone or already arrived all read `unknown` and stay with `expediee_sans_scan`. That included all 66 stored bundles until `context:build --refresh` was run (66 considered, 66 resolved, 0 missing).

**A latent bug closed on the way past.** `escalationTriggers` has read `delivery.dispatchedAt` since it was written and nothing ever set it, so its stale-transit check was measuring from `undefined`.

**`POWERED_BY` now maps a state to a LIST of parameters**, because `delivery_delay_state` reads two and either one unset kills it only for the destinations it covers. `dispatch_state: ['dispatch_days']` was added at the same time — it had been missing since the map was written, so a `dispatch_state` rule authored with `dispatch_days` unset was silently dead, which is exactly what that map exists to prevent.

**Migration 33** widens `support_exemplars.requirement_needs` so a situation can declare the need. 29's equality-with-baseline test became a subset test: it was the head of that constraint when written, 33 is the head now, and an applied migration is not edited to keep up.

2 981 root tests and 1 475 agent tests pass; `tsc --noEmit` clean.

## The collection mode is a switch, not a word (2026-09-20)

The rulebook's collection control was a pill button whose only state was its own
label — « model collects » / « rules collect » — so the setting looked like an
action and read like a counter beside the three it sits next to. It is now a
toggle switch: teal track when the rules collect, grey when the model does.

- `RuleBook.tsx`: a `label` + hidden checkbox, the shape `CollectionList` already
  uses for `Live` / `Off`. The input carries a name that does not change
  (« Let the rules for D-02 direct collection ») and the word beside the track
  reports the state, so the control does not rename itself under a screen reader
  each time it is flipped.
- `RuleBook.module.css`: `.canvasStats span` became `.canvasStats > span`. It was
  styling every descendant span as a counter pill, which boxed the switch's own
  track.

Behaviour unchanged: same `setCollectionMode` call, same per-situation setting.
`tsc` and `next lint` clean. Not yet looked at in the browser.

## The product list stops being paraphrased twice (2026-09-20)

`ticket_investigations.recommendations` (migration 32, applied) carries `recommendProducts`' own answer — one entry per type of care, with the product lines as the tool rendered them — and the drafting prompt prints it before the case file's summary. Same treatment `knowledge` chunks already get. Why: DECISIONS § « The product list reaches drafting as the tool wrote it ».

- `investigate.mjs`: `run.recommendations()` beside `run.knowledge()`, read off the tool ledger.
- `tool-registry.mjs`: `productLine` renders a product once, for the tool result and the stored block both.
- `case-file.mjs`: the block is carried, printed first, and declared the exact one; `establishedLines` stops the facts section reading « aucun fait » over a full block; a block counts as evidence, so no verdict is downgraded for an empty facts list.
- `compose-draft.mjs`, `investigation-runner.mjs`: read and stored by name. Rows written before the column default to `[]` and render no block.

**Then the same wording was added INTO `## Établi`** (`recommendationFindings`), one entry per type of care, beside the model's summary rather than instead of it — because the reply imitates that section whatever else the prompt says.

**Three experiments on the way, measured** (the first two kept as comments): dropping the model's re-listing made the reply invent two products the shop does not sell; pointing the facts line at the block made it name none; printing the block above the section left the reply mirroring the summary's bare names. Additive beat substitution on risk: the worst case is a repetitive email rather than a lost fact.

Re-run on the ticket: the six real products under the customer's own three headings, **each with the shop's own description**, and the sensitive-skin fit on exactly the two products that carry it. No invented product or benefit, no internal notation, checks pass. `npm test`: 2,958 pass (10 new, 2 rewritten).

## A product is only ever presented for what it answers (2026-09-20)

Owner's rule, after the reply said two cleansers « ne sont pas spécifiquement adaptés aux peaux sensibles » to a customer with reactive skin. The agent now states the positive and stays silent on the rest — for any product and any property. Why: DECISIONS § « A product is presented for what it answers ».

- **`tool-registry.mjs` / `adviceText`**: the « Aucun de ces produits ne figure dans … » line is gone. Tags on a product line are the only statement of fit, and the instruction now says an untagged line is not to be commented on. `data.missing` and the `relaxed` outcome are unchanged, so the rules still branch as before.
- **`case-file.mjs`**: new caveat `product_fit_unstated`, which forbids the sentence and names nothing. Raised by both `recommendProducts` answers, `cross_sell` included.
- **`draft-checks.mjs`**: new `no_unsuitability_claim`, ungated like `no_carrier_scan_wording`, over « n'est pas adapté/conçu/formulé/recommandé », « ne convient pas », « déconseillé ». The caveat is listed advisory so one sentence is not flagged twice.

Checked against the live collections on the ticket's own text: three groups, Caresse Sensi Zen and UV Protect tagged `[Soins Peaux Sensibles]`, the cleansers untagged, and no sentence anywhere about what a product is not for. `npm test`: 2,927 pass (3 new, 2 rewritten).

**Left to the owner:** `pr25_conseil_partiel` and `pr29_equivalent_partiel` still tell the model « le dossier nomme le point qui n'a pas pu être satisfait ». The case file no longer names it, so that clause is stale.

## The concern is read from the message too (2026-09-20)

Same ticket, third run: the model named three types of care and **no concern**, so a retinol cream was recommended to a customer who had written « peau très réactive et sujette aux allergies », and the case file called the list « adapté aux peaux très réactives ». Across three runs the model dropped one axis or the other every time. Why it is shaped this way: DECISIONS § « Both axes are read from the message ».

- **New `concern-cues.mjs`**: seven entries (sensitive, redness, ageing, spots, blemishes, cernes/poches, tired), each resolving to a token looked up in the ACTIVATED concern collections. One entry is one concern however many collections it covers, and it carries its own label for the product tag.
- **Merged with the model's own naming** in `recommendProducts`; the model's narrower reading wins where both cover a collection.
- **Dry skin resolves to the hydrating group**, not to a concern — no concern collection describes dryness and the answer to « ma peau tiraille » is a moisturiser (owner's call).
- **Redness and allergy words are included**, on the measurement that `cosmetovigilance` cannot call this tool at all and that « rougeur » / « couperose » appear in 0 tickets of the corpus, « allergie » in 1 (a product advice ticket).
- **New `cue-matching.mjs`** shared by both cue lists, with phrase tokens so « anti age » can reach « Diag - Anti-âge ».

Re-run on the ticket: the model again named only types of care, the cue supplied sensitive skin, and the case file now separates the two cleansers (« ne sont pas spécifiquement adaptés aux peaux sensibles ») from Caresse Sensi Zen and UV Protect SPF 50. The draft says the same. `npm test`: 2,924 pass (14 new).

**Still open on this ticket:** the sample request is recorded as unverified and the reply does not mention it at all, with `handoff` null and the ticket back to `open`.

## A dead care cue, and the words customers actually use (2026-09-20)

Follow-up to the entry below, from reading the cue list against the live collections.

- **`gommage` reached nothing at all.** The token has to be a word of the shop's own collection title, and the shop calls it « Exfoliants & Lotions » — so « gommage », « exfoliant » and « exfolier » were dead cues, not near misses. The token is now `exfoliant`, with « gommer », « exfoliation » and « peeling » added.
- **New cues** on existing entries: « eau micellaire » / « micellaire » and « nettoyer mon visage » (cleansers), « lotion tonique » / « tonique » (Exfoliants & Lotions), « mes mains » and bare « mains », bare « corps » and « sur le corps », « me démaquiller ».
- **A new `yeux` entry** for « un soin pour les yeux », which is both eye collections and does not say contour. Deliberately NOT the bare « pour les yeux »: it qualifies another type of care, and « un patch pour les yeux » asks for patches.
- **A test asserts no two entries share a token** — the second would be dropped as a duplicate group and its cues would silently stop mattering.
- Not done: « Soins Éclat & Bonne Mine » is still unreachable by any cue (owner's call).

Checked against the live collections: every entry now reaches at least one active collection, and « nuit » is live too since two night-cream collections were activated. `npm test`: 2,910 pass (5 new).

## Advice answers every type of care asked for (2026-09-19)

`recommendProducts` now answers « nettoyant, hydratant, protection » as three groups of products instead of one. Before, it kept the cleansers and dropped the sensitive-skin requirement. Found on ticket `05c1b539`, where the case file then told the draft the shop had nothing for reactive skin, which was false. Why it is shaped this way: DECISIONS § « One group per type of care ».

- `care-cues.mjs`: `careGroupsInText` replaces `careCollectionsInText`. A cue now reaches every active category its token matches (one group), not only a unique one. New cues: « hydratant / hydratante / hydratation / hydrater », and bare « protection » for sun care. Groups follow the customer's word order.
- `advice-collections.mjs`: `careGroups`, `rankGroup` and `bestTier` replace `chooseProducts`. Concerns rank inside each group, only the best tier goes out, 3 products for one type of care and 2 each for several, and no product appears twice.
- `tool-registry.mjs`: the handler loops over the groups. The prompt has one section per group, each product tagged with the selections it is in, and an unmet concern is named per group. `data.groups` has been added. The outcomes and the other `data` fields are unchanged. The tool description asks the model to name every type of care.

Checked on the ticket's own text against the live collections: cleansers (flagged as not in the sensitive-skin selection), Caresse Sensi Zen and Brume Sensi Zen, UV Protect SPF 50. Outcome `relaxed`. `npm test`: 2,905 pass. **Not yet re-run through the investigation and drafting passes.**

## Orders has a badge for orders waiting to ship (2026-09-18)

A grey count on the Orders nav item, beside Tickets' and Conversations'. It counts `open_orders()`'s waiting rule, so it matches the Delay column and the Fulfilment panel's waiting list and leaves out orders cancelled or refunded before shipping. Zero today, so the badge is hidden. Checked through the real `navBadgeCounts`: `{ openTickets: 82, openConversations: 15, unfulfilledOrders: 0 }`, and the filter without "not closed" finds the 7 refunded orders. `tsc` and lint clean. Not opened in a browser.

## Orders with nothing left to ship say Cancelled or Refunded (2026-09-18)

The Orders page's Fulfilment status column showed "Unfulfilled" on orders whose every line had been cancelled or refunded (0 articles). Those now read **Cancelled** or **Refunded**, in grey with a hollow dot, and the order page stops repeating the status in its header. The rule is `fulfillmentDisplay` (`scripts/lib/order-list-query.mjs`); why it is shaped that way is in DECISIONS § Orders.

Checked against every live order: 6,013 Fulfilled unchanged; the 14 `UNFULFILLED` now show 7 Cancelled and 7 Refunded. 2 new tests, lib suite 554 pass, `tsc` clean. Not opened in a browser.

**The status filter now agrees with the pill (migration 31).** `orders_list()` filters and `orders_list_facets()` groups on a new SQL `order_fulfilment_display()`, the same rule as the JS helper. A dry run against the live database, inside a transaction that was rolled back, gave these options: Fulfilled 6,013 / Cancelled 7 / Refunded 7 (was Fulfilled / Unfulfilled 14). "Unfulfilled" then selects 0 rows and "Refunded" selects #7022, #6398, #4886 and the rest. Filtered page ~270 ms, facets ~110 ms. Migration tests 817 pass (7 new; 16's test now accepts that 31 supersedes it). **Applied 2026-09-18** and re-checked through PostgREST, the path the page itself uses: the facets read FULFILLED 6,013 / CANCELLED 7 / REFUNDED 7, "Unfulfilled" returns 0 rows, and Cancelled and Refunded return 7 each.

**Follow-up the same day: the dropdown lied about a status that had emptied.** A page still on `?status=UNFULFILLED` had no matching option, so the select displayed "All fulfilment statuses" over an empty list, and choosing "All" changed nothing. The active status is now always an option (with 0 when no order has it). The unfiltered list was re-timed at 250–480 ms warm, unchanged from before migration 31.

## Pages load faster, and a click says it is loading (2026-09-18)

The owner's complaint: changing the Insights range (six months → a year) and moving between Tickets, Orders, Agent Setup and the Insights tabs each took a while. Measured first against the live database, then changed; nothing here can show older data than before — no cache that outlives a request was added.

- **Reads that waited on each other now run together.** Every page read the shop id, then the whole ticket queue (for the sidebar badges), then its own data. The shop row (id + timezone) is now remembered for five minutes (`lib/server/shop.ts`, failures never kept), the badges start beside the page's reads, and Tickets/Orders share one queue read per request with the badges (React `cache`). About 0.4–0.9 s off every page by the round trips removed; not yet re-measured end to end.
- **`insights_customer_mix()` is ten times faster on long ranges** (`30_customer_mix_plan.sql`): 961 → 102 ms on a year, 1,589 → 118 ms on all time. It was the slowest read on Sales and the reason a wider range took longer. The old shape was planned as a nested loop of 10.1 million comparisons once inside a function; the new one cannot be. Compared against the live function over 60 range × platform combinations with 0 differences, then **applied 2026-09-18** and re-checked against a snapshot taken just before: 0 differences, 69 / 106 / 118 ms on the live function. The whole Sales query batch now takes ~1.0–1.2 s whatever the range (was 1.1 / 1.9 / 2.7 s for six months / one year / all time).
- **A sidebar click shows at once.** The clicked item lights up and the current page dims under "Loading Orders…" until the new one arrives — the Insights frame's behaviour, now app-wide. No `loading.tsx`, for the reasons in DECISIONS § Page speed.
- **`PAGE_TIMING=1`** prints each page read's duration to the server console (labels and milliseconds only).

Not done, on purpose: starting `insights_freshness` beside the panel (≈0.2 s for a five-service refactor), a result cache, and the client router cache. The remaining Sales slowness is eleven queries queuing on the database at once (100–300 ms each alone, 0.8–1.4 s together); combining them is an open decision.

`npm test` 2,872 pass (6 new, for migration 30), `tsc` and lint clean. The pages have not been opened in a browser since the change.

## The ticket panel says which situation and rule decided the case file (2026-09-17)

It did not before. `exemplar_match` was written on every run and read by nothing a person opens — so a rule shaped somebody's mail with no trace on any screen, and "answerable, no rule" looked identical to "answerable, rule applied".

**New `Situation & rule` section**, last in the right-hand context rail, because it answers *why does this say what it says* rather than *what does it say*. It is in **both** places a case file is read: `TicketContextPane` (the `/tickets` rail) and `TicketDetailPanel` (`/conversations`) — APP_SCHEMA records that those two are different components and that assuming otherwise has already cost a feature being built into the wrong one.

```
Situation   PR-29                matched (0.86)
Rule        pr29_equivalent_partiel   verdict unchanged
It asked for  route to needs human · ask for shopify order number
```

- **Shown even when nothing matched**, unlike every other block on that panel — a ticket no rule answered is exactly the case somebody needs to see, and it is otherwise invisible until read in a transcript. *« None settled — nothing close enough (0.49) — closest PR-27 »*.
- **The near-miss chooser is visible as such.** Below the 0.65 bar the model picks a situation the embedding did not settle, so the line reads *« near miss (0.60), chosen by the agent »* rather than implying a match.
- **`changedVerdict` is the honest measure** of whether the rule did anything: a rule whose route agrees with the verdict already reached shaped the reply without moving it, which is the ordinary case (53 of 138 stored runs selected a rule; 8 changed a verdict).
- **The keys are shown raw** — `PR-29`, `pr29_equivalent_partiel` — because that is what the rulebook screen is searched by.
- **Read by name, never spread.** `exemplar_match` also carries the findings, the candidate list and the answer skeleton; naming the eight fields is what stops the next field added to the case file appearing on a support screen by accident.

Checked against the six most recent stored runs, covering `matched`, `near` and `none`, with and without a rule. `npm test` 2,771 pass, `tsc` and lint clean; the screen has not been opened in a browser.

## The type of care is read from the message, and a misnamed collection is reconciled (2026-09-17)

Found by running a real test email — « Je voudrais un sérum à utiliser sur mon visage car j'ai la peau sensible et des rides » — through `npm run investigate`. Two defects, both now fixed and both with the run that found them recorded in the code.

**The model forgot the serum.** It called the tool with `["Soins Peaux Sensibles", "Diag - Rides et ridules"]` — two concerns, no type of care, both titles quoted *exactly*, so the matcher was never at fault. The relaxation dropped the broader concern and answered with the three sensitive-skin products: a sunscreen, a cream and a mist. **`careCollectionsInText`** now reads the type of care out of the customer's own words — a cue list of French skincare nouns (`sérum`, `crème pour les mains`, `spf`, `patch`, `masque`, `gommage`, `lotion`, `nettoyant`, `contour des yeux`…) unioned with what the model names. A cue resolves to a *token* looked up in the active category titles, never to a handle, so activating a collection is what makes a cue reachable rather than an edit to the list. **Ambiguity resolves to nothing**: « une crème » is three live collections here, and picking one would invent the half the customer did not say. The schema also now lists types of care first and says the customer's own word decides that one.

**The model invented a collection.** It asked for « Diag - Peaux Sensibles », pattern-matching the prefix off the fourteen collections that carry it, when the shop's is « Soins Peaux Sensibles ». Exact matching called that uncurated and the reply told the customer the shop had **no sensitive-skin selection** — false. `resolveRequirements` now reconciles in three passes, each requiring a unique winner: exact, then the collection's distinctive words inside the requirement, then the requirement's words inside the title. Tolerance is safe here precisely because the candidate set is closed — only what the team activated — so a near miss can never reach something unactivated. Two candidates means unknown, never the first of them.

**Third run of the same email**, nothing else changed:

```
recommendProducts -> relaxed
   requirements: ["Sérums Visage","Diag - Peaux Sensibles","Diag - Rides et ridules"]

ÉTABLI      Le client demande un sérum visage pour peau sensible et rides.
            Produits recommandés : Sérum Anti-âge Liftant … , Sérum Anti-Âge
            Global … , Sérum Booster Anti-âge Vitamine C …
NON VÉRIFIÉ Un produit qui répond spécifiquement aux besoins de peau sensible
            et rides — aucun produit ne réunit ces critères.
rule        pr25_conseil_partiel
```

Three serums, for wrinkles, with the unmet requirement stated rather than the shop's catalogue misdescribed. Checked independently: the cues alone read `Sérums Visage` from that message, and the reconciliation alone turns the model's three names into three real collections with nothing left unknown.

`npm test` 2,771 pass (22 new). The test ticket was created, run and deleted.

## A concern is a collection: the skin-cue path is removed (2026-09-16)

The owner's correction, and it simplifies the tool rather than adding to it.

**`by_concern` is gone** — the outcome, the branch, the need's satisfying entry and the finding value. It read five hand-written cue lists out of the message and returned whatever was ticked for them; the collection path reads what the model named against the **26 collections the shop has actually curated**, and « peau sensible » is one of them. Two ways of answering the same question, one of them five entries wide. `concernsInText` survives as a diagnostic on the ledger; nothing branches on it.

`conseil_selection_retenue` was **narrowed to `["cross_sell"]`** rather than left naming a value the tool can no longer produce — `normaliseConditions` would have dropped it at load time, silently. `not_curated` and `nothing_to_go_on` are now measured against the requirements instead of the cues.

**The type of care is never given up.** It was a tie-break and is now a rule: only concerns are droppable while a category stands. The old behaviour would drop « Crèmes Mains » to keep two concerns that overlap on a face serum — answering a hand-cream question with the wrong product. Now **every product put forward is in the form the customer asked for**, and a concern is what decides between them. Two categories that share nothing report nothing rather than picking one, because « un sérum ET une crème » is two answers.

Every outcome is answered on both situations, and `auditAnswerSet` over the `products` set is clean:

```
PR-25  cross_sell -> conseil_selection_retenue   by_collection -> pr25_conseil_collections
       relaxed    -> pr25_conseil_partiel        not_curated   -> conseil_aucune_selection
PR-29  by_collection -> pr29_equivalent_propose  relaxed -> pr29_equivalent_partiel
```

No rule anywhere still names `by_concern`. `npm test` 2,759 pass (4 new, on the non-droppable category).

## PR-25 can answer from collections too (2026-09-16)

A gap I left when the two new outcomes were added. `conseil_selection_retenue` — the approved rule that answers « quelle routine me conseillez-vous » — branches on `["by_concern","cross_sell"]` only, so a `by_collection` result on a PR-25 ticket matched **no rule at all**: verdict `none`, routed to a person, and the chosen products with their descriptions thrown away.

Two new PR-25 rules rather than widening the live one, so nothing already approved changes meaning: **`pr25_conseil_collections`** (`by_collection`) and **`pr25_conseil_partiel`** (`relaxed`, carrying the « ne pas laisser entendre que ces produits répondent à ce point-là » caveat the existing skeleton has no reason to hold). Both drafts.

Every outcome of `product_recommendation` is now answered on PR-25, and `auditAnswerSet` over the whole `products` set returns no problems:

| finding | rule |
| --- | --- |
| `cross_sell` · `by_concern` | `conseil_selection_retenue` (approved) |
| `by_collection` | `pr25_conseil_collections` (draft) |
| `relaxed` | `pr25_conseil_partiel` (draft) |
| `not_curated` | `conseil_aucune_selection` → a person |
| `nothing_to_go_on` | `conseil_besoin_inconnu` → ask the customer |

**No other rule needed changing.** Of the 22 rules in the `products` set, 8 branch on `product_recommendation`; the other 14 read `brand_answer`, `product_property`, `product_identity` or `product_availability` — different questions, untouched by this work and correctly so.

`npm test` 2,755 pass.

## Collections join the nightly, and gain a Sync button (2026-09-16)

`sync:shopify:collections` runs **last in `sync-shopify-nightly.mjs`**, after products so a collection's membership is checked against a catalogue just refreshed. Cheap: one request for the catalogue plus one per *activated* collection — 23 today against the hundreds the order and product passes make. Its three counts join the integration event.

**`Sync from Shopify` on `/agent-setup/collections`** (`POST /api/collections/sync`) runs it now instead of waiting for 2am, and returns the refreshed list so the screen redraws from what was just written. A collection created in Shopify is otherwise invisible on that screen until the nightly, and there is no collections webhook — the door only handles the six order topics and the three mandatory privacy ones.

**Neither can switch anything on.** `mapCollectionRow` never returns `is_active`, `axis` or `note`, and the upsert leaves absent columns alone, so a collection new to Shopify arrives **off**. The button says so under its result, because a sync button beside a list of switches invites the opposite reading.

**Proved on the live shop the same day.** The run found **176 collections, up from 175** — « Masque LED », created in Shopify at 12:52, which arrived switched off exactly as designed — and refreshed the membership of the **22 collections the owner had activated in the meantime** (10 `category`, 12 `concern`) without disturbing a single one of those decisions. Every live collection has an axis and fresh membership. Advice re-checked against that curation: `Crèmes Hydratantes` + `Soins Peaux Sensibles` returns the Caresse Sensi Zen; `Nettoyants & démaquillants` + `Soins Peaux Sensibles` has nothing in both and correctly relaxes the concern, reporting the drop.

`npm test` 2,755 pass, `tsc` and lint clean.

## Agent Setup gains a Collections screen, and the ticks get a job (2026-09-16)

The last piece: the team can now do by hand what had to be done in SQL.

**`/agent-setup/collections`** — a seventh setup tab, sitting before Recommendations because it is the wider and earlier decision. All 175 Shopify collections, searchable and accent-folded, with a **Live only** filter and a three-way empty state that says *which* filter is hiding a collection. Per row: a switch, and an axis of **Concern** or **Type of care**.

- **Activation is its own endpoint.** `PATCH /api/collections/[id]` switches a collection on; `PUT` sets the axis and note. The same split `setRuleApproval` keeps — switching a collection on is what lets its products reach a customer, where a note is bookkeeping, and sharing a handler would let a typo fix silently switch something back on.
- **An axis is required to go live, and cannot be cleared while live.** The agent gives up a concern before a type of care when nothing satisfies both, so a live collection with no axis is one the intersection cannot reason about. Refused from both directions rather than being reachable by going round.
- **Two counts, two questions.** Shopify's count includes products that are not live and is what tells somebody whether a collection is worth switching on; the live count is what the agent can actually put forward, and it reads `—`, never `0`, until the membership has been fetched.
- `is_active`, `axis` and `note` survive the sync by not being in `mapCollectionRow`, like `promotions.offerable_in_replies`.

**The Recommendations screen now lists the live collections beside the five skin concerns**, both valid in the same `recommended_for_concerns` column. The two groups are labelled because the ticks do different work: a concern's ticks *are* the answer, where a collection's **reorder** an answer the intersection already found. So `recommendProducts` now fetches 12 candidates and shows 3, putting ticked products first — which is what makes "choose preferred products when there is not a lot of info" real. An untouched collection is no preference, not a gap.

**Verified against the live database**: 175 rows listed active-first then by title; the six live collections show 16/6/18/5/8/7 live products against Shopify counts of 17/7/19/5/8/7; non-activated rows report `—` rather than 0; the axis check constraint refuses a bogus value; no live collection lacks an axis. `npm test` 2,755 pass, `tsc` and lint clean. The screens have not been opened in a browser.

## The agent chooses products from curated collections, and says why (2026-09-16)

The rest of the advice rebuild, on top of the collection sync below.

**`recommendProducts` gains a `requirements` argument.** The model names what the customer asked for — and the **activated collection titles are written into the tool's schema as the only values it may use**, so it picks from a list rather than inventing one. Code then maps them onto collections, intersects the membership, drops anything not live, and ranks. Two new outcomes, `by_collection` and `relaxed`, both satisfying `product_recommendation`; the existing `cross_sell` and `by_concern` paths are untouched, so a shop that has curated nothing keeps exactly the advice it had.

**When nothing sits in every named collection, one requirement is given up — and the reply is told which.** The drop is chosen by what it buys rather than by position: « un sérum pour mes rides et mes taches » has nothing in all three, and dropping `rides` first would leave nothing and force a second drop, answering with plain serums and both concerns gone. Ties break concern-before-category, then broadest-first.

**Suggestions now read as name — what it does — who it suits**, not three bare names: the shop's own `short_description`, cut to one sentence and never composed here, plus the skin the tags say it suits. A product carrying most of the vocabulary collapses to « convient à tous les types de peaux » — a cleanser here carries nine at once.

**New situation PR-29, « Avez-vous l'équivalent de ce produit d'une autre marque ? »** — four French variants, translated to en/es/it/de and embedded. **Martine's own words now match it at 0.755** against a 0.65 bar, where before they matched nothing at 0.425. It steals nothing: PR-25, PR-24 and PR-28 still win their own questions at 0.723, 0.687 and 0.683, with PR-29 second at 0.46, 0.37 and 0.34. Its three rules **refuse to compare formulas** — we do not know the other brand's — and answer what the customer is looking for instead.

**Measured live**, six collections activated: `Sérums Visage` + `Diag - Rides et ridules` → the three Élixir anti-âge serums, each with its description and skin fit; + `Diag - Taches` → the single Sérum Anti-Taches; all three → relaxes `rides` and says so; `Soins Contour des Yeux` + `Diag - Cernes et poches` → the three eye products; an uncurated « Soins Solaires » comes back unmatched rather than answered.

`npm test` 2,755 pass (26 new). **The PR-29 rules are drafts** — verified to select correctly once approved. **Still to come**: the curation screen, so the team can do by hand what I did with SQL.

## Shopify collections become a curation surface for advice (2026-09-16)

First piece of the advice rebuild that ticket `b7b276f6` prompted. The shop already groups products the way advice needs — by concern (`Diag - Rides et ridules`, `Diag - Taches`, `Diag - Cernes et poches`) and by category (`Sérums Visage`, `Crèmes de Jour`, `Soins Contour des Yeux`) — and nothing was syncing them.

**New `advice_collections`** (migration `27_advice_collections.sql`, applied 2026-09-16): one row per Shopify collection, with `is_active`, `axis` and `note` owned by the team and never written by the sync, and `product_ids` refreshed from Shopify for active collections only. **New `npm run sync:shopify:collections`**, two passes — the catalogue (all 175, so the curation screen has something to search) and the membership of the activated ones.

**175 collections, and most must never answer a customer**: 62 numbered diagnostic-quiz buckets, plus `Black Friday` (92 products), `Singles day` (84), `Offre spéciale sitewide` (102), `Smart Products Filter Index - Do not delete` (116). A product sits in 18–30 of them. The activation list is the feature, not an accessory.

**Membership is read from the collection side, which is forced rather than chosen**: adding `collections(first: 50)` to the product query is not available — that query already sits at Shopify's 1000-point ceiling (30 products passed, 40 refused). Only live products are stored, and the read still joins `products.status`.

**Measured with six collections activated**: `Sérums Visage` ∩ `Diag - Rides et ridules` = 5 anti-wrinkle serums — the answer Martine's ticket wanted, against the men's cream it got. `Sérums Visage` ∩ `Diag - Taches` = 1. The three-way `Sérums` ∩ `Rides` ∩ `Taches` = 0, which is what the relaxation step will handle.

`npm test` 2,729 pass (30 new). **Still to come**: the tool that uses this, the new situation, the reply format, and the curation screen — the six collections above were activated by hand to prove the sync.

## The investigation stops reading our own newsletter as the customer's words (2026-09-16)

**Found on ticket `b7b276f6`.** Martine asked, in 278 characters, for our equivalent of a competitor's anti-wrinkle serum — replying on top of 2,086 characters of our own -30% newsletter, which advertises « Crème Hydratante Eclat Acide Hyaluronique & Niacinamide ». `lookupProduct` is IDF-weighted over the text it is given, so the newsletter outvoted her and it returned **« Crème Anti-Âge Homme - Acide Hyaluronique & Niacinamide »** — a men's cream, assembled out of our own marketing. The draft then offered it to her as the equivalent. On her words alone the same matcher returns « Crème anti-rides & anti-âge - Caresse d'Exception ».

The stripper already existed and was already used for the message embedding and the categoriser (`scripts/lib/quoted-reply.mjs`). **`buildInput` simply never called it**, so `ticket.text` was the raw bodies joined — and every tool that reads it (`lookupProduct`, `extractPromotionCodes`, `concernsInText`, the trade-signal amount reader) read the quoted history as if the customer had written it. **92 of the mailbox's 233 inbound messages carry a quote, 186,619 characters of it.**

**Split, not stripped.** New `splitQuotedReply()` returns both halves off the one boundary `stripQuotedReply` already used, so the two cannot disagree. `buildInput` now puts the customer's own words in `text` and keeps the remainder on `quotedText`. The quote is evidence, not noise: a forwarded order confirmation is the one place the order number and the address it is registered to both appear. Order resolution is an earlier, separate pass that reads the whole body from its own query, so `confirmation-evidence.mjs` and the 6 tickets it rescues are untouched.

`npm test` 2,699 pass (4 new). The matcher's two answers above were re-run against the live catalogue; the investigation has not been re-run end to end on the ticket.

## The agent can see a basket: `lookupAbandonedCheckout`, and P-17 branches on it (2026-09-16)

Asked for as a branch on **P-17** (« le masque offert ne s'ajoute pas à mon panier ») turning on **whether we have the basket or not**. That branch could not be written: `checkout_state` was the vocabulary's listed-but-unwired need, so the condition would have been dropped at save time and the rule would have become a silent duplicate of P-17's catch-all. The tool is now wired.

**`lookupAbandonedCheckout`** joins the registry over the existing, validated `abandoned-checkout.mjs`. It is **the only tool in the stack that leaves our own database** — a cart is not synced and cannot be, so it calls the Shopify Admin API live, with the client built on first use. Given to the **order** and **promotions** subjects (P-17 lands in both). **No arguments**: the ticket carries a hash of the sender's address, so the handler resolves the customer itself rather than letting the model name whose basket to open. **Without Shopify credentials the tool is not bound at all** and `checkout_state` resolves `unavailable`, exactly as before.

**`checkout_state` now has three findings** — `retrieved` · `unavailable` (we looked; the shop holds none) · `unknown` (nothing looked) — and requires `customer_identity`. Only a retrieved basket satisfies it. **`basket_unseeable` stays on even on a hit**, deliberately: Shopify mutates one record per checkout session, so what comes back is a snapshot dated `updatedAt` and not the cart the customer is looking at. The rendering dates every basket and says to describe it in the past; neither the recovery link nor the address reaches the model, asserted in the tests.

**Three P-17 rules, all drafts** — nothing changes what the desk sends until they are approved: `retrieved` → a person, with the dated basket in the brief; `unavailable` → ask which address the customer was signed in under; the existing `p17_panier_non_diagnosticable` stays as the everything-else branch.

**Verified**: `npm test` 2,695 pass (7 new — the tool's outcomes, the leak assertions, the finding vocabulary), `tsc` and lint clean. Against the live rule set, each finding selects its own rule, `unknown` and no-findings both fall to the catch-all, and `auditAnswerSet` over the whole `orders` set returns no problems. **Not yet run against a real P-17 ticket** — no live investigation has called the tool.

**Still open**: P-17's other two declared needs, `promotion_validity` and `promotion_eligibility`, remain always `unknown` on an `order` ticket, because `TOOLS_BY_SUBJECT.order` has no promotion tools. Giving it them changes what every order ticket can investigate, so it was not done unasked.

## Insights → Sales: how often a product's buyers bought it (2026-09-16)

The "Who buys this product" card now carries the Customers panel's **"Customers by number of orders"** chart, for the selected product: columns 1, 2, 3… `10+` of how many of a buyer's orders carried it, each with its share of that product's buyers. It sits between the three-way split and "Ordered with", and follows the card's country and VIP-only filters — one argument object feeds both reads, so the chart and the split always describe the same people.

**Its buyers only.** Everyone who did not order it is already the split's third figure; drawn as a zero column it would be 683 against 61 and flatten the rest. The columns therefore sum to "bought only this" + "ordered it with other products", which the heading prints. **Orders carrying it, not units** — two jars in one order is one order, as on the chart this one is read against — and a free line is still not a purchase.

New function `insights_product_orders_per_customer()` (migration `26_product_order_frequency.sql`, applied 2026-09-16, copied byte-for-byte from 06). The long-tail fold both charts use moved into `web/lib/server/insights/order-frequency.ts`, so they cannot cut it differently.

**Checked live 2026-09-16**, last 90 days, best seller by revenue (*Soins Crèmes Anti-âge Duo Jour & Nuit Temps Sublime*, €6,927): 61 buyers bought it once, 3 twice, 1 three times — 65, matching an independent recount from `orders` exactly and matching the card's 37 + 28. FR: 47 + 3 + 1 = 51 = its FR buyers. VIP only: 22 + 3 + 1 = 26 = its VIP buyers, with no column above its unfiltered one. `npm test` (2,686 pass), `tsc` and lint clean. Not yet looked at in the browser.

## D-02: asking for the order number wins the tie (2026-09-15)

Rule data only. On D-02 « il manque un article », a ticket with no order number and any known photo state matched `d02_commande_non_identifiee` and `article_manquant_photo_recue` / `_demandee` equally — one condition each, priority 0 — so `selectAnswer` returned `ambiguous` and no rule applied, on 4 of the 5 photo states. `d02_commande_non_identifiee` now has **priority 1** (set directly, so it stayed live): with no order identified, the reply asks for the order number first. Re-simulated over every order bundle × photo state × product identity: no tie remains, and no D-02 ticket reaches a general rule, because the condition-less `article_manquant` catches everything else.

## Rulebook: deleting a rule asks first; `expediee_sans_scan` restored (2026-09-15)

`expediee_sans_scan` — the general orders rule for a dispatched parcel with no carrier scan, 97% of shipped orders — was deleted from the rulebook today with one click on the inspector's Delete, which removes the row with no confirmation and no undo. While it was gone, no orders rule matched that state on D-01, D-05 or O-09. **Restored live** with the exact content 39 stored investigations had recorded (conditions, guidance, no route/ask/code/article/tone/link); priority 0, the one value the runs do not carry. **Delete now asks first**: the first click shows what will be removed and « Delete permanently » / « Keep », and a general rule's confirmation says every situation without its own rule for that case falls back to it. Nobody is recorded as having deleted it: `support_answers` has no audit trail.

## Rulebook: general rules shown where they apply, in English (2026-09-15)

Frontend only. On a situation's canvas, a branch no rule of that situation answers but a live general rule does now reads **« General rule applies »** with the rule named, instead of a missing branch — e.g. D-01's *dispatched_no_scan* shows *Dispatched, no scan*. It no longer counts as a gap, and « Write a D-01 rule instead » remains. Every new situation rule — from « New rule », « Add branch » or a covered branch — offers a **« Use a general rule »** tick box with a dropdown of the set's live general rules, those covering the picked findings first, and says whether the chosen one applies to them; choosing one saves nothing and opens it in the inspector. (First shipped only on the covered-branch path, where it went unseen.) The General rules section of every situation canvas has a **« Create a general rule »** button: it opens the editor scoped to every situation in the set, with the conditions opening on that situation's needs. The « Use a general rule » dropdown now lists draft general rules too, marked as not used until put live, so a rule just created appears there. **Picking a rule there now marks the branch**: « Use general rule » records the pick per branch (the picked findings name the branches; the When card stays visible while ticked), in this browser only, and that branch reads « General rule applies » with the picked rule — with a note when the agent would not actually use it there, and « Unpick » to remove it. The seven shared rules show English names everywhere in the rulebook (keys unchanged, shown on hover), and « Any situation / shared » is now « General rules ». `tsc` and lint only — not checked in the browser.

## Rulebook: a rule may offer a « click here » link (2026-09-15)

Phase 3 of the rule editor rework. A rule may carry a **link** — an https address and what it opens — typed in the editor's Reply card, with a preview of « cliquez ici pour consulter … ». The drafting model is never given the address: the prompt section « Lien à proposer au client » gives the description and asks for one `[[ici]]` marker, and the address is put on the marked word in the ticket draft panel, the thread dialog and the test chat. New columns `support_answers.link_url` / `link_label` and `ticket_drafts.reply_link` (the link copied at drafting time), in the 05 and 07 baselines and incremental `25_rule_links.sql`. New draft checks `link_placed` (exactly one marker when a link was offered) and `no_orphan_link_marker`; `no_web_link` unchanged. Shared marker rules in `scripts/lib/reply-link.mjs`. No rule has a link yet, and the four skeletons that ask for one are unchanged until their addresses are entered.

## Rulebook: a rule may set the tone of its reply (2026-09-15)

Phase 2 of the rule editor rework. Rules gain **tones** — Reassuring, Empathetic, Factual & brief, Firm, Apologetic, Understanding — picked as chips in the editor's Reply card, several at once. The catalogue and its French prompt wording are `scripts/lib/reply-tones.mjs`; the column is `support_answers.tones text[]` (default `{}`, meaning the Brand voice alone) with a check holding the same keys, in the 05 baseline and incremental `24_rule_tones.sql`. The matched rule's tones travel on the investigation's policy record (unioned across requests when an email asks two things), reach the drafting prompt as « Ton de cette réponse » after the guidance, and are recorded in the draft's `prompt_inputs`. The inspector and the test transcript show them. The editor warns when Apologetic is picked on guidance that forbids an apology. Existing rules and drafts are unchanged until a tone is picked.

## Rulebook: the rule editor becomes a slide-in panel (2026-09-15)

Phase 1 of the rule editor rework, UI only — no migration, no change to what a rule is or how one is selected. `RuleEditor` is now a panel sliding over the rulebook canvas instead of a modal: the header shows the answer set, rule key, live/draft state and situation question; scope is taken from the rail and changed only behind "Change"; the form is three cards — **When the agent found** (findings as chips, opening on the situation's needs with "show all"), **Then** (Answer · Ask the customer · Hand to a person, with the asks shown only when asking), **Reply** (guidance with numbers inserted at the cursor, code and article pickers) — and a sticky footer. A collapsible **How a rule is chosen** recap sits at the top. Escape or a backdrop click no longer discards unsaved edits. `listSituations` now also returns `requirement_needs`. `tsc` and `next lint` clean; not checked in the browser. Tones and "click here" links are the next two phases.

## AI agent panel: how situations are picked (2026-09-15)

A card beside "How far tickets get": each ticket investigated in the range, once (latest run), by how it got its situation — matched, near miss picked by the agent, near miss the agent found none for, near miss not settled, no situation close (plus tie settled by the rules and not recorded, drawn only when non-zero), with the share that got a situation. New function `insights_agent_situations()` in 06 and migration `23_agent_situations.sql`, reading `ticket_investigations.exemplar_match`; no table change.

## Settings: My info and Agent settings; forwarding moves to Agent Setup (2026-09-15)

**Email forwarding** is now a tab in Agent Setup (`/agent-setup/forwarding`); the component moved unchanged, the API is untouched. **Settings** has two tabs in the Insights style: **My info** (name, email, role, and which areas the role may open) and **Agent settings** — a table of every model-calling agent (spam filter, categoriser, decomposer, investigator, drafting, embeddings, management chat) with the model it ran on, calls, failed calls and estimated cost over the last 30 days, plus three totals. The model shown is the most-called one in `llm_usage` / `chat_turns`, falling back to the configured one when an agent did not run. Read-only; no migration. `tsc` only — not checked in the browser or against live data.

## Home chat: VIP status (2026-09-14)

The management chat can now answer VIP questions — how many VIPs, what they spend, where they are, how many wrote to support. New view **`chat.vip_customers`**: each customer who is a VIP now under the shop's rule, with their orders and net spend inside the rule's window, joinable to `chat.customers`, `chat.orders` and `chat.tickets` by `customer_id`. It goes through the existing `vip_customers()` via a security-definer wrapper with no arguments (`chat.vip_customer_rows()`), so the chat and the dashboard share one definition of VIP. Migration `21_chat_vip.sql`, applied (numbered 21 because 19 and 20 were taken by the product-mix work the same day).

**Proven** through the real `mgmt_chat_ro` login: 197 VIPs and €41,664.28 net spend in the window — identical to `vip_customers()` called with `vipArgs`, and to the 197 `vip_summary()` gives the Customers panel; every row has ≥ 2 orders and > €80, matching the rule (> 1 order, > €80, 6 months); the join to `chat.customers` works (183 Champions, 14 Loyal); the role still cannot call `public.vip_customers` itself. Not yet asked through the chat UI. Names stay out: a VIP is an id and its figures.

## Home chat: a lighter layout (2026-09-14)

The chat now fills the page in one framed panel. Conversations are **tabs** across the top — New chat, then up to four recent ones; × takes a tab off the strip without deleting anything, and a **History** menu lists every conversation. An empty conversation shows a centred prompt with suggested questions; answers read as plain text beside soft grey question bubbles; the composer is a rounded field that grows with the text, with the send button inside it and the conversation's cost beneath. `ChatView` + CSS and `ChatTurn.module.css` only; no API or data change. `tsc` and lint only — not looked at in the browser.

## Home chat: what the conversation has cost (2026-09-14)

Under the question box, the open conversation's running model cost: `This conversation: $0.042 · 3 questions`, in USD at list price, summed from each turn's tokens. `gpt-5.2` is now in `llm-rates.mjs` ($1.75 input, $0.175 cached input, $14.00 output per 1M, OpenAI Standard tier, read 2026-09-14), and `estimateCost` bills cached input at a model's `cachedInput` rate when it has one — no other model has one, so every existing figure is unchanged. Rates tests extended; not yet seen in the browser, and not yet reconciled with OpenAI's usage dashboard.

## Home: the management chat, Beta (2026-09-14)

Deployment fix: `web/package.json` now declares `pg`, and `web/next.config.mjs` resolves shared `../scripts` imports against `web/node_modules`, because Vercel builds from `web/` while `/api/chat` imports the SQL executor that uses `pg`. Proven by a clean `npm run build` from `web/`.

The sidebar's "Home — Soon" is now **Home · Beta** (`/home`), for Management and Developer only: not drawn for the contact team, and refused to it by the middleware, the page and every `/api/chat` route. A manager asks a question and `gpt-5.2` (`CHAT_MODEL`) answers it by querying the database with one tool, `execute_sql`, for at most 8 steps. Under every answer, **How this was answered** shows each query's SQL, time and rows. Conversations belong to their user; follow-ups carry the earlier questions, answers and their SQL; every turn and query is logged with its errors, duration and token counts (`chat_conversations` / `chat_turns` / `chat_queries`).

The model's SQL runs as a new login role, **`mgmt_chat_ro`**, over a new **`chat` schema of 13 views holding no personal data** — migration `17_management_chat.sql`, applied. Each query is checked (SELECT/WITH only, one statement, `chat` schema only, no settings or catalogue access), then run in a read-only transaction with a 10 s timeout and a 1,000-row cap, and rolled back. The model is shown at most 200 rows of a result. The OpenAI transport now sends reasoning models `max_completion_tokens` and no `temperature`.

**How far it is proven.**
- Unit tests: guard, loop, executor, system prompt, migration contents, auth rule and the transport change. Web `tsc` and lint clean.
- On the live database, as the role: all 13 views read; `public` tables, `auth.users`, `vip_customers()`, writes, an update through a view, `create table` and a timed-out `pg_sleep` are refused. The first apply had three views built on baseline `security_invoker` views, which the role could not read; they were rebuilt on the tables and match the baseline views' rows and medians.
- End to end on real data with `gpt-5.2`, the role borrowed inside rolled-back transactions, 4 questions: August vs July revenue by channel, and August median fulfilment hours by channel as a follow-up, matched an independent query **on every figure**; a request for customer names and emails was declined with an aggregate offered instead; "average delivery time" was answered as not measurable, with fulfilment time given. One query failed on a GROUP BY and the model corrected it. Roughly 4–28 s a question.
- **Not yet run:** the page in a browser, and the chat through a real `mgmt_chat_ro` login — the role has no password until one is set (`DECISIONS.md § Management chat`). See VALIDATION_LOG.

Found on the way, not changed: `order_fulfilment_timing` in `06_analytics.sql` reads `shipping_destination ->> 'countryCode'`, a key no stored order has (the mapper writes `country_code`), so its `destination_country` is null on every row.

## Insights → Customers: Segment Finder (2026-09-14)

A **Segment finder** card under the four "Customer base today" cards. Up to six conditions — Orders or Spent over the last N months, or Lifetime spend — each with a **>** / **<** toggle and a number, joined by an **AND / OR** toggle in each gap (AND binds tighter; the sentence underneath shows the brackets). "Find customers" returns how many match (share of customers on file and of buyers), how many are on the newsletter, their spend in the window and lifetime, and the 25 highest lifetime spenders by name. Marketplace-synthetic customers are excluded; spend is net of refunds.

New: `customer_segment_find()` in `06_analytics.sql` and migration `22_segment_finder.sql` (**applied to the live database 2026-09-14**), `scripts/lib/segment-finder.mjs`, `segment-finder-service.ts`, `POST /api/insights/segment-finder`, `SegmentFinder.tsx`. Each search that names customers writes a `data_access_events` row. Tests: `22_segment_finder.test.mjs`, `segment-finder.test.mjs` (validation, AND-before-OR grouping, brackets, and the JS vocabulary checked against the SQL); `npm test` 2,552 pass; `tsc` clean. **Proven live:** five segments match an independent recount from `orders` exactly; base 57,362 = 58,370 on file − 1,008 synthetic; malformed conditions match 0; 0.3–0.7 s per search. Not viewed in the browser.

## Insights: "All time" range preset (2026-09-14)

An **All time** button after "Last year" in the date bar on every Insights tab. It runs from the first synced order (17 May 2024) to today, at the grain that span needs — monthly on this shop, 29 bars — and draws no "vs previous" comparison, since there is no earlier period. Linkable as `?range=all`; a custom from/to still wins.

`RANGE_PRESETS` gains `all` and `resolveRange` takes `earliest` (`scripts/lib/insights-range.mjs`); `context.ts` reads freshness before the range so it can pass `first_order_at`. No SQL or schema change. Tests: six new cases in `insights-range.test.mjs` (month grain for a long history, day grain for a short one, the previous window refused by coverage, no orders yet, an unreadable date, from/to winning); `npm test` 2,498 pass; `tsc` clean. **Checked live:** all twelve heaviest panel reads succeed over all time, slowest 1.7 s. Not viewed in the browser.

## Insights → Sales: VIP only on Best products (2026-09-14)

An **All customers / VIP only** switch on the Best products card. VIP only re-ranks the global list and both country rankings over VIP customers' orders (the shop's rule, through `vip_customers()`), and search, Global/By country and Revenue/Orders all work on top of it. With no rule set, or a marketplace platform, the card shows a notice instead of empty lists. Kept in `?bestVip=1`; the "Who buys this product" selector is unaffected.

`insights_product_sales()` and `insights_country_product_sales()` gain `p_vip_only` and the VIP rule arguments (off by default) — in `06_analytics.sql`, moved below `vip_customers()`, and as migration `20_best_products_vip.sql`, which drops both old signatures; **applied to the live database 2026-09-14**. `getBestProducts` in `sales-service.ts`; the VIP rule is now read once per Sales render for both cards. Tests: `20_best_products_vip.test.mjs`, including an ordering check for every caller of `vip_customers()`; `npm test` 2,492 pass including `_live.test.mjs`; `tsc` clean. **Proven live** (last 30 days): all customers 74 products / €16,422, VIP only 58 / €6,346, matching an independent recount from `orders` with 0 mismatches; no VIP figure exceeds the unfiltered one; 0.1–1.2 s per read. Not viewed in the browser.

**Caught on the way:** the generator used `String.replace` with a replacement containing `$$`, which JavaScript turns into `$` — both functions briefly read `as $`. `_live.test.mjs` refused the baseline; fixed before anything was applied.

## Insights → Sales: country and VIP filters on "Who buys this product" (2026-09-14)

Two filters under the product picker: **Country** (all countries, or one the range shipped to) and **All customers / VIP only**. Both narrow the whole group the card counts — customer total, the three buckets and the ordered-with list — so the figures still sum. VIP follows the shop's rule over its own window; with no rule set the card says so instead of showing zeros. Kept in `?mixCountry=` and `?mixVip=1`.

`insights_product_customer_mix()` gains `p_country`, `p_vip_only` and the VIP rule arguments — in `06_analytics.sql` (moved below `vip_customers()`, which it now calls) and as migration `19_product_mix_filters.sql`, which drops 18's signature; **applied to the live database 2026-09-14**. Tests: `19_product_mix_filters.test.mjs`; 18's test exempts the superseded copy; `npm test` 2,468 pass including `_live.test.mjs` (26), `tsc` clean. **Proven live** (30-day best seller): every filter combination sums; FR 179 = 5 + 3 + 171 and FR + VIP 57 = 4 + 0 + 53 match an independent recount from `orders`; an unknown country returns an empty group; 120–200 ms per call (1.4 s on the first VIP call after the reload). Not viewed in the browser.

**Caught on the way:** the first placement called `vip_customers()` from a function created above it in 06, which a fresh install rejects — only `_live.test.mjs` saw it.

## Insights → Sales: searchable product picker on "Who buys this product" (2026-09-14)

The card's product dropdown is now a searchable combobox: open it, type part of a name (case- and accent-insensitive), arrow and Enter to choose, Escape to close. `foldForSearch` moved from `BestProducts.tsx` into `web/lib/insights-format.ts` and both use it. No query or schema change.

## Insights → Sales: "Who buys this product" card (2026-09-14)

A card at the bottom of Sales: choose a product (those sold in the range, A–Z; defaults to the best seller) and see distinct Shopify customers who bought only it, did not order it, or ordered it with other products — the three sum to the range's customers — plus the top 7 products its buyers also bought. Free lines (samples, promotional masques) are ignored throughout; marketplace orders are excluded, and a marketplace platform blocks the card. Selection is `?product=`.

Picked up from an uncommitted draft and reworked: the draft returned every product's split in one read (up to ~8 rows per product, exposed to PostgREST's 1,000-row cap), counted marketplace orders as people, and offered unsold catalogue products. New: `insights_product_customer_mix(p_product_id)` in `06_analytics.sql` and migration `18_product_customer_mix.sql` (drops the draft signature; **applied to the live database 2026-09-14**), `getProductCustomerMix` in `sales-service.ts`, `ProductCustomerMixCard`. Tests: `18_product_customer_mix.test.mjs`; `npm test` 2,440 pass. **Proven live** (last 30 days): all figures sum for four products across the sales range, an independent JavaScript recount from `orders` matches exactly (209 = 6 + 3 + 200), ~160 ms per product.

## Insights → Sales: search on Best products (2026-09-14)

A "Find a product" box on the Best products card. Filters the current ranking (Global or a country, by revenue or orders) as you type, case- and accent-insensitive; each match keeps its rank in the full list and its bar keeps the leader's scale; up to 50 matches. Client-side only — no query or schema change. By country it can only reach the best sellers loaded for that country, and the empty state says so. `BestProducts.tsx` only; `tsc` clean, not yet seen in the browser.

## Orders page: Delay column, amber status dot, search (2026-09-14)

A **Delay** column after Fulfilment status: whole days since the order was placed, only while it waits to ship (open_orders()'s rule, so refunded-but-unfulfilled orders are excluded), red at 3 days or more. The fulfilment status dot is light amber until an order is fulfilled. A **search box** matches order name, buyer name or email, and tracking number across every order, debounced and kept in `?q=`.

`orders_list()` gains `p_search` and `awaiting_fulfilment` — in `06_analytics.sql` and as migration `16_orders_search.sql`, which drops the old signature first. `order-list-query.mjs` gains `normaliseSearch` and `delayDays`. Tests: `16_orders_search.test.mjs`; `15_orders_list.test.mjs` exempts a function a later migration supersedes (as 11's does); `INCREMENTAL_FILES` in `_shared.test.mjs` now lists 15 and 16 — 15 had been left out of it when it shipped.

## Orders page (2026-09-14)

The sidebar's "Knowledge — Soon" item is now **Orders** (`/orders`): every Shopify order, 50 a page, with Order, Date, Name (VIP crown), Total, Fulfilment status, Articles, Carrier and Destination; filters for fulfilment status, Global / By country and VIP, all in the URL. A row opens `/orders/[id]`: Articles, Fulfilment (tracking links, returns), Payment (totals, refunds), Tickets, Customer, Destination and Tags cards, plus a link to the order in Shopify. The customer's name is ringed in the queue colour of the most urgent open ticket confirmed against the order (first built on the Destination cell; moved to the name the same day).

New: `orders_list()` + `orders_list_facets()` (in `06_analytics.sql`, and as migration `15_orders_list.sql`, **applied to the live database 2026-09-14**), `scripts/lib/order-list-query.mjs`, `web/lib/server/orders-service.ts`, `listTicketsWithOrders` in `tickets-service.ts`, `components/orders/`. Tests: `15_orders_list.test.mjs` (byte-for-byte copy of 06, VIP through `vip_customers()`, total page order, facet/filter expressions agree, carrier rule shared) and `order-list-query.test.mjs`; `npm test` 2,329 pass, `tsc` clean.

**Proven against live data:** 6,008 orders, pages 1–2 disjoint, all 17 facet counts equal their filtered totals, VIP-only 778, ~300 ms a page warm (4.4 s on the first call after the schema reload). **Not proven:** the ring's colours against `/tickets` by eye. 58 of 172 tickets carry `shopify_order_number`; this entry first said 0, which was a bug in the probe query, not the data (VALIDATION_LOG 24).

## From-scratch re-run over the latest 400 messages (2026-09-14)

The ticket corpus was wiped and re-ingested. Before: 400 tickets, 852 messages, 137 investigations,
120 drafts (3 reviewed), 1 human edit, 175 `spam_audit` rows, one topic-map run of 46 tiles — mail
dated 2026-02-27 to 2026-08-20, nothing ingested since. The 3 reviewed drafts and the edit were
exported outside the repo first. Deleted: `tickets` (cascading), `spam_audit`, `cluster_runs`. Kept:
`llm_usage` (ticket link nulled), `agent_test_runs`, knowledge, exemplars, rules, Shopify data.

`graph-client.mjs` now requests newest-first under a `--limit` (see DECISIONS § Ingestion); new
`graph-client.test.mjs`. Run as `ingest:reset`, then
`ingest:once -- --limit=400 --stop-after=investigate` — stopping before auto-close, which would
otherwise retire every ticket quiet for 28+ days before the 10-per-run investigation reached it.

**Two bugs found during the run, fixed.** The re-delivery guard's known-id lookup was chunked at 100
ids, which fails on real Graph ids (100 failed, 75 passed) — so on every full page it failed open and
the guard never protected a re-sync. Now 50; verified on 400 real ids. The failure was invisible
because `logger.mjs` stripped the caller's `message` field, the one every catch block uses for the
error; it now survives as `detail`. The in-flight run started before both fixes; on an empty database
failing open is the correct result anyway.

**Limited ingestion now writes oldest first.** The run wrote newest-first, so tickets were created from
a thread's latest message: 15 staff threads unlabelled, 7 wrong requesters, 4 duplicates and 5 related
links missed — repaired afterwards with `sender-label:backfill`, `requester:repair`,
`duplicate:backfill`, `related:backfill` and `customers:resolve`. Two tickets remain linked to the
customer matched from the colleague's address (`e8903620`, `c5ec7404`); nothing can unlink them yet.
`delta-poller.mjs` now buffers the newest N under `--limit` and writes them by `receivedDateTime`;
three new tests. Unlimited re-enumeration is unchanged and still exposed (DECISIONS § Ingestion).

**Investigation paused at 57 of ~161.** gpt-4o's 30k tokens/minute limit made about half of some
batches fail with 429; the client's backoff (250 ms doubling) never outlasts a per-minute window. No
ticket was abandoned; three carry failed attempts.

**A 429 now waits out the window.** `openai-client.mjs` follows OpenAI's `retry-after` / reset headers
(or 2 s doubling), clamped to 60 s, six retries; 5xx unchanged. Four new tests.

**Tickets can be re-queued by name.** `record.unlinkCustomer` (the first writer that clears
`customer_id`) and `npm run tickets:requeue -- --ticket <id> [--unlink-customer] [--reopen]`. Used on
`e8903620` and `c5ec7404` (unlinked from the colleague-derived customer) and on `8236165a`, `ff5e4bd0`,
`fcf4ca11`, `e8903620` (reopened from agent-set statuses and re-queued). Agent 1,311 and root 2,295
tests pass.

**Run outcome.** Investigation: 138 of 172 tickets, 0 pending, 0 abandoned, no 429 failures after the
fix (restart: 389 calls, ~691k tokens). Drafting: 123 drafts, 15 skipped as `internal_sender`, 0
failed (123 calls, ~348k tokens). 111 pass the checks; 12 fail — `no_invented_question` 6,
`no_email_address` 2, `apologises_for_delay` 2, `signature` 1, `no_completed_action` 1. 34 are
`auto_send_eligible` (nothing sends: `DRAFT_ONLY=true`, delivery `none`). 10 drafts offer `QIRINESS20`
from the approved P-15 rule, all claiming "20%" and 8 marked auto-send eligible — which contradicts
DECISIONS § "There is no welcome code"; unresolved. Auto-close not run: 45 tickets would close.

## Shopify order webhooks have a door (2026-09-12)

`web/app/api/webhooks/shopify/route.ts` — one public endpoint, dispatched on `x-shopify-topic`. Order
topics (`orders/create`, `updated`, `cancelled`, `fulfilled`, `paid`, `refunds/create`) go to the new
`scripts/lib/shopify-order-webhooks.mjs`; the three mandatory privacy topics go to
`processComplianceWebhook`, which had been written since the compliance work with no URL to be reached
at.

The handler does not trust the payload. It takes the order id, re-reads that order through
`fetchOrderByLegacyId` — the nightly's own `ORDERS_QUERY` and `mapOrder` — and upserts the result, so
a webhook-written row and a nightly-written row are the same shape by construction. A redelivery is
absorbed by the `event_key` unique index; a concurrent delivery is caught by comparing `updatedAt`
against the stored `shopify_updated_at`. Everything a retry cannot fix answers 200; only what it can
answers 500.

`middleware.ts` now lets `/api/webhooks/shopify` through without a session — Shopify authenticates
with an HMAC over the body, which the handler checks first.

**Proven:** 14 unit tests over the handler, `tsc --noEmit` clean, full suite green (2280 tests).
`fetchOrderByLegacyId` was checked against the live shop — order #1011 came back with its line items,
and a nonexistent id returned null rather than throwing.

**Live and proven the same afternoon**, at `https://qiriness-ap.vercel.app/api/webhooks/shopify`.
Two Shopify-originated deliveries completed with `counts = {"orders": 1}`, taking order #6919 from a
week-old copy to current in seconds.

**It took one bug to get there, and the test suite could not see it.** A Route Handler passes
`request.headers` as a `Headers`, whose entries are not own properties — so `Object.entries(headers)`
is `[]`, the shared `headerValue` found no signature, and every delivery got the same 401 a forgery
gets, for any secret. All 14 tests passed throughout because every one passed a plain object. Both
webhook paths now read through `.get`, and both suites assert it with a real `Headers`.

Two things came out of that afternoon and stayed: `GET` on the endpoint reports
`signingSecretConfigured` (a boolean, never the value), and the three privacy topics are declared
under `compliance_topics`, not `topics` — the CLI rejects the entire version otherwise.

## The nightly sync gets time to finish, and says so when it does not (2026-09-12)

The nightly had not landed an order since 11 September. `timeout-minutes: 60` was shorter than the
71-minute run it was capping, so GitHub killed the 12 September run part-way through; because a kill
is not an exception, the script's `catch` never ran and its `integration_events` row was left on
`processing` with no error, which the freshness strip reports as "running since 3 h ago".

- `timeout-minutes` raised to **180**.
- `failStaleIntegrationEvents` (`compliance-audit.mjs`) closes any `processing` row older than the
  timeout, and the nightly calls it before opening its own. One server-side PATCH, so nothing can
  slip between the decision and the write.
- The nightly now runs at `--page-size=50` instead of the default 10.

**Measured against the live shop** on 2026-09-12, one page at a time: customers 378 ms at `first:10`
and 443 ms at `first:50`; orders 1054 ms and 1359 ms. `first:100` also answered on both connections.

**Run the same afternoon, and two of the three are now proven.** The sweep closed both stuck rows on
its first real outing — 30 August and 06:42 that morning — and the sync wrote **58,359 customers and
5,997 orders**, bringing the order table up to **#6997**, twelve minutes old, after two days stuck at
#6992.

**The page size was wrong, and only for products.** Customers and orders were fine at 50; the product
query priced at 1003 against Shopify's 1000-point ceiling and was refused, killing the run after
orders and before products, promotions and the content catalogue. That rejection is not a throttle,
so the retry path could not save it. `PRODUCT_MAX_PAGE_SIZE = 25` now clamps that connection alone
(30 passed live, 40 and 50 were refused). Re-run at `--page-size=50`: 116 products, 329 promotions,
35 content sources, all synced.

**Then the whole nightly ran end to end: `completed` in 26.0 minutes**, against 71 before, with all
five sources in its counts and `orders` at #6998. What is left unproven is only the unattended run on
GitHub's own runner, on the schedule rather than by hand.

## The dispatch histogram stops hiding the orders that never shipped (2026-09-12)

Reported from the dashboard: for 1–12 September the ">96h" bar read **0** while the list directly
below it named a customer waiting **8 days**. Both cards were right about their own set — the six
buckets measure a duration, which only a *shipped* order has, so five unshipped orders (one at
eight days, one at ten) were counted nowhere at all.

`insights_fulfilment_buckets()` now returns a seventh bucket, **"Not shipped yet"**, counted by the
same rule as `open_orders()` — not cancelled, not closed, nothing dispatched — so the bar and the
"Orders waiting to ship" list beneath it cannot disagree. It is drawn in the late colour and carries
no percentage, because it is a count of open orders rather than a share of the shipped ones.
Migration `14_fulfilment_waiting.sql`, applied to the live database.

**Verified against the live database** for 1–12 September: 26 + 38 + 29 + 11 + 9 = 113 shipped,
plus 5 waiting = the 118 orders placed in that window; the channel filter applies to the new bar as
it does to the others. **Verified in a browser** over the panel's own range (1–12 September
inclusive): the card reads 113 shipped and "Not shipped yet 7", matching the "All unfulfilled (7)"
tab on the waiting list above it. Root suite 2266 tests, `tsc` and `next lint` clean.

## A panel switch answers at once (2026-09-12)

An Insights tab took a second or two to respond, because the URL only changed once the server had
finished reading the database — so a click looked like a click that missed. The clicked tab is now
underlined immediately, the old panel stays on screen dimmed, and a spinner over it reads
"Loading sales…" until the new one lands. Tabs also have a visible hover background and a focus
ring now. Modified clicks (new tab, middle click) are still left to the browser, so the tabs remain
real links.

**Verified in a browser** on the dev server with a throwaway account (deleted afterwards): clicking
Sales from Fulfilment underlined Sales instantly while the old panel dimmed and the "Loading sales…"
pill showed, then the Sales panel rendered; the hover highlight is visible on the tab under the
cursor. `tsc` and `next lint` clean.

---

Older entries (before 2026-09-12, and the undated early ones): `docs/archive/CHANGELOG-to-2026-09-12.md`.
