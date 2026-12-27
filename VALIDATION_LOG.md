# VALIDATION LOG

Things that are **built and tested, but not yet proven against real data**.

This existed because the Shopify store behind Supabase was a dev fixture, not a
copy of the business: 16 products, 3 discounts, 12 orders numbered `#1001`-`#1012`
and 15 customers, while the support mail is from the live inbox and references
orders like `#4854`, `#6216` and `Q00 26200111`. Unit tests proved the logic;
they could not prove assumptions about data that did not exist here.

**That premise no longer holds, and neither does the follow-on claim that the
passes had not run.** Re-measured **2026-08-17**, read from the database:

| Table | Rows | Note |
|---|---|---|
| `orders` | 2052 | `#4716`–`#6770`, which **contains** every order the corpus quotes |
| `customers` | 58 201 | was 15 |
| `products` | 116 | was 16 |
| `promotions` | 327 | was 3 |
| `tickets` | 214 | **145** carry a `customer_id`; **52** carry a confirmed `shopify_order_number` and a populated `resolved_context` |
| `ticket_messages` | 451 | all 451 embedded |
| `ticket_investigations` | 80 tickets | 49 `needs_human` · 16 `needs_customer_input` · 15 `answerable` |

**`orders:resolve` and `context:build` have both run.** Outcomes across the 203
categorised tickets: confirmed **52** · no_candidate **138** · mismatch **8** ·
not_found **4** · name_match **1**. The 138 quote no order reference and their
sender matches no order — the resolver's designed answer, not an unrun pass. Any
item below that reads as "blocked until the resolver runs" is stale; what remains
is judging what it produced.

**The investigation has not caught up with it, and it cannot:** only **23 of the
52** resolved tickets carry a case file. The other **29 are closed**, and a closed
ticket is unreachable by both `claim` and `raiseFor` — see item 16. Conversely, 29
of the 52 investigated order-family tickets were read *before* they had an order
number, so their case files are weaker than the data now allows. **Do not read
`--backfill` as the fix**; it reaches 9 already-investigated tickets and none of
these.

**Three tables are empty where entries below assume rows**, and each is recorded
as its own item: `llm_usage` (item 14), `categorisation_review` (item 15), and
`category_forwarding` / `ticket_forwards` (item 1).

Closed items (a struck-through heading) are archived verbatim in `docs/archive/VALIDATION_LOG-closed.md`; move an item there when its check has been run.

## 71. Storefront Agent → Chat history: data checked on production, page never rendered — 2026-12-27

Checked: both RPCs on production through the app's REST client (222 chats in 30 days, the chat credited with #8140 folds to question/reply pairs with its order, an unknown id returns null), the bodies read-only beforehand (a year's list in 93 ms), `tsc`, `next lint`, `npm test`. After a deploy, on the dashboard:
- **The page:** Storefront Agent → Chat history opens for Developer and Management, not for contact; the list matches the period; « Kept since » shows the oldest chat.
- **A chat with a failed turn** shows « No reply: Model call failed » where the reply is missing, and its Activity row says Failed.
- **Search** (e.g. « livraison ») narrows the list to chats whose words contain it; the filters combine; `?id=` reopens the chat on reload.
- **Retention:** a chat older than 30 days is still there after 2026-12-27 + 30 days (it would have been purged before).
- **Phone width:** the list and the chat alternate; « Back to the list » returns.

## 70. Marketing KPI row from our orders, trend, LTV:CAC: measured in scripts, not rendered — 2026-12-09

After the migration and a deploy, on Qiriness:
- **Last 30 days:** website net sales within ~1% of Shopify admin → Analytics → net sales (own store) for the same days; new customers within a few of Shopify's. The KPI row appears before the provider cards.
- **Each tab** (7 days, 30 days, 6 months, 12 months): the trend draws days / days / weeks / months; 24 hours says « pick 7 days or more ». A day with no spend draws a gap in MER, not a spike.
- **LTV:CAC card:** starts at November 2025 (October left out, ad sync began on the 21st); November 2025 is solid, later months hollow; the table matches the chart.
- **Wording:** read the new tooltips in French and English.

## 69. Marketing & funnel redesign: computed on live data in a script, never rendered — 2026-11-25

Deploy, then on Qiriness, Last 30 days:
- **Marketing tab.** Website net sales equals the Overview's net sales with the platform on Shopify. Ad spend per platform equals Social media → Paid. Open Shopify admin → Analytics → Marketing (last non-direct click) for the same days: Google paid search and Meta paid social orders and sales match the provider cards' Shopify column to the order. Switch `?attr=first`: the totals do not move, the split does.
- **Klaviyo:** the tiles' Klaviyo revenue equals the old card's total for the range; campaigns and flows tables sum (with the hidden sends) to it.
- **Funnel tab.** All filters off: sessions and conversion equal the Overview's. Mobile + paid social on the LED mask page: the expanded row and the matrix agree. A country from the list re-renders. The landing pages' sessions sum to the funnel's sessions minus the tail past 400 pages.
- **Sales:** the promotions table and the three discount tiles show what Marketing showed before for the same range.
- **Wording:** read every tooltip in French and in English once.

## 67. Egress: agent fingerprint, customer index delta and cart-code reads built, not deployed — 2026-11-08

**Check after deploy** (web for the agent, the worker for the index):
- `node scripts/.tmp-egress-snap.mjs tmp-egress/snap-<date>.json` a day after deploy, then `node scripts/.tmp-egress-rate.mjs tmp-egress/snap-2026-11-08.json tmp-egress/snap-<date>.json` (both git-excluded).
  - `catalogue` should fall to about the number of product syncs and edits × instances (it was ~29/day).
  - `custEmail` should fall to a few pages a day (it was ~242).
  - The `updated_at=gte` delta read should appear.
- The cart codes: the whole `status=ACTIVE` code read (`id,title,codes,…` with no code filter) should be gone. Per-code reads (`codes=cs.`, `codes->0->>code=ilike.`) should appear.
- In the storefront: with a private code applied in the cart, « mon code est-il appliqué ? » still names it back.
- The owner's Supabase Usage egress for the following days (it was ~150 MB/day).
- In the storefront, a policy question after a 5+ minute pause still answers, which shows the renewed knowledge counts as fresh. Editing a policy reaches the chat within ~5 minutes.

## 66. `defective_product`: the categoriser measured on the synthetic set and a dry run only; migration applied and tickets relabelled 2026-11-06; live mail not yet checked — 2026-11-06

**Pending, in this order** (the worker must not run the new code before step 1, or a `defective_product` label violates `tickets_category_check` and falls back to `other`):
1. ~~Apply `01_defective_product_subject.sql`, regenerate the baseline, archive the file~~ — done 2026-11-06, baseline identical to production, `npm test` 3995/3995.
2. Restart the worker on the new code.
3. ~~Relabel~~ — run 2026-11-06: 19 primaries and 1 secondary of 47, nothing requeued. #1099 (account, secondary « conclusions of the quality analysis ») moved in the dry run but not in the real run — a borderline reading; its sibling #1059 carries the secondary.

**Then check, on new mail over the next weeks:**
- Every defect lands `defective_product`, never `product` (search `product` tickets for « cassé », « pompe », « fuit », « défectueux »). A defect still filed `product` loses PR-38: situations are matched within the subject.
- PR-38 and PR-26 still win on `defective_product` tickets (`ticket_investigations.exemplar_match->>exemplar_key`), and the opening moves (`getOrderContext`, `lookupProduct`, `checkPhotoEvidence`) settle `order_identity` / `product_identity` / `photo_evidence`.
- No `return_exchange` question drifts to `product` (the measured regression of the first definition, `DECISIONS.md` § The `defective_product` definition is short on purpose).
- Once no defect lands in `product` for a month, take `getOrderContext` and `checkPhotoEvidence` off the `product` tools.

**Not done:** `categorisation_review` (the real hand-labelled set) is empty in production, so the real-mail accuracy figures in Categorisation § Measured were not re-measured. `ticket_clusters` subjects are stale until `npm run cluster:tickets` runs again.

## 65. Six languages: tested offline on the real sheet only; the Italian, German and Dutch not reviewed by a native speaker — 2026-10-30

**Translations to review.** Everything in `scripts/lib/i18n/{it,de,nl,es}/` (messages, the word lists, the lexicons), the widget locales `storefront-app/extensions/storefront-advisor/locales/{it,de,nl,es}.json`, the Rules tab's `label_it/de/nl/es` columns, the routine settings' questions and buttons, and the config's labels. The owner reviews the Spanish (including « usted » or « tú »); Italian, German and Dutch need a native speaker before they count as done.

**To try it.** Run `npm run advisor:load` (settings and labels), then deploy the server and the theme extension. On the dev store, switch the storefront to each language (Spanish only once it is published), and in each:
- Open the chat: the greeting and the buttons are in that language.
- Build a routine by buttons, then by typed answers: every question, button and the routine cards are in that language.
- Answer the cart question in words (« Sì, aggiungi », « Nein danke »).
- Ask a delivery question and a product question: the AI replies in that language, with product names still French.

Also check:
- A message in Portuguese on the English storefront gets English.
- The German treat sentence keeps « Falten » capitalised.

**Measured offline.** The Italian, German, Dutch and Spanish parity sentences read the same profile as the English (languages.test.mjs). That is nine sentences per language; real customers will phrase things the lexicons miss, and the model reader then fills in, so watch the residue logs for each language.

## 64. The routine's new layout and the rounder panel: rendered in jsdom only — 2026-10-30

Deploy the theme extension, then build a routine on the dev store, once with « Le matin » and once with « Matin et soir ». Wide (desktop): « En un coup d'œil » on the left, the products on the right, the checkout strip sticky at the bottom. Collapse the panel to 400 px and use a phone: the steps fold under « Voir mes gestes du matin et du soir » and the products come first. Check that the real product images fill the cards, that long titles and « Taille à choisir sur sa fiche » wrap cleanly, that the compact cards open across the row, and that the added routine in `/cart` matches the ticks. Also check the composer: a softly rounded field, taller, growing with several lines, no black box on focus, and a white arrow on the send button. Check that the panel's top sits just under the dev theme's header, including after scrolling with a sticky header. The header is found with generic selectors (`HEADER_SELECTOR`); another theme may need its own. On a product page, check the header's product card: picture, name and price; it stays short; the price follows a variant changed on the page. Check that Cormorant Garamond and DM Sans load (Network tab: only once the banner or the panel shows). Check that the theme editor shows the three font settings. Check in the Dawn theme's fonts as well.

## 63. The repurchase message on opening, and accessories only when asked: tested offline only — 2026-10-29

Not yet on the dev store. To try it: `npm run advisor:load` (the new `repurchase_opening` settings), deploy the server (the `/opening` route) and the theme extension (`advisor-panel.js`), and set `STOREFRONT_CHAT_PURCHASE_HISTORY=on`. Then sign in on the dev store as a customer with a cream bought about its « Durée d'utilisation » ago and open the chat: the message and the card come under the greeting, once per tab. Check that nothing comes signed out, after « Nouvelle conversation », or when no product is in the window. Also check that `data_access_events` logs the read. Measured intervals (`repurchaseIntervals`) are still not passed to the agent in production, so the stated « Durée d'utilisation » decides. The accessory rule: « produits à moins de 40 € » must show no Gua Sha, roller or LED mask; « un accessoire pour le visage » must.

## 62. The owner's notes v4: tested offline and on the live model with invented data, not yet on the dev store — 2026-10-19

Server-side only (no theme deploy). `qiriness-routine-settings.json` gained `questions.eye_concern_buttons` and `area_fallback`: they reach the dev store with `npm run advisor:load` (not run). Until then the eyes get the face's concern buttons (a « Rides » click still records the eye concern) and there is no hand or lip fallback. Every product the notes name is now on the dev store and in stock (queried 2026-10-19: the roller, the hand cream, the lip balm, the body cream, milk and oil, the Éclat Parfait serum and cream).

1. **The offer waits.** **Check:** on a product page, « Je suis un homme de 30 ans et je n'ai jamais utilisé de soins visage. Par quoi commencer ? » → the concern question and its buttons, no « Souhaitez-vous que je vous construise une routine personnalisée ? » under it; a button → products, then the offer.
2. **No offer after a referral or nothing.** **Check:** the mole (note 15), the acne treatment (16), the allergy (17), the burn (18), spots on the hands (7) → no offer, and no card on 15, 16, 18.
3. **Concern buttons.** **Check:** « Est-ce que je peux utiliser ma crème visage sur mes mains ? » and the masks question (12) → no concern buttons.
4. **Hands, lips, body.** **Check:** « mains très sèches » → the Caresse Mains Velours cream first; « lèvres sèches » → Lip Beauty; « peau du corps très sèche » and « coudes et genoux… rituel » → Body Wrap, Lait Qi, shower oil, and no skin-type question, no offer.
5. **Eyes.** **Check (after `advisor:load`):** « contour des yeux » → Cernes · Poches · Rides du contour des yeux · Déshydratation; « Rides du contour des yeux » → eye creams only. « poches sous les yeux » → the Sérum Élixir Regard Éclat, the roller only after it (2026-10-19: the roller is an « Accessoire »).
6. **Routine cards, ticked first (2026-10-19).** **Check (after `advisor:load` and `shopify app deploy`):** a day routine shows four cards, only the serum and the cream ticked, the other two greyed; ticking one ungreys it and the total follows. « Compléter ma routine » adds the evening's eye serum and cream; untick the morning eye cream and the evening's card stops saying « déjà dans votre routine du matin ». « Oui, ajouter » in the chat adds the two ticked products only.
7. **Marks.** **Check:** « marques laissées par d'anciens boutons » → the Éclat Parfait serum, lotion and cream.
8. **Contact.** **Check:** « je veux parler à une vraie personne » never says the chat is passed on; « livré mais pas reçu » and « produit différent » end with « N'oubliez pas d'indiquer votre numéro de commande dans le formulaire. »
9. **English.** **Check:** 1, 4 and 8 in English.
10. **Range policy (2026-10-20).** **Check (after main deploys):** « Parle-moi de la gamme Temps Sublime » and « What is the difference between Temps Sublime and Exception? » → answered from « Gamme Qiriness »; « mon colis est perdu » → still customer service, not the lost-parcel policy. In Agent setup → Policies, « Chat boutique » is on for Gamme Qiriness and saves.


**Open, the owner's to-do list:**
- **Brand knowledge** (note 13: EOS Complex®, « ce qui différencie Qiriness »). Owner's proposal: a Brand History policy and FAQs in the database that the advisor can call on. What exists: the email side already retrieves `brand_story` (`agent/src/retrieval/retrieval-rules.mjs`); the storefront excludes it (`knowledge-repository.mjs`, `faq-matcher.mjs`), and its matcher drops answers over 1,800 characters. No EOS Complex® text was found in the repo; check the database's brand articles. Until then the advisor answers from `company_description` only. 2026-10-20: a policy switched on for the chat (« Chat boutique ») now reaches it, by key and purpose; « Notre Marque » (`marque_qiriness`) exists, inactive and empty.
- **A body routine** (note 9: « perhaps we should add a body specific routine »). Today the body, hands, lips and feet get up to three products for the need, no routine.
- **For the sheet:** the deodorant (`deodorant-anti-transpirant-48h-…`, Corps, Autre) has « Déshydratation » as its main concern, so a « peau du corps déshydratée » shows it third; the LED mask (Électrocosmétique) is never advised for marks (it fills no step), if the owner wants it there.

## 61. The routine cards: tested offline, not yet in the widget — 2026-10-18

After the widget redeploy (knowledge v5 and the dev sync are done).

1. **Wide panel.** **Check:** « Construire ma routine » → the panel widens at the first question; the header button collapses it and it stays collapsed for the rest of the routine; on a phone, no button.
2. **Both moments.** **Check:** Rides · Sèche · 35–44 · « Routine du jour » → « Le matin » included, « Le soir » greyed; its cleanser / lotion / serum say « Déjà dans votre routine du matin »; « Compléter ma routine » un-greys it and the total adds only the night products; « Retirer de ma routine » undoes it.
3. **Cards.** **Check:** each card shows its stage, image, name, size, price and stars; « Pourquoi pour vous ? » starts with « Peau sèche / très sèche · Rides » where it applies; « Lire la suite » opens it; the three sections fold open.
4. **Inclus and the minimum.** **Check:** untick until 2 products remain → no saving, « La remise routine s'applique dès 3 soins »; add → the cart has the 2 products and no MAROUTINE20. With 3 or more → crossed-out total, « Économie », and MAROUTINE20 in the cart.
5. **The banner.** **Check:** the banner says « CODE : MAROUTINE20 » and « −20 % appliqué automatiquement au panier dès 2 soins quand vous ajoutez vos produits. » (superseded 2026-12-12; it used to hide the code), with an « Ajouter ma routine » button. The button adds the routine as the footer button does and then reads « Dans votre panier » (EN: "Add my routine" / "In your cart").
6. **Page reload.** **Check:** the choices (unticked, completed) survive a page change.
7. **English.** **Check:** « Morning » / « Evening », « Complete my routine », « Why for you? ».
8. **No model text, then the cart question.** **Check:** above the cards only « Voici votre routine personnalisée, matin et soir. »; below, « Souhaitez-vous que j'ajoute cette routine à votre panier ? … ». Untick one product, click « Oui, ajouter avec la remise » → the cart has the included products only; the treat follows. « Je cherche encore » → the treat, nothing added.
9. **Re-adding.** **Check:** add the routine, empty the cart, click the button again → the products are back; click again with the cart full → « Ces soins sont déjà dans votre panier. », no duplicates; untick / « Compléter ma routine » still work after an add.
10. **Size chosen.** **Check:** a routine with « Crème Hydratante Aloe Vera B3 Caresse Source d'Eau » (or the Rétinol cream), skin « Normale » → the card says « Normale 50 ml » and that variant goes in the cart; skin « Sèche » → « Riche 50 ml ».
11. **Starting over.** **Check:** after a routine, type « je voudrais refaire ma routine » → « Quelle est votre préoccupation principale ? » with its buttons, no routine; same in English with "redo my routine".
12. **Layout.** **Check:** wide panel: our bubbles stay left, theirs right, neither crosses the middle; « Nouvelle conversation » (pencil icon) clears the chat and narrows the panel.
13. **Petit plaisir.** **Check:** after several routines (Rides, Imperfections, Cernes), the treat is always a mask, a sheet mask or a kit; never a patch, the gua sha or the sauna.
14. **Another concern.** **Check:** Déshydratation · Grasse, ask for « un sérum », then type « je cherche un produit pour les rides » → a Temps Sublime product (the Élixir serum, the Light cream beside it), not « je ne trouve pas de sérum adapté »; « ma préoccupation, ce sont mes rides » the same.
15. **Restart after a care type.** **Check:** after 14, « refaire ma routine », answer the four questions → the routine cards, not « quel type de soin souhaitez-vous privilégier ? ».
16. **« Je cherche encore ».** **Check:** under the routine cards, click « Je cherche encore » (then, in a new chat, type "I'm still looking") → « Très bien, prenez votre temps. » and the petit plaisir only; no paragraph, no product cards.
17. **Cards, wide.** **Check:** wide panel, a reply with 2–3 product cards (« un sérum pour les rides ») → the cards spread across the panel, the text above stays left; narrow panel unchanged.
18. **Concern switch.** **Check:** « mes cernes » → « que dois-je faire pour des rides » → a Temps Sublime product (not an eye cream); « comment enlever mes taches » → « un serum » → the Éclat Parfait spot serum. EN: "what can I do about wrinkles", "how do I get rid of dark spots" the same.
19. **Card images.** **Check:** product cards in the chat show the product photo, not the beige placeholder.
20. **Routine banner.** **Check:** a fresh visit (private window) → after about a second a dark bar slides up across the bottom: « Construisez votre routine personnalisée et profitez d'une offre exclusive » and « Construire ma routine »; the launcher sits above it. The button opens the chat on « Quelle est votre préoccupation principale ? »; reload → no banner. Another private window: × → gone, still gone on the next page. English storefront: English text. Phone: text over a full-width button, × top right.
21. **Comparison.** **Check:** « Comparer des soins » → « la crème contour des yeux Temps Sublime et la crème Regard d'Exception » → the two eye creams compared, no « laquelle ? »; « la Caresse Temps Sublime Riche et la Light » → both; « la crème Temps Sublime et la crème Regard d'Exception » → « laquelle ? » with no routine offer under it.
22. **Treat sentence.** **Check:** a routine for « Imperfections » → « Je cherche encore » → « Et pour un moment de douceur, parfait pour atténuer vos imperfections, ce petit plaisir pourrait vous plaire : ». English: "…perfect for easing your blemishes…".
23. **Card links.** **Check:** a product card: the name and the image open the product page; a round magnifier in the top right corner does too; no « Découvrir ».
24. **Spots.** **Check:** « est-ce que vous avez un sérum pour les taches » (the spot serum out of stock) → it says the serum is out of stock for now and offers an Éclat Parfait product for spots. After a routine for wrinkles: « je veux une crème pour les taches » → the Caresse Éclat Parfait cream. EN: "I want a cream for dark spots" the same.
25. **Comparison answered.** **Check:** « Comparer des soins » → « comment choisir entre la gamme temps sublime et la gamme exception » → « les sérums » → the options are told apart (the booster by its full name) → pick one → the two serums compared, no second « lequel ? », no routine offer under a question.
26. **No routine by mistake.** **Check:** finish a routine, then "what spa treatments would you recommend" → an answer about spa treatments, no routine cards. Then « pouvez-vous me refaire un rituel complet » → « Quelle est votre préoccupation principale ? ».
27. **Routine words.** **Check:** a new chat, "I'd like a skincare ritual" → "What is your main concern?"; « je veux une routine » → « Quelle est votre préoccupation principale ? »; "my routine is a cleanser and a cream" → no questionnaire.

## 60. The routine reply, its treat and the routine discount: tested offline, not yet in the widget — 2026-10-17

After `npm run advisor:load` and the widget redeploy.

1. **No prices.** **Check:** the day / night buttons read « Routine du jour », « Routine de nuit », « Jour et nuit »; the routine reply names no price or total.
2. **Stages and reasons.** **Check:** each step introduced by its stage (« Préparer », « Activer »…); the reasons name the skin type and the concern, never the age or « tranche d'âge ».
3. **The treat.** **Check:** anti-age dry skin: no Flash Patch; the treat names one of their concerns. Eye routine: an eye treat or none.
4. **The discount.** **Check:** after a finished routine, « Ajouter la routine au panier avec la remise » adds the products and MAROUTINE20 shows in the cart, with any code already there kept; « Oui, ajouter avec la remise » does the same. A single product's « Oui, ajouter » adds no code. « Où est le code de la routine ? » → « appliquée directement à votre panier », no code named; « le code MAROUTINE20 marche ? » → named back.
5. **English.** **Check:** « Yes, add it with the discount », « Add the routine to my cart with the discount ».

## 59. The eye routine, button questions without the model, advisor_routines: applied and loaded, not yet in the widget — 2026-10-17

Migration 98 is applied and knowledge version 3 is loaded. Before checking: redeploy the widget (`cd storefront-app && shopify app dev`): « Ajouter la routine au panier »'s routine beacon is in the new widget only. The dev store needs the eye products (the Éclat Parfait lotion, gold patches, Élixir Regard Éclat, the three eye creams, the biphase remover).

1. **Six buttons, no model.** **Check:** « Construire ma routine » → the six main concerns; each button answer's reply is the settings' sentence and `trace.model_skipped = builder_question` on the assistant row, `model` tokens null.
2. **The eye routine.** **Check:** « Cernes et poches » → « Avez-vous une autre préoccupation autour des yeux ? » (3 buttons) → age → moment. 45+, « Rides ou ridules », day: Lotion Tonique Hydratante Éclat Parfait, gold patches, Élixir Regard Éclat, Regard d'Exception. 25–34, « Taches »: the cream is Caresse Regard Énergie.
3. **Age always asked.** **Check:** « Déshydratation » → skin type (no « Je ne sais pas ») → age → moment.
4. **The routine kept.** **Check:** after the routine, one `advisor_routines` row with the answers and products and no session; « Ajouter la routine au panier » (or « Oui, ajouter ») sets `added_to_cart_at` once.
5. **English.** **Check:** the same flow in English (labels and sentences from the settings).

## 58. The day / night routine: tested on the real sheet and catalogue offline, not yet in the widget — 2026-10-16

Knowledge version 2 is loaded. **The dev store has 2 of the 30 products the routines use** (the Temps Sublime night cream, the Éclat Parfait serum): add the cleansers, lotions, make-up removers, serums, eye care and creams first (`npm run dev-store:sync`), then restart `cd storefront-app && shopify app dev`. Until then the skin type and age questions are skipped (they change nothing) and a routine is one product.

1. **The questions.** **Check:** « Construire ma routine » → the main concern (5 buttons), the skin type (with « Sensible »), the age for « Rides » / « Premières rides » only, then « Routine du jour / de nuit / Jour et nuit » with a price each. « J'ai 32 ans » is not asked again.
2. **The day routine.** **Check:** anti-age, dry, 35–44, day: four cards in order (lotion, Temps Sublime serum, Temps Sublime eye cream, rich cream); `trace.advice.steps` slots `day_1`…`day_4`.
3. **Day and night.** **Check:** the same with « Jour et nuit »: six cards; the reply presents the morning then the evening and says the lotion and the eye cream are used in the evening too.
4. **The ranges by age.** **Check:** under 25 Active Énergie, 45+ Exception with « Regard d'Exception »; hydration gets the « Sérum Élixir Regard Éclat » for the eyes.
5. **Sensitive skin.** **Check:** « Sensible » gives the « Pain Nettoyant Visage Doux » in the day; no « Déconseillé » product.
6. **English.** **Check:** the same flow in English: the labels « Under 25 », « Day routine »…; « I'm 52, wrinkles, I want a night routine » asks only the skin type, then gives the night routine with Exception.

## 57. The first dev-store test's fixes and the live spreadsheet: tested offline, not yet in the widget — 2026-10-16

From the owner's notes (`data/advisor/qiriness-advisor-conversation-notes-v1.xlsx`). Restart `cd storefront-app && shopify app dev` first (code and `.env.local` changed). The dev store has 12 live products (no cleanser, no anti-age serum), so the routines are thinner than on the real catalogue.

1. **The cart question lives one turn.** **Check:** get « Souhaitez-vous que j'ajoute … ? », answer something else, then « oui » to a later question: nothing is added (`trace.model_skipped` is not `cart_add`).
2. **« est-elle … ? ».** **Check:** ask about the hand cream, then « est-elle recommandée pour les peaux sensibles ? »: no Crème Nuit card; the reply uses the hand cream's sheet values (« Adapté »).
3. **Cards.** **Check:** a product shown once is not shown again on a later reply, nor once in the cart, nor on an offer answer; « montrez-la-moi » shows it; a routine shows all its cards.
4. **The LED mask's FAQ.** **Check:** « mon masque ne se recharge pas » and « combien de séances ? » are answered from its FAQ (3 to 4 sessions of 10 minutes); `trace.tools` has `get_product_policy` with `source: focus`. No 【placeholder】 in the reply (they are still unfilled in the FAQ).
5. **Order status.** **Check:** « J'ai une question sur ma commande 7183 » gets its status (not shipped, within the dispatch time) with the contact form; one `data_access_events` row.
6. **The foundation engine on the dev store.** **Check:** `trace.advice.playbook` is a foundation letter (B, E…), not `face_…`; imperfections with « Nettoyant et crème », « Une routine essentielle » gets the Flash Patch®; « trop cher » after a product gets a cheaper one, a coffret or a generic one before a treat; the reply says when it is generic.
7. **English.** Never tried by the owner: the same turns in English.

## 56. Adding to the cart from the advisor: built, never clicked in a browser — 2026-10-13

Needs the dev store (Supabase back) and `shopify app dev` restarted.

1. **The routine button.** **Check:** build a routine; « Ajouter la routine au panier » adds every single-size product in one go, the cart count updates (or the next page shows them), the button reads « Ajouté au panier », and `advisory_events` has one `added_to_cart` per product. A product with several sizes is named under the button and not added.
2. **The question.** **Check:** after the routine, « Souhaitez-vous que j'ajoute cette routine à votre panier ? »; « Oui, ajouter » adds them and shows « C'est dans votre panier. »; reloading the page adds nothing a second time. « Je cherche encore » adds nothing and the treat follows.
3. **A single product.** **Check:** after the routine offer has been answered, a product answer asks « …l'ajoute à votre panier ? » once for that product; a typed « oui, ajoutez-le » adds it.
4. **A slow reply (2026-10-14).** **Check:** a routine request shows the dots, then « Je regarde ça pour vous… » after about 1.5 s, and the reply replaces it; « Où en est ma commande 1004 ? » shows « Je vérifie votre commande… »; « Oui, ajouter » shows nothing (it is instant); the same in English. While there: does the app proxy pass a streamed response through (a test route sending text in chunks: do they arrive one by one)? That decides streaming.

## 55. Order status by number, the contact form link, the routine builder skill: live model on invented orders only — 2026-10-13

Needs Supabase back, `STOREFRONT_CHAT_ORDER_STATUS=on` and `shopify app dev` restarted.

1. **A real order.** **Check:** `npm run storefront:chat -- --message "Où en est ma commande #<a recent online-store order>"`. The reply gives its status; `trace.tools` shows `get_order_status` with a status and no number; one `data_access_events` row with `action = order_status_read` and no number in it. A marketplace order's number answers « introuvable ».
2. **The timings match reality.** **Check:** for an order shipped within the delivery time and one past it, the reply says on its way / late, against the shop's `france_delivery_days`.
3. **The link.** **Check (dev store):** the « Formulaire de contact » link under the order answer opens the shop's contact page, in English on the English storefront.
4. **The skill.** **Check:** « aidez-moi à construire toute ma routine » opens the builder (trace `skill_opened` or builder mode from the first turn); outside it a concern gets one product and the offer.

## 54. The routine builder flow and « Ajouter au panier »: live-model runs on invented data only — 2026-10-13

`npm run advisor:try-flow` (the real agent and model on `data/advisor/sample/`, FR and EN) as intended after three runs; 345 tests. Needs Supabase back and `shopify app dev` restarted (the widget changed).

1. **The second bubble.** **Check (dev store):** ask about a product. The reply is followed by its own bubble « Souhaitez-vous que je vous construise une routine personnalisée ? » with two buttons; only that bubble's buttons are live. Reload the page: both bubbles are still there.
2. **Typed answers.** **Check:** answer « oui » by typing: the builder asks the concern with its buttons. In a new conversation, « non merci »: one treat card, and no second offer later.
3. **« Ajouter au panier ».** **Check:** on a card with one size, click it. The cart count updates (or the cart shows the item on the next page), the button reads « Ajouté au panier », and `advisory_events` has an `added_to_cart` row for that product. A product with several sizes shows no button.
4. **Signed in.** **Check:** with purchase history on and a test customer with orders, in the builder after the concern: one code-written question with three buttons, and « Il m'en reste peu » shows the card, then the routine includes the product.

## 53. Purchase history, Phases 2–3 (their products fill the routine; running low): proven on invented data only — 2026-10-13

19 tests on `data/advisor/sample/` under the real playbooks, and the live model on the sample set (FR and EN, now `npm run advisor:try-flow`) as intended on 2026-10-13. Check 1 done the same day (42 sizes, identical to the spreadsheet). Needs Qiriness's filled knowledge rows, the importer, and the service passing `productKnowledge` / `repurchaseIntervals`.

1. **The real file.** **Check:** `npm run advisor:repurchase` writes `data/advisor/repurchase/qiriness.myshopify.com.json` with about 42 product sizes, matching the figures in the spreadsheet's grey columns.
2. **Step filling on the real catalogue.** **Check:** as a signed-in customer, « Construire ma routine autour » on a cream, then « J'ai la peau sèche » with a complete routine: the reply keeps their cream and recommends the other steps; `trace.advice.steps` has no cream.
3. **A real kit.** **Check:** once « Contenu du coffret » is filled for a coffret, « Construire ma routine autour » on it skips the steps of its contents.
4. **Running low.** **Check:** with knowledge loaded, a customer whose daily cream was bought past its interval sees one « il vous en reste ? » and never « vous n'en avez plus ».

## 52. Purchase history, Phases 0–1 (who is asking, what they bought): unit- and agent-tested, never run with a signed-in customer — 2026-10-13

12 unit tests; nothing has gone through the route or the widget. Needs Supabase back (2026-10-15) and `STOREFRONT_CHAT_PURCHASE_HISTORY=on` in `.env.local`.

1. **Off means anonymous.** **Check:** with the setting unset, `npm run storefront:chat -- --customer 7001 --message "Bonjour"`. The assistant row's `context` has no `identity`.
2. **On binds the session.** **Check:** with it on, the same call; the assistant row carries a 32-hex `context.identity`, and nowhere does the row hold `7001`. Repeat with `--session <uuid>` and `--customer 7001`: the same session continues.
3. **Someone else starts afresh.** **Check:** `--session <that uuid> --customer 7002`, then the same without `--customer`. Each returns a different `sessionId`, and the first session's rows are unchanged.
4. **The widget.** **Check (dev store):** chat while signed in, sign out in the same tab, reopen the advisor. The old bubbles are gone. Sign in again: a new conversation starts (the server holds the old one; the tab does not).
5. ~~**Theme Check** passes on `advisor-embed.liquid` (the new `viewer` line).~~ Done 2026-10-13: `shopify theme check` on the extension, 3 files, no offences.
6. **Phase 1, a real summary.** **Check:** with the setting on, sign the request as a customer who has orders on the synced shop (`--customer <their numeric id>`) and say « J'ai la peau sèche ». `trace.purchases` is `status: read` with a product count, and holds no product name. One `data_access_events` row appears, with `action = purchase_summary_read` and `actor_id = storefront-advisor`. A second turn within 10 minutes adds no row.
7. **The question** (now inside the builder, VALIDATION_LOG 54 check 4). **Check:** after the concern, one question about their latest paid purchase, with three buttons. « Construire ma routine autour » records `context.advisor.purchases.around`, and the next reply does not suggest replacing it. A Wrap that came free is never asked about.
8. **Not read when not needed.** **Check:** « Livrez-vous en Belgique ? » as the same customer shows `trace.purchases.status = not_needed` and adds no `data_access_events` row.

## 51. The lexicon's model backup: measured on stored messages, not yet seen in the widget — 2026-10-12

Offline and live readings, 2026-10-12: 7 of 172 stored messages pass the gate; 8 of 8 live readings correct in 0.9–1.8 s.

1. **Unknown words.** **Check (on the store):** « My face feels like sandpaper ». The trace shows `advice.reader` with `reason: unexplained_words` (or `nothing_read`), `status: read`, `added` including `primary_concern`. The advice is a dryness/hydration routine.
2. **No extra call when the lexicon reads it all.** **Check:** « J'ai la peau sèche et déshydratée ». `advice.reader.reason` is `fully_read`, with no `status`. One entry in `trace.calls`.
3. **Latency.** **Check:** over a few reader turns, `advice.reader.ms` stays under 2.5 s; a `failed` status still gets a normal reply.
4. **Not on other topics.** **Check:** « Où est ma commande ? » and « Do you have any discount codes? » show `reason: other_topic` or `not_a_consultation`.

## 50. Storefront advisor in English: offline-proven, not yet seen in the widget — 2026-10-12

Offline, 2026-10-12, on the live catalogue: `eval:resolution` 123/123 (en 52/52), `eval:advisory` 45/47 (en 24/24 language-wise), unit pairs for routing and shopping. The model and the widget have not seen it.

1. **Routine builder in English.** **Check (on the store):** « Can we build a full routine together? ». One question with **English** chips (Dehydration / Dark spots / …). Clicking through ends in a routine; the events show `routine_builder_started` then `routine_builder_completed`.
2. **English on the French store.** **Check:** with the widget in French, type « I have dry skin and fine lines ». The reply is in English, the chips (if any) are English, and `trace.advice.status` is `recommended`.
3. **One-word answers keep the conversation's language.** **Check:** after an English question, answer a chip question by typing « Tache » or « Dry ». The chips that follow stay in English.
4. **English FAQ question.** **Check:** « Do I need an account to order? ». The trace shows `search_faqs` called with a French query, and the answer comes from the account FAQ.
5. **English product names.** **Check:** « the Temps Sublime night cream » → the night cream card; « do you have hand masks? » → a search, not a single product.
6. **Voile Source d'Eau left the moisturiser collections.** **Check (Qiriness):** is that deliberate? If not, put it back in « Crèmes hydratantes » (or another moisturiser collection: `cremes-de-jour`, `cremes-hydratantes`, `creme-de-nuit`, `soins-hydratants`). `npm run eval:advisory` then passes 47/47. If yes, update the two cases expecting it for combination skin.

## 49. Social posts: insights backfill and manual tags — unit-tested, not yet synced — 2026-10-08

1. **Apply migration 81.** **Done 2026-10-08:** `insights_at` exists and is null on all 60 posts, and both tag tables exist. A live round-trip passed: a duplicate name in another case was refused, a re-link was idempotent, and deleting a tag cascaded.
2. **Backfill.** **Check:** deploy the worker, then run Sync now on Meta (Settings → Integrations). Then run `select a.kind, count(*), count(p.views), count(p.insights_at) from social_posts p join social_accounts a on a.id = p.account_id group by 1`.
   - **Instagram:** `views` filled on most of the 29 posts. A post left null with `insights_at` set is one Meta cannot answer.
   - **Facebook:** engagement filled on all 31 posts. `views` stays null while `read_insights` is not granted: the sync log shows `facebook:post_media_view (permission refused)`, and `insights_at` stays null so the posts are retried once it is granted.
3. **Tags in the panel.** **Check:** on Social media → Instagram → Posts, create a tag from « + », apply it to two posts and filter by it. Reload: the tag is still on both posts. Delete it: it disappears from both.

## 48. Storefront advice (profile, playbooks, routine builder): offline-proven, not yet on the dev store — 2026-10-07

Offline, 2026-10-07: `npm run eval:advisory` on the live catalogue gives 21/21 cases, and 0 rule violations across 3,936 profiles. The checks below need the migration, the load and a live model.

1. **Apply migration 80.** **Done 2026-10-07.** **Check:** the 4 tables and `advisory_events_purge` exist, and `80_advisor.test.mjs` passes.
2. **Load the config.** **Done 2026-10-07:** 11 playbooks and 100 mapping entries loaded, every reference resolving; `eval:advisory -- --from-db` gives 21/21 and 0 violations. **Check:** `npm run advisor:load -- --dry-run` reports every reference resolving, then `npm run advisor:load` loads it. A read-back gives 11 `advisor_playbooks` rows, and `npm run eval:advisory -- --from-db` passes too.
3. **Qiriness review of the interpretations.** **Check:** Qiriness confirms or corrects the `_added` keys in `data/advisor/qiriness.json`:
   - the men's routes' concerns and targeted slot;
   - `distinguish_by`;
   - the slot → collection mapping.
   - It also says whether eye routes should prefer a range: none was given, so eye products rank by concern alone.
4. **Free text.** **Signed requests to a local server, 2026-10-07, on the 12-product dev catalogue:** one call, Caresse Temps Sublime night cream (the dev catalogue has no Active Énergie product). The first attempt recommended the anti-spot serum for first wrinkles, so treatment steps now require a concern match (`concern_required`). **Check (on the store):** on the dev store, « J'ai la peau sèche et je commence à avoir des rides ». One model call (`trace.advice.status: recommended`, playbook `face_radiance_energy`), an Active Énergie product as a card, and no question.
5. **Ambiguity.** **Signed requests, 2026-10-07:** « J'ai des rides » → one question with 4 chips; the chip « Signes de l'âge globaux » → Temps Sublime. **Check (on the store):** « J'ai des rides ». One question with chips (Perte de fermeté / Signes de l'âge globaux / …). Click one: the profile shows `source: quick_choice`, and the reply recommends from that playbook.
6. **Routine builder.** **Signed requests, 2026-10-07:** intro sentence + concern chips; the free-text answer « rides marquées, peau mixte » set both fields (skin type never asked); recommended at turn 4. **Check (on the store):** « Construire ma routine ». The reply says a few questions will help, then asks the concern with chips. About 3 to 5 turns lead to a routine. Each chip question is new. The events show `routine_builder_started`, then `routine_builder_completed`.
7. **Men.** **Check:** « une crème pour homme, peau sèche et déshydratée » → only men's products. The same question without « homme » → no men's product.
8. **Events.** **Signed requests, 2026-10-07:** started / builder started / fields collected (with source) / questions / considered / recommended / builder completed, all present for the session. The first run dropped the step reason codes from the payload, and every profile field said turn 0: both fixed. Card clicks not yet seen. **Check:** `select event_type, count(*) from advisory_events group by 1` after the above runs: the turn events are present, a card click gives `product_clicked`, and no payload holds customer words.
9. **Dev catalogue bridge.** **Check:** with `STOREFRONT_CHAT_CATALOGUE_SHOP_DOMAIN` set, the advice cards are dev-store products (dev ids and links).

## 47. Shopify discount rules in the advisor: unit-tested, not yet on the dev store — 2026-10-06

1. **Re-sync.** **Done 2026-10-06, passed:** 16/16 products carry `compare_at_price` (12 on sale), and TEST02 is synced (spend 65 € on 7 products → Eau Qi). The solver run offline on the synced data: cream + Eau Qi → TEST02 −37,80 €, free delivery missed by 1,05 €; cream alone → September Rose, 48,26 €; 2 sérums + 2 kits → both 2-for-1 offers; the evaluator gives September Rose `line_already_discounted` by TEST02. **Check (as written):** `npm run dev-store:sync`.
2. **Buy X Get Y lock.** **Check:** cart = Caresse Temps Sublime night cream + Eau Qi, with TEST02 applied. Ask « pourquoi September Rose ne s'applique pas sur la crème ? ». The reply says the cream is part of TEST02 (`line_already_discounted`, `blocked_by: TEST02`).
3. **Best combination.** **Check:** cart = the cream alone, ask « et si j'ajoute l'Eau Qi ? ». `simulate_offers` in the trace; the reply says TEST02 would apply (Eau Qi free, 37,80 €) instead of September Rose. Then add the Eau Qi for real: `matches_current_cart: true`. If it is false, Shopify chose differently, and the solver is wrong for that case.
4. **Minimums by class.** **Check:** an order code with a minimum between the cart's subtotal before and after September Rose: the reply says it is not reached, with the missing amount (`measured_on: order_minimum_before_and_after_product_discounts`).
5. **Sale price.** **Check:** give a dev product a compare-at price above its price, re-sync, ask about it. The reply says it is already on sale, and that offers are calculated on the sale price.

## 46. Storefront shopping: deterministic checks passed, dev-store replies pending — 2026-10-06

- **Language/topic regression, 2026-10-06:** reproduced the owner's English →
  “France” language-memory and country-topic gaps before fixing them. Language is
  now recorded in existing assistant context JSON; neutral answers inherit it and
  country-only replies continue the immediate delivery topic. Five added tests
  cover persistence, neutral languages, topic changes and customer-facing wording.
  Replay the reported conversation on the dev widget, including an explicit language
  switch and an older session without language metadata. Live generated replies
  remain to verify. Public Qiriness offers now have a separate preview path for an
  allow-listed unsynced dev shop; stock/eligibility remain signed-shop-only.
  A sixth regression verifies explicit free-shipping offer-term retrieval and its
  country follow-up, with no cost calculation or cart eligibility assertion.
  Four additional regressions cover preview isolation, its reader's public filters,
  source failures and the combined English country-follow-up/public-offer path.
  The live read-only preview check found 11 active public non-shipping offers and
  one active free-shipping offer for the dev preview. No codes, customer data or
  writes were emitted. Generated widget replies remain unreviewed.
  Final checks passed: 246 relevant tests, web TypeScript, lint and
  `git diff --check`, including language-preserving private-code redaction.

- **Completed:** French deterministic cart/promotion expectations plus stock,
  visibility, cache, ID-scoping and injected agent/tool tests. 230 relevant tests,
  web TypeScript and lint passed. No storage migration or database writes.
- **Live read-only inventory:** production shop has 119 product rows, 124 variants
  with quantity data, 23 public promotion rows (12 ACTIVE) and 35 synced collections.
  Product sync timestamps span October 1–6. `inspect:storefront-shopping` prints
  counts/timestamps only, no codes or customer/order data.
- **Dev-shop prerequisite:** the signed dev shop has no synced shopping source
  (`shop_not_synced`). Cart totals and bounded product/variant labels can still be
  observed, with `cart_observation` provenance. Stock and promotion
  eligibility must remain unavailable; production stock/eligibility must not be
  substituted. General public Qiriness offers can be shown as a separate preview,
  with no current-store applicability promise.
  Populate that shop through the existing development sync before checking its
  authoritative stock/promotions; no sync was run in this task.
- **Open widget checks:** use empty/one/multiple-product carts; applied automatic
  offer; public valid, unknown and expired codes; unmet minimum, excluded product,
  eligible collection, incompatible stacking, already-applied and simultaneous
  offers. Compare deterministic results before judging generated French wording.
  Verify cart changes are reflected on the next message and no cart mutation occurs.
- **Open stock checks:** select different variants and request two units, including
  duplicate cart lines. Verify unknown/stale inventory is withheld and replies show
  the sync timestamp. These quantities do not prove live checkout availability.
- **Open privacy/performance checks:** inspect the browser request and assistant
  trace: no cart token, notes, properties, identity, private codes or raw cart labels;
  no persisted cart payload. Test a private code already applied/typed/history and
  ensure it is not repeated. Payment FAQ should cause no cart GET/database shopping
  reads after the small helper asset loads. Verify timeout behavior and total latency.
- No generated live-model replies, widget transport review or theme deployment
  completed for this layer. These checks remain open.
- **Cart visibility regression, 2026-10-06:** reproduced the owner's two messages
  with the real browser whitelist → request parser → agent opening prompt and an
  unsynced shop. Both failed on missing names before the fix. Five regressions now
  cover those messages, implicit cart-page suitability, bounded labels and no
  fabricated identity/stock/eligibility. Refresh the dev widget and verify its
  real replies name the visible items; generated widget replies remain unreviewed.
  After the fix, 235 relevant tests, web TypeScript and lint passed.

## 45. Storefront policy/FAQ replies: retrieval proven, widget review pending — 2026-10-06

- **Completed:** live inventory of active policy keys, parameter references and
  approved FAQ/product links. `npm run eval:storefront-knowledge`: 15/15 read-only
  retrieval checks passed; warm medians 0.59 ms initially and 3.03 ms during parallel
  checks. 170 relevant unit and
  integration tests, TypeScript and lint passed. No model calls or database writes
  in the live evaluation.
- **Open check:** on the dev storefront, ask delivery timing/costs with France and
  Belgium, payment installments, opened-product returns, refunds, cancellation,
  promotion stacking, account FAQ variations/typos and an ambiguous follow-up.
  Verify facts, conditions, source selection and total reply latency from traces.
  The shipping threshold must remain conditional; no current offer may be inferred.
- **Open product check:** ask morning/evening use for a product with explicit
  catalogue instructions and verify no product-guidance read. Ask the resolved LED
  mask's warranty/precautions and verify only its approved guidance is retrieved.
  Test an explicit different product while viewing a product page and a mixed
  product/return question. Verify missing guidance leads to an honest limitation.
- **Open freshness check:** edit/deactivate a source and verify it stops being used
  within the five-minute cache boundary; source-read failures must not extend it.
- **Source gaps, not implementation assumptions:** no current company privacy
  policy, no fixed shipping-price parameter, and oversized FAQ sections withheld
  without truncation. Review source content separately if those answers are needed.

## 45. Dev store synced as a development shop — built, not yet run — 2026-10-06

1. **Scopes.** **Check:** `shopify app deploy` from `storefront-app/`, approve in the dev store admin, then `npm run dev-store:sync -- --dry-run` lists the dev products and discounts. **Done 2026-10-06:** 16 products, 6 discounts and 3 collections read. The collections dry run fails on a never-synced shop (no shop row in a dry run); the real run works.
2. **Sync.** **Done 2026-10-06, passed:** development row; 16 / 6 / 3 under it; production unchanged. **Check (as written):** `npm run dev-store:sync`. A `shops` row for the dev store with `environment = development`; its products, promotions and collections under that `shop_id`; the production counts unchanged (119 products, 331 promotions).
3. **The advisor reads it.** **Check:** with `STOREFRONT_CHAT_CATALOGUE_SHOP_DOMAIN` set and `shopify app dev` restarted, add a dev product to the cart and ask « suis-je éligible à une offre ? ». The reply evaluates the dev store's own automatic discount against the cart, and the trace shows `evaluate_promotions_for_cart` without `shop_not_synced`.
4. **Removal.** **Check:** `npm run dev-store:remove` shows the counts; `--yes` removes them, and production is untouched.

## 44. Range collections: built, migration applied, none marked yet — 2026-10-06

1. **Mark and sync.** **Check:** in Agent setup → « What we can advise on », set « Gamme » on Temps Sublime, Source d'Eau, Active Énergie and Exception, switch each on, then « Sync from Shopify ». Each should show its product count (11 / 6 / 5 / 4 last measured, possibly stale).
2. **The resolver reads them.** **Check:** `npm run eval:resolution -- --all` shows the two range cases with `source: collection`. A storefront « toute la gamme Temps Sublime » lists the collection's products, not the title guess.
3. **Support unchanged.** **Check:** rehearse a support ticket asking « un sérum anti-âge » in /agent-test, before and after marking the ranges. The recommendation does not change.

## 43. Storefront advisor: product resolution, 71/71 offline, not yet on the store — 2026-10-06

1. **Chips on the store.** **Check:** ask « le soin Source d'Eau ». The chips Crème / Coffret / Sérum appear under the reply. Click Sérum: you get the Élixir Source d'Eau card. The chips on an older reply should not be clickable.
2. **References across turns.** **Check:** get a recommendation with two or three cards, then ask « quelle est la différence entre les deux ? » and « je prends le premier ». Both resolve to the cards just shown (`context.resolution.ids` on the reply row).
3. **New wording.** **Check:** collect 30 real product mentions from support mail (`ticket_messages`, customer words only) and add them to `resolution-cases.mjs`. Re-run `npm run eval:resolution`. Any silent wrong pick is a fix before a later tool depends on resolution.
4. **After a product sync.** **Check:** when a product is added or renamed, `eval:resolution` still passes, and the derived synonyms (printed at the top of the run) still read sensibly.

## 42. Storefront advisor, Phase 3: product tools tested by signed requests, not yet on the store — 2026-10-05

1. **On the store.** **Check:** restart `shopify app dev`, then ask « J'ai la peau sèche ». A card should appear, and « Découvrir » should open `/products/<handle>` on the dev store. The dev store holds only a few of the catalogue's products, so set `STOREFRONT_CHAT_PRODUCT_BASE_URL=https://qiriness.com`. « Découvrir » then opens the production product page in a new tab.
2. **On a product page.** **Check:** open a product on the dev store and ask « Est-ce que ça convient aux peaux sensibles ? ». The trace on that row should show one call and no tools.
3. **Fifty real product questions.** **Check:** ask the openings of 50 real customer product questions, then read every reply and card. Look for a product, price, ingredient or benefit that isn't in the catalogue, and for out-of-stock suggestions without an alternative.
4. **Speed on the store.** **Check:** `select context->'trace' from storefront_chat_messages where role='assistant' order by created_at desc limit 50`. Note the median and the worst total. If the worst is over 8 s, look at which call is slow.
5. **Images.** Cards show a placeholder. **Decide:** add `featuredImage` to the product sync (one GraphQL field and one column), or leave cards without images.

## 41. Storefront advisor, Phase 2: AI replies tested by signed requests, not yet on the store — 2026-10-05

1. **Through the store.** **Check:** add `STOREFRONT_CHAT_AGENT=llm` to `.env.local`, restart `shopify app dev`, and set the embed to Server. A reply that is not a Phase 1 demo sentence proves the proxy path. Rows then appear for `qiriness-dev-iifq3jdg.myshopify.com` with `model = gpt-6-luna`. **Run 2026-10-05, passed:** three store messages arrived through the app proxy for the dev store (page `index`, locale `fr`) and were answered by `gpt-6-luna`. A stalled order went to customer service, a stock question was declined (« Je ne peux pas confirmer ici la disponibilité »), and a glaucoma question went to an ophthalmologist or doctor.
2. **The app proxy's own timeout.** Not found in Shopify's docs. **Check:** note the slowest reply seen on the store. If Shopify cuts below 12 s, lower `STOREFRONT_CHAT_TIMEOUT_MS` below its limit.
3. **Fifty real-shaped questions.** **Check:** ask the advisor the openings of 50 real customer messages about products (no orders). Read each reply for an invented product, price, ingredient or result. Any one is a prompt fix before Phase 3.
4. **Tone.** **Check:** read ten French replies aloud. Declines currently open with « Je ne peux pas confirmer cela ici », which may be too stiff for the brand.

## 40. Storefront advisor, Phase 1: built, guard paths checked, never seen on a store — 2026-10-05

`docs/storefront-chatbot.md`. Nothing here touches the production store.

1. **The 200 path (migration 76 applied 2026-10-05).** **Check:** set `STOREFRONT_APP_CLIENT_SECRET` and `STOREFRONT_CHAT_ALLOWED_SHOPS`, run `npm --prefix web run dev`, then `npm run storefront:chat -- --action find_product`. Expect 200 with a session token, one demo card, one session row and two message rows. Send again with `--session <token>`: same session, `turn_count` 2. **Run 2026-10-05, passed:** both messages answered 200 on one session for `qiriness-dev-iifq3jdg.myshopify.com`, with `turn_count` 2 and four message rows (context stored, product URLs on the reply). The production shop was refused 403 and the unsigned request 401.
2. **Caps.** **Check:** with `STOREFRONT_CHAT_SESSION_TURN_CAP=2`, the third message in a session answers 429 `session_limit`.
3. **On the dev store, Demo replies.** **Check:** `shopify app dev` from `storefront-app/`, then turn the embed on. The launcher shows on every page. The panel opens and closes (Esc too), the quick actions answer, the demo card's « Découvrir » goes to `/collections/all`, history survives a page change, and on a phone width the panel is full-screen with the page behind it not scrolling.
4. **On the dev store, Server replies, through the proxy.** **Check:** with Replies = Server (during `shopify app dev`, which tunnels the proxy), the same conversation works, and rows appear with the dev store's `shop_domain`. Stop the backend: the error notice and « Réessayer » appear, and retry succeeds once the backend is back.
5. **Theme fonts.** **Check:** on the dev theme the title uses the theme's heading font (`--font-heading-family`), or the serif fallback if the theme publishes none.

## 39. Refund notice: built and unit-tested, migration applied, not switched on — 2026-10-05

DECISIONS § Refund notice. Target case: `75419781` (#6886), closed, partial refund 2026-09-25 after our 2026-09-07 reply.

1. **Apply 72.** **Done 2026-10-05**: 0 rules marked, all 130 drafts `purpose = 'reply'`.
2. **Switch it on in the dashboard:** Agent setup → Rules → `remboursement_deja_parti` → tick « Tell the customer when a refund is recorded », save, then **approve it again** (a save makes it a draft). Agent setup → Parameters → refund notice window = 60. **Check:** `select answer_key, approval_status from support_answers where notify_on is not null` returns that rule, approved.
3. **Dry-run the router** (`npm run route:once -- --dry-run`). **Check:** `75419781` prints « refund notice due … reopened from closed », and nothing else unexpected.
4. **Run it live, then draft** (`npm run draft -- --gates=notice`, after a fold). **Check:** `75419781` is `awaiting_human`, `case_current.next_actor = support` at a raised version, and a `refund_notice` draft exists at that version with the `refund_notice` hold.
5. **A person reads the draft.** **Check:** it states the amount and date, does not re-answer the customer's last message, and does not invent products. After it is sent: the case resolves, and the router records nothing more for it.

## 38. Social media: Meta and Google Ads — built against fixtures, never connected — 2026-10-05

Everything here was built from Meta's and Google's documented shapes and tested with dummy payloads. No app credentials exist, so no real token has ever been exchanged, and no real metric name has been checked. DECISIONS § Insights → « Social and paid ».

1. **Apply 70** (`npm run db:apply:migration -- supabase/migrations/70_social.sql`). **Check:**
   - six empty tables exist;
   - `mail_jobs_kind_check` accepts `sync_social`;
   - `select public.insights_paid_series('<shop>', now()::timestamp - interval '30 days', now()::timestamp, 'day')` returns no rows rather than an error.

   **Done 2026-10-05**, read back in a read-only transaction:
   - all six tables exist, with 0 rows;
   - the check reads `sync_mailbox`, `send_outbound`, `sync_social`;
   - `insights_paid_series` and `insights_social_series` return 0 rows;
   - `social_save_token` / `social_read_token` cannot be executed by `anon` or `authenticated`.
2. **Set the app credentials** (README → Social connectors) on Vercel, Render and GitHub Actions. **Check:** Connections shows Connect enabled for both providers, not « credentials are not set ».
3. **Connect Meta.** **First connect 2026-10-07:**
   - Meta Ads synced: 281 ad days, 39 campaigns, 151 campaign days.
   - Page and Instagram failed with code 10. The token carried only `pages_show_list`, `ads_read`, `business_management` and `pages_read_engagement`.
   - `/{page}/posts` also needs `pages_read_user_content`, which was missing from `META_SCOPES`; it has been added.
   - Re-check after reconnecting with the full configuration.

   **Check:**
   - the callback lands on `?connected=meta`;
   - `social_accounts` lists the Page, the Instagram account and the ad account;
   - a `sync_social` job is queued, and the worker logs `social.synced` within a few minutes.
4. **Run `npm run probe:meta`.** **Check:** every metric in `META_METRICS` reads « answered ». Any « REFUSED » is a name to change in `scripts/lib/meta-insights.mjs`, and the panel shows a dash for it until then. Expect at least Page metrics to need attention: Meta retired several in 2025.
5. **Compare three days** against Meta Business Suite and Ads Manager, by SQL on `social_account_days`, `social_posts` and `ad_days`:
   - Instagram views and interactions;
   - one Reel's views, reach and shares;
   - ad spend and impressions per day.

   **Check:** equal, or off only by Meta's late revisions inside the trailing window. Note any day-boundary offset: Meta's Page days are Pacific time.
6. **Connect Google Ads.** **Check:**
   - the Cloud project of the OAuth client has **Basic** access to the Google Ads API (Test access is refused on production accounts; there is no developer token since 2026-09-09);
   - the consent screen is « In production » (in « Testing », refresh tokens die after 7 days);
   - spend per day equals the Google Ads UI for the same dates, including a manager-account client reached through `login_customer_id`.
7. **Reconnect path.** **Check:** revoke the app in Meta settings. The next sync marks the connection `needs_reconnect`, the status pill says so, and the nightly still succeeds.
8. **Campaigns** (`71_ad_campaigns.sql` applied 2026-10-05: empty tables, RLS on, read service-role only).
   - **Check:** the Paid view's Campaigns card lists the account's campaigns over 30 days, and the spend summed over campaigns equals the account spend on the same days.
   - **Check:** a Meta campaign link opens that campaign in Ads Manager, and a Google one opens it in Google Ads. These URLs are undocumented, so any that land on the wrong page are fixed in `campaignUrl`.
9. **Live reach.** **Check:** on Instagram over 7 days, « Accounts engaged » shows a number, and over 6 months it shows the « 30 days at most » dash.

## 37. The change router: built and unit-tested, migration applied — 2026-10-04

Migration 69 applied and the bundles rebuilt; the `route` pass has never run against real data. DECISIONS § Change router.

1. **Apply 69** (`npm run db:apply:migration -- supabase/migrations/69_fact_drift.sql`). **Done 2026-10-04**: 0 drifts. **Still to check:** no `case_current.version` moves on the next fold.
2. **Rebuild the bundles once** (`npm run context:build` from `agent/`): every bundle predates `sourceUpdatedAt`, so all ~207 are rebuilt on the first pass, then only those whose order changed. **Done 2026-10-04**: 207 rebuilt, all stamped; `c3efeb4e` reads `FULFILLED` / `dispatched`; a second (dry) run reported `outdated: 0`.
3. **Dry-run the router** (`npm run route:once -- --dry-run`). **Run 2026-10-04**: 1 candidate (`409d8d71`, never folded → `none (not_our_turn)`), 0 written. The other 17 live tickets with an order are `awaiting_human` and skipped by design (14 of them have `next_actor = support`). The fold last ran 2026-09-30, so `case_current` is stale until the worker runs again. Re-run once it has. **Re-run after including `awaiting_human`**: 18 considered, 0 written — 14 `unchanged`, 3 `not_our_turn` (`c3efeb4e` waits on the customer), 1 `irrelevant` (`2c73c755`, a `promotions` case file decided before its order states were known; no rule in that set reads them and it states no order fact). Read every `redraft` / `reinvestigate` line against the ticket before running it live: each is a model call on the next poll.
4. **Watch the send check.** With sending on, an approved reply on an order that moved since its bundle is cancelled `facts_pending`, and the next full poll either redrafts it or leaves it approved. **Check** that no `facts_pending` appears on an order that only had a tag or note edit.

## 36. Cases: linking, the reply target and the queue — 2026-10-02

Built and unit-tested; migration 61 tried twice on the committed baseline in a throwaway schema, not applied to the live database. DECISIONS § Cases.

1. **Apply 61.** **Done 2026-10-02**: 1003 cases for 1015 tickets, 0 null, every duplicate in its original's case, 3 mutual pairs joined; `cases:targets` run. **Check (again after deploying the new code):**
   - `select count(*) from tickets where case_id is null` = 0;
   - every former `duplicate_of_ticket_id` row shares its original's case, with a `backfill` row in `case_links`;
   - the queue loads with one row per case.
2. **Replay before anything links live.** `npm run cases:replay`. **Check:** read EVERY `LINK` and `AMBIGUOUS` it lists against the two threads. A wrong `order_family` link is a rule to narrow; an ambiguous pair that is plainly one problem is the Case Linker's case. Record the counts by method here.
   **Done 2026-10-02** (1015 threads, cumulative replay):
   - Counts: `first_contact` 624, `excluded_sender` 179, `no_candidates` 131, `tracking` 32, ambiguous 49.
   - All 32 links checked against the database: same requester and same order on 31. The one without an order number, `d20935c0`, names order 5137 and its parcel in the body.
   - Ambiguous, in three kinds:
     - plain follow-ups of one problem (5011 rétractation, 4806 « pacco non ricevuto », masque LED, the alternance applicant). The pre-July threads among them have no order number, because they predate order resolution;
     - supplier and partner mail with no `sender_label` (GLS invoice requests per parcel, Silgan, « Avis de paiement »), which should stay apart;
     - family-only candidates.
   - The replay's first version judged each thread against the stored cases, so a third thread on one parcel read ambiguous. It is now cumulative (`caseOf`).
3. **The model, offline.** `npm run cases:replay -- --with-model` on the ambiguous ones. **Check:** every `LINK` it returns is right by hand. Any doubt means it stays off.
   **Run 2026-10-02 (gpt-4o-mini): stays off.** Of 49 ambiguous threads, the model linked 38 and kept 11 apart.
   - Links: 34 right, 4 wrong. The wrong ones are all supplier mail: GLS invoice requests for different parcels, and separate « Avis de paiement » with different amounts.
   - Kept apart: 2 right, 9 missed. 5 of the missed are near-identical resends (eba0bd01/63c6917f, b013e715/7e2683cc, 5834aaff/d809c3a8, eee8cffb/5d2cf322, 1fac0575/8190f15c).
   - Cause: the model never sees a candidate's text. Its « Résumé » is only subjects and states, mostly « Nouveau message de client le … », so it guesses.
   - Before a rerun:
     - give each candidate an excerpt of its customer's opening message;
     - put the supplier senders in the sender directory.

   **Rerun 2026-10-02 with a 400-character excerpt of each candidate's opening message (`CANDIDATE_OPENING_CHARS`)**:
   - 46 linked, 3 kept apart.
   - All 9 misses now link, including the five resends, the half-empty pot together with « Produit défectueux », and order #6115.
   - The shipping-cost thread now joins the complaint itself (4f810722) instead of the abandoned-cart reply.
   - Kept apart:
     - correctly, the accountant (eaa9d635) and another order's return (ee493c1a);
     - debatably, 4f810722 from e59dbd5b, the « cannot pay » cart reply.
   - **The only wrong links left are the same 4 supplier ones** (GLS per parcel, « Avis de paiement »). The sender directory was not changed (user's call).
   **Backfill 2026-10-02**: `cases:link -- --open --with-model`.
   - Scope: the 53 Queue and Backlog threads plus 15 earlier threads of the same customers.
   - Result: 15 linked (3 tracking, 12 model); 1003 → 988 cases.
   - Every link is one already checked by hand above: the alternance applicant's 7 threads, the LED-mask eye shield (3), the shipping-cost complaint (3), 6889, « Problème réception commande », the added product, the 20 % first order, and « choix de livraison ».
4. **Only then `CASE_LINKER_ENABLED=true`.**
5. **A real split thread.** The next customer who writes again on a new thread about the same order:
   - the `link` pass logs `cases.decided` (`order_family` or `tracking`);
   - the old thread leaves the queue behind the new one, which shows « 2 threads »;
   - the investigation transcript marks « AUTRE FIL DU DOSSIER »;
   - the draft is written on the new thread and opens with the apology when the first went unanswered.
6. **Insights.** **Check:** Support volume for a month falls by the number of threads linked in it, and no further.
7. **On screen.** **Check:**
   - the « Show every thread of a case » toggle;
   - the « Linked thread » chip;
   - the thread dialog's « Threads of this case » list;
   - « Create draft » refused on a thread that is not the reply thread.

## 35. Team forwarding: built, rehearsed, off — 2026-09-29

Migrations 49 and 50 applied; seven destinations configured (Défectueux switched off). `forward:dry-run -- --since=2026-07-01` routed the live data as the business described. Nothing has been sent: `forward_since` is null and `ticket_forwards` holds 0 rows.

1. **The first real forward.** **Check:** after turning forwarding on, the first `forward.pass` log line; the colleague receives the original with attachments (a CV arrives as a CV) under the French note; a `ticket_forwards` row with `destination_label`.
2. **The first acknowledgement.** **Check:** with it on, the sender receives it threaded under their message, in their language, with the destination's name and paragraph; `ticket_routing.ack_state = 'sent'`; ingestion reads it back as an outbound message on the ticket.
3. **Cosmétovigilance after our reply.** **Check:** a new cosmetovigilance ticket is not forwarded before our reply is sent, and is on the first poll after.
4. **The worker actually runs the stage.** **Check:** the deployment that categorises also runs `forward` (a `--stop-after` before it, or a sync-only worker without `--also=forward`, silently forwards nothing).
5. **marketcom's non-partnership mail.** **Check:** with the business, whether to mark marketcom « only mail that matches this description » (regulatory questionnaires and manufacturer pitches are filed as partner_collaboration).

## 34. Draft versions and drafting in the poll: built, off, never run live — 2026-09-28

Migration 45 is applied and checked in the database (only the new key). The stale rules, the gates and the estimate are unit-tested. No draft has been written with a version.

1. **The plan's test thread.** **Check:** with `DRAFT_IN_POLL=true` on a test thread: v1 pending; a reply typed in Outlook makes it `stale` / `superseded_by_outbound`; the next customer message produces a v2 row; the ticket page shows v2, and v1 as « out of date » in the history.
2. **The first live polls with it on.** **Check:** `draft.pass` counts match `npm run draft -- --dry-run --gates=poll` run just before; no more than `DRAFT_POLL_LIMIT` drafts a poll; `skippedBy` names only the expected gates.
3. **The worker's categorise stage.** 3 customer messages from 26–27 September are still `needs_categorisation`. **Check:** why categorisation has not run since the cutover (worker stopped, or running with `--stop-after`), before switching drafting on.
4. **The review mail.** Not built. **Check, once it is:** one mail per version row, none for a stale row.
5. **The 120 pending drafts from before versions** (all drafted by 2026-09-22) stay pending until their case moves. **Check:** whether to stale them in one go.

## 33. Rule checks exist, and no rule declares any yet — 2026-09-27

Built, unit-tested on the D-36 shape (11 tests) and migrated; all 130 rules read `[]`. Nothing has opened a rule check live.

1. **Declare the first sequences in the Rulebook.** Proposed, from the cheat sheet (« Deret first, then us »): D-36 `retard_client_veut_sortir` and both D-37 rules: Operations partner / `delivery_state`, then Our team / `refund_state`. O-09 `suivi_bloque` and `dispatched_no_scan_delivery_late`: Operations partner / `delivery_state` only. **Check:** the editor saves them and shows them again on reopening.
2. **The first live sequence.** **Check:** the next ticket investigated under one of those rules has `check_sequences` on its case file, step 1 `pending` and step 2 `queued` in `case_current`, and after our reply `next_actor = partner` with status `awaiting_human`.
3. **Step 2 opening.** **Check:** « Mark done » on the Deret step (or Deret's answer being read) opens the refund step, and the ticket moves back to our turn.
4. **The editor and Case block in a browser** (item 31 covers the rest of the Case block).

## 32. Statuses from who acts next: applied once, not yet watched in the worker — 2026-09-27

The catch-up is applied and re-checked (352 moves, then 0). The worker's own moves are unit-tested and ran live only on tickets with nothing to move (`fold:once -- --all --limit 50`: 0 moved).

1. **The worker moving a ticket after new mail.** **Check:** after the worker is restarted on this code, the next `fold.status_moved` log lines. For each, the ticket's new status matches its `case_current.next_actor`, and `metadata.case_status.from` is what it was.
2. **A customer reply to a fold-resolved ticket.** **Check:** it reopens to `open` at ingestion, is categorised and investigated, and the fold does not resolve it again until our reply is sent.
3. **Nothing a person set was moved.** **Check:** no ticket with `status in ('closed','forwarded','spam')` or a person's `resolved` carries a `case_status.at` later than that status change.
4. **Verdict churn.** A `needs_customer_input` verdict sets `awaiting_customer`, and the fold puts it back to `open` in the same poll. **Check:** whether that double write is visible anywhere (`updated_at`, the Activity tab). If so, drop that line of `TICKET_STATUS_BY_VERDICT` while the case status is on.

## 31. The Case block and the Senders screen have not been seen in a browser — 2026-09-27

Stage 5d. Web `tsc` and lint pass, and a read of the live directory gives what the Senders screen should list (11 rows; owners support, colleague, partner). Nothing has been rendered or clicked.

1. **The Case block on a ticket with an open check.** **Check:** open a ticket whose `case_current.obligations` has a pending check; the block shows the next actor, the check's owner, need and age, and « overdue » only past 2 working days (colleague) or 3 (partner).
2. **Mark done / No longer needed.** **Check:** press one; a `ticket_case_actions` row appears with your user id, the check leaves the open list, and `case_current.version` has risen. Then `fold:once -- --all` and confirm it stays settled.
3. **Senders.** **Check:** add a throwaway domain, relabel it, remove it; each step's list matches `sender_directory`. A bad domain (`foo`) shows the error inline.

## 30. The current-window priority rules need a live queue review — 2026-09-26

Built and unit-tested: the queue now derives its band from the latest stored
situation, current synced order state and configured working-day thresholds.
Web lint and typecheck pass. The full root suite is not green in this Windows
sandbox because unrelated CRLF-sensitive migration assertions fail and the live
Postgres check is denied network access; the focused priority and working-day
suites pass.

Still unproven against the current mailbox: open `/tickets` and sample at least
one O-12/O-13/O-14 before fulfilment, one after fulfilment, one D-01 inside and
outside its country threshold, one established delivery failure, and one routine
old/VIP thread. Confirm the bands and order state against Shopify.

Deadline-specific branches are covered by the pure evaluator once structured
current-case deadline/obligation facts exist, but historic case files do not
contain those facts and no deadline is inferred from prose. That integration
therefore remains to be connected and proven during the obligations stage.

## 29. The mailbox cursor and immutable ids: applied 2026-09-26, two checks left

**Run 2026-09-26 with the worker stopped** (no agent process; last ingestion 2026-09-25 16:35 UTC):

- `ids:translate`: **1,647 of 1,647 rewritten, 0 failed**; 49 `NotFound` kept as they were. Marker set.
- **First full read (09:00–09:27 UTC):** 56 pages, **cursor committed** (`mail_ingest_delta_link`, `mail_ingest_cutover_at = 2026-09-26T09:27:21Z`, no resume link). Compared with a snapshot taken before: **0 of the 645 existing tickets changed status, 0 newly flagged**, and 0 rows duplicated by the id switch. One pair shares an internet message id, but they are two Graph items in two threads received a day apart (one email delivered twice in January); it is not from the migration.
- **It imported older history:** 688 new messages and 347 new tickets. 2 are genuinely new mail; the rest date from 2025-09-30 to 2026-01-19, before the 2026-01-20 edge of what was stored. All the new tickets were flagged for categorisation (831 in total). **Resolved the same day:** 791 older than 28 days before the cutover were taken out of the queue, with their labels kept; 40 recent ones stay queued (`DECISIONS.md` § *History a full read imports is not queued*).
- **Second poll:** 1 page, 0 messages. Incremental.
- The read re-embedded all 2,203 messages, including those already stored (`messagesEmbedded`), and made 2,850 model calls (855k tokens), mostly embeddings plus gate 2 on the old threads it added. That is existing behaviour: the embed call runs before the `isNewMessage` check.

**Still unchecked:** check 5 and the 410 below. Check 5 needs another full read, which re-embeds everything, so it waits for the next time a full read is needed anyway.

The original checklist follows.

**The checks, in order. Stop the worker first.**

1. `npm run ids:translate`. Expect 1,647 rewritten (1,515 + 132), 0 write errors, and `sync_cursors.mail_id_type = immutable`.
2. `npm run ingest:once -- --stop-after=ingest`: the first full read, in the new format. Expect **0 new `ticket_messages` rows for mail already stored** and **0 tickets reopened**. Count `ticket_messages` before and after; anything above genuinely new mail is a duplicate, and means stop.
3. Afterwards `sync_cursors` holds `mail_ingest_delta_link` and `mail_ingest_cutover_at`, and no resume link.
4. Run it again: one or two pages, only new mail.
5. Interrupt a read on purpose (Ctrl-C after a few pages, with the links cleared by `ingest:reset`). The next run must start from `mail_ingest_resume_link`, not page one.

Not checkable on demand: a truly expired link (Graph's 410). When `ingest.cursor_expired` first appears in the logs, write the status and code here.

## 28. The agent reads the whole thread now, and no draft has been re-read since — 2026-09-21

`record.conversation` and the two widened projections ship today: the
investigation renders both directions as a labelled transcript, and drafting is
shown our own previous replies above the new message. Unit tests pin the
behaviour (1,501 agent, 3,016 root, all green) and the reads were verified
against the live database — ticket `8236165a`, 8 messages, both directions, the
prompt's sections in the right order and the trigger message printed once.

**What is proven:** the rows arrive, the transcript renders, and a
single-message ticket's prompt is byte-for-byte what it was before.

**What is not proven is the only thing that matters: whether the drafts get
better.** Nothing has been re-investigated or re-drafted. The comparison is
cheap and it has not been run.

**The set.** 25 tickets carry ≥2 inbound messages **and** ≥1 outbound; 24 have a
case file and 19 have a draft. Their pre-change state — verdict, checks, draft
body — is snapshotted, because `ticket_drafts` upserts on
`(shop_id, trigger_message_id)` and a re-draft **overwrites `body_text` in
place**. Snapshot taken 2026-09-21, 25 rows, in the session scratchpad; it is
not in the repo because it is real customer mail.

**The drafting half HAS been re-run and read.** All 19 drafts changed;
`checks_passed` went 14 → 12 of 19, and that number is **noise** — `718086fd`
passed on one run and failed on the next with identical code. Register drift is
1 of 19 for a French closer in a Spanish reply and 1 of 19 for a lost title
salutation. Continuity improved on the threads read by hand. Full account in
`DECISIONS.md` § *What the thread in the prompt is actually worth, measured*.

**Reviewed 2026-09-21 and judged good**, from `phase1-drafts-review.html` — the
19 pairs side by side with each thread and its failing checks. The verdict was
given as an overall reading rather than a per-symptom tally, **so no counts are
recorded here and none should be quoted.** What that closes is the question
"does the thread in the prompt make the replies better"; what it does not close
is the two known slips below, which were accepted rather than fixed.

**Accepted, not resolved — carry these into the next phase:**

1. ~~**A promise we made that the rules forbid repeating.**~~ **RESOLVED
   2026-09-22** by a business decision: a delivery date is given only as an
   expectation (« devrait arriver »), never as a certainty. The draft on
   `5232645f` was already hedged; the check was wrong, not the draft. See
   `DECISIONS.md` § *A delivery date is what should happen, never what will*.
2. **Language and register follow the history.** `718086fd` ends a Spanish reply
   with the French closer. Stripping the approved sign-off fixed it on one run
   and not on the next, so the residue is the prose itself.

**The investigation half has NOT been re-run**, and could not be — see below.

### The blocker: `--backfill` cannot reach a closed ticket, and `--include-closed` does not help

`raiseFor` hard-codes `status: 'open'` in its filter
(`scripts/lib/ticket-record.mjs`), so **no CLI path raises
`needs_investigation` on a closed thread.** `investigate --include-closed`
widens the *claim* — for tickets whose flag is already up, which is the case
auto-close leaves behind — but it cannot widen the *raise*. `tickets:requeue`
refuses outright: « not queued: ticket is not open (pass --reopen) ».

So the two documented halves do not compose for the case here: a thread that is
closed **and** unflagged. Of the 25, **0 are open**, and every one was dry-run
requeued and refused.

`--reopen` would do it and is the wrong tool: it moves 25 settled threads into
the live queue, against « a widened run never moves a ticket ».

**What this leaves unmeasured:** the labelled transcript reaching the
investigation. Verified structurally against the live database (ticket
`8236165a`, 8 messages both directions, correct order, trigger once) and by unit
test, but no case file has been rebuilt from it.

**Options, for whoever picks this up:** give `raiseFor` the `anyStatus` escape
`claim` already has, reachable only by pairing `--backfill` with
`--include-closed` — which is arguably the bug, since the CLI header documents
those two as "the other half" of each other; or accept `--reopen` on a named
list and set the statuses back afterwards.

**That count is what decides the next phase**, and it is the reason the Case
Manager, the persistent case state and the sticky situation were NOT built at
the same time as this. If the thread in the prompt closes most of these, the
remaining layer is much smaller than the one originally specified.

**Cost, stated because it is the reason this has not been run yet:** roughly 25
× (1 decompose + 2 investigation + 1 drafting) model calls, against an account
capped at 30,000 tokens/minute — expect the run to be paced by 429 backoff
rather than by the work.

## 27. D-37 and its three rules are drafts, and nothing has matched them live (2026-09-21)

**Proven:** D-37 is **approved, translated and embedded** (2026-09-21), and the live matcher picks it: re-running `match_support_exemplars` over the stored message vectors of all **169 tickets that carry one**, exactly two match D-37 — `bb82f4f1` at **0.777** (margin 0.197 over D-36) and `de880691` at **0.694** (margin 0.099), both previously `near` and matching nothing. **No other ticket changed situation.** The exemplar imports clean (41 parsed, 41 usable, 0 skipped, 0 stale phrasings) and its six phrasings separate the situation exactly — scored against the stored message vectors of all 43 `delivery` tickets, **only `bb82f4f1` (0.777) and `de880691` (0.694) clear the 0.65 floor**, and the next ticket is 0.630. All 18 evidence positions were run through `selectAnswer` with `D-37` matched: the three rules take the positions they were written for, `auditAnswerSet` reports nothing on the `orders` set, and D-01, D-03, D-05, D-36 and the situation-less lane are unchanged. 3008 tests pass.

**Not proven, and the checks:**

- ~~**Everything is `draft`.**~~ — CLEARED 2026-09-21: exemplar and all three rules approved, 30 phrasings embedded (6 authored + 24 translated). `DRAFT_ONLY` is unset, so `draftOnly` is true and no reply sends itself — a person still releases every draft.
- ~~**Re-run the two anchor tickets.**~~ — PROVEN 2026-09-21 through `match_support_exemplars` itself, figures above. **Still to watch: the reply.** Neither ticket has been re-investigated, so no draft written by these rules has been read. `bb82f4f1` is `delivery_state: dispatched_no_scan` today and should select `d37_perte_colis_sans_scan`.
- **The three skeletons have still never been read by the person who owns the voice.** They were written here and approved without that reading — particularly the concession in `d37_commande_non_identifiee` that the carrier's parcel number will do instead of an order number. Read them on `/agent-setup/rules`; a rule edited there returns to `draft` and needs re-approving.
- **The 24 translations were approved unread.** `gpt-4o` wrote `en es it de` for all six phrasings and they went into the table and into vectors in the same pass. They are now matchable against real foreign mail. Skim the diff in `Email-Example-Queries.translations.json`.
- **`delivery_state: not_dispatched` is an open hole.** Under D-37 it falls to the shared `non_expediee` rule, which routes nowhere and answers « la commande n'est pas encore expédiée » to somebody holding a loss notice. No rule covers it yet — decide the wording, or accept that it can only happen on a mis-linked order.
- **`d37_perte_colis_avec_scan` is half dormant.** `delivered` is reachable (131 of 6 043 orders, latest 2026-07-30); `in_transit` and `stale_in_transit` are not — the newest scan of any kind in the estate is 2026-01-20 and every scanned parcel also carries a `delivered_at`. Only the `delivered` branch can be watched today.
- **No translations.** `npm run translate:exemplars` has not been re-run, so D-37's six phrasings are French only while every other exemplar carries `en es it de`. A German or Italian customer writing about a lost parcel matches nothing here.

## 26. The late-delivery rule is a draft, and no customer has been answered by it (2026-09-20)

**Proven:** `delivery_delay_state` resolves on real bundles — **23 overdue / 39 within window / 4 unknown** over the 66 tickets carrying a `resolved_context`, after `context:build --refresh` and with both windows set (`france_delivery_days` 3, `abroad_delivery_days` 6). `selectAnswer` picks `dispatched_no_scan_delivery_late` on O-09, D-01 and on no situation at all, and still picks `expediee_sans_scan` on the in-window and `unknown` cases; `auditAnswerSet` reports zero problems on the `orders` set. Unit tests cover both windows, Monaco, a missing country, a missing parameter per destination, a bundle with no `dispatchedAt`, and both ends of the journey.

**Not proven, and the checks:**

- **The rule is `draft`.** Nothing routes on it until somebody reads the French skeleton and puts it live in the rulebook. Until then every late parcel still gets `expediee_sans_scan`.
- **The wording has never been read by the person who owns the voice.** The skeleton was written here, not by the operator — unlike `expedition_en_retard`, which it is modelled on. Read it before approving.
- **Is 6 working days right for abroad?** It is the number that was asked for, not one measured: nothing in the database records when a parcel actually arrived, which is the whole reason this state exists. Belgium at 58 orders is the only destination with enough volume to ever check it, and only once a carrier feed exists.
- **Monaco is on the abroad number** (4 orders). One line in `deliveryDelayState` if that is wrong.
- **No live ticket has selected it.** Watch the first few: confirm the draft reply does not claim a scan, does not promise a date, and quotes a tracking number only when the dossier holds one.
- **The clock change reaches more than this rule.** `dispatch_state`, `delivery_state` and `return_eligibility` are now derived against the ticket's latest inbound message too. `dispatch_state` read 44 overdue / 22 within window on that clock; nobody has checked a handful of those against the actual mail.

## 25. The management chat has run on real data, but never through its own login (2026-09-14)

**Proven:** the role's boundary (views read; `public`, `auth`, writes, DDL refused; timeout fires) and four end-to-end questions whose figures matched independent SQL exactly — all with `mgmt_chat_ro` *borrowed* from a `postgres` session inside rolled-back transactions, because the role has no password yet. See CHANGELOG and `DECISIONS.md § Management chat`.

**Not proven, and the checks:**

- ~~**A real login through the Supavisor session pooler.**~~ — PROVEN 2026-09-14. Password set and `CHAT_DB_URL` written by script (never printed); logged in as `mgmt_chat_ro` through the pooler: `session_user = mgmt_chat_ro`, `transaction_read_only = on`, `statement_timeout = 10s`, `chat.orders` reads 6,008 rows.
- ~~**`set role postgres` is refused to that login.**~~ — PROVEN the same day: `permission denied to set role "postgres"`; `public.tickets` refused; `create table` refused as read-only.
- **The page itself** — streaming steps, "How this was answered", reopening a conversation, a follow-up, the step-limit and error states — has not been used in a browser with the chat enabled.
- **Role gating in the browser:** signed in as `contact`, Home is not in the sidebar and `/home` redirects.
- **Answer quality beyond four questions.** Ask 10 real management questions whose answers are already on an Insights panel and compare. Watch for per-customer figures that did not exclude marketplace channels, and revenue definitions that silently change between turns.
- **`gpt-5.2` cost** is now priced (list rates, cached input included) and totalled per conversation under the composer. Not yet compared with the OpenAI usage dashboard for the same day — do that once, since the figure is list price, not the invoice. Also check the 30k TPM key is not starved when the worker runs at the same time.

## 24. The Orders page's ticket ring: data present, colours not yet compared by eye (2026-09-14)

The list, filters, pager and detail page run against the live table (CHANGELOG, Orders page). **Correction, same day:** this item first said 0 tickets carried `shopify_order_number`. That was a bug in the probe (a raw `not.is.null` string, which the REST client sends as `eq.not.is.null` and so matches nothing). Re-read correctly: **58 of 172 tickets carry one**, resolved 2026-09-13 23:23 — `confirmed 58 · no_candidate 96 · mismatch 11 · name_match 2 · not_found 2 · no trail 3`. Stored names are `#6892`-shaped, which is what `orderNumberKey` expects.

**Check still open:** on an order with an open ticket, confirm (a) the customer name is ringed, (b) the colour matches the ticket's bar on `/tickets`, (c) closing the ticket removes the ring on reload, and (d) the order's detail page lists the ticket.

## 23. Sign-in is built and tested with throwaway accounts only (2026-09-11)

The flow was proven end to end over HTTP against Supabase Auth with scripted accounts that were deleted afterwards (CHANGELOG, "Sign-in through Supabase Auth…"). Not yet seen:

- **A real account.** None exists in Supabase Auth; create them with `npm run users -- add --email … --role developer|management|contact` and sign in once per role in a browser.
- **Public sign-up is still enabled** on the Supabase project (`disable_signup: false`, read from `/auth/v1/settings` on 2026-09-11). An account made that way gets no `dashboard_role` and is refused at sign-in — proven in the checks — but the setting should still be turned off in the Supabase dashboard, and the minimum password length raised to 12 to match `dashboard-passwords.mjs`.
- **The twelve-hour session limit, and the token refresh at the hour mark.** The unit tests cover both from the clock's side; neither has been watched on a real day-long session.
- **The `Secure` cookie flag.** Set only when `NODE_ENV=production`, i.e. under `next start` behind HTTPS. Dev runs over plain HTTP without it. Check the Set-Cookie header on the first deployed sign-in.
- **The lockout across a restart.** Failed-attempt counts are in memory; a restart clears them. Expected, but not exercised.
- **MFA.** Supabase supports TOTP factors; nothing in this app enrolls or checks them yet.

## 22. The VIP rule is built and unset (2026-09-11)

Nobody is a VIP until the owner saves a rule on the Customers panel. Two checks once they do:

- **The gold border's share of the queue.** The RFM rule put 75 of 214 tickets (35%) in gold, and DECISIONS § Tickets dashboard says to turn the tokens down rather than the feature off if it ever pulls attention from a level 4. **Check:** after saving, count gold rows against the open queue.
- **The agent's `isVip`.** The lookup now asks `vip_customers()`; no investigation has run since. **Check:** run one ticket from a known VIP through `npm run investigate -- --ticket <id>` and confirm the case file's customer details say `isVip: true`.

## 21. Ranged Insights: six edges not yet seen in production (2026-09-11)

Built and tested against the live database; these are the parts a test could not reach.

- **The shop timezone is still null.** The nightly sync that ran today used the old `mapShop`. Until a sync runs the new one, days are cut in UTC and the strip says so. **Check:** after the next sync, `select iana_timezone from shops` reads `Europe/Paris` and the "Days cut in UTC" chip is gone.
- **The mail cursor should now survive a Shopify sync.** **Check:** after the next manual mail poll *and* the following nightly sync, `shops.sync_cursors` still holds `mail_ingest_delta_link`, and the poll after that pages from the cursor rather than re-enumerating.
- **A daylight-saving boundary has not been crossed.** The conversion is Postgres's and the live test covers a summer midnight, but no chart has yet spanned the 25 October change. **Check:** on "Last 7 days" in late October, the change day has one bar and orders at 02:30 land on the right day.
- **"Last 24 hours" is mostly unsynced for orders** while the order sync is nightly — drawn hatched, correctly, but worth deciding whether that preset should exist for orders before a faster sync does.
- **Churn and capture rest on the consent snapshot.** Both are floors by construction, and the churn denominator is reconstructed. **Check:** export the Shopify customer events for one month and compare its unsubscribes and list size with the card; the gap is the size of the floor.
- **New vs returning differs from the reference tool** (102 / 102 against its 108 / 99 on the same 30 days). Ours counts "no earlier order since May 2024". **Check:** pick three customers the two disagree on and read their Shopify history.

## 20. Page-speed changes are built and unit-tested, and not yet seen working — 2026-09-18

See `CHANGELOG.md` (2026-09-18) and `DECISIONS.md` § Page speed. What was proven: `npm test` (2,872), `tsc`, lint; and, read-only against the live database, that the rewritten `insights_customer_mix` returns exactly what the live one does over 60 range × platform combinations and runs in 68–118 ms on a generic plan. What was not:

- ~~**Migration 30 is not applied.**~~ **Applied and checked 2026-09-18**: a snapshot of the old function over all 60 range × platform combinations, taken just before applying, matched the new function exactly (0 differences); a direct call takes 69–76 / 103–108 / 116–125 ms for six months / one year / all time.
- **Nothing has been opened in a browser.** Check: click Tickets → Orders → Agent Setup → Insights in the sidebar; each click should light the item at once and dim the page under "Loading …". Ctrl-click should still open a new tab. On Orders, type in the search box and change a filter: the text must survive.
- **End-to-end timing is unmeasured.** Check: `PAGE_TIMING=1`, a production build (`npm run build && npm run start`, dev server stopped first), then Insights → Sales at 6 months, 1 year and all time, and Tickets → Orders. Record the `[timing]` lines here.

## 19. The Attachments block is rendered and seen; four of its states are not (built 2026-09-09)

The detail panel's fourth block lists what the customer attached, warns when they
mentioned a photo that never arrived, and **shows the photo itself**, proxied
from the mailbox. See `CHANGELOG.md` 2026-09-09 (both entries) and `DECISIONS.md`
§ "The photo is shown, and still not stored".

**What is proven, and more than when this item was opened.** The projection is
pure and tested — 16 cases in `scripts/lib/photo-evidence-rules.test.mjs`,
including the furniture rules, the outbound exclusion, the null-metadata case,
and the boundary that keeps the Exchange message id out of the browser. Run over
the **real corpus**: the block renders on **114 of 383** tickets, splitting into
15 with a photo, 74 mentioning one that never arrived, 24 with only non-image
files, 0 with unfetched metadata.

**The proxy is proven end to end against the live mailbox.** On ticket
`13779dd6`, all three photos returned 200 with `image/jpeg`, the correct
`content-length`, `nosniff`, `no-store`, an `inline` disposition carrying the
right filename, and bytes beginning `ffd8` — real JPEGs, not an error page. The
refusal paths were exercised too: an out-of-range index, a non-numeric index and
a ticket with no photos all return 404, the first with
`X-Attachment-Reason: not_found`. Across the corpus, **35 of 37 image parts
resolve and 2 messages have left the mailbox**.

**It has now been seen in a browser, on the page that actually renders it.** The
block first went into `TicketDetailPanel`, which `/tickets` does not mount — see
`CHANGELOG.md` 2026-09-09. It lives in `TicketContextPane` now, and on ticket
`5ed80bd5` (« Produit défectueux ? ») the rail shows both photos, captioned
`125325.jpg · JPEG · 1.8 MB` and `125326.jpg · JPEG · 3.0 MB`, decoded at
**1848×4000** through the proxy.

**What is still not seen.** No component or interaction test framework exists for
the dashboard (`README.md` step 18), and one ticket exercises one of the four
states. Checks 1, 4, 5 and 6 below are all unrun.

**The checks to run, in order:**

1. **Look at a photo, and confirm it is the right photo.** `13779dd6`
   (`delivery/problem`) carries three. The proxy was verified by content type and
   magic bytes, which proves a JPEG arrived — **not that image 0 is the one
   captioned `1000025991.jpg`**, and a mismatch there would put one customer's
   photo under another's name. `matchHandle` matches on name and size and falls
   back to position; this is the check that the fallback never fires wrongly.
2. **Confirm nothing is cached on disk.** After viewing that ticket, search
   `.next/cache` for image data. The `<img>` deliberately avoids `next/image` for
   this reason, and the whole "nothing is stored" claim rests on it.
3. ~~**Check the layout with two portrait images.**~~ **Done.** The rail's grid is
   `repeat(auto-fill, minmax(96px, 1fr))` with a 120px height cap and
   `object-fit: contain`; two 1848×4000 photos render side by side, uncropped.
   Still worth doing on **Andre Sylvie**'s eight-photo ticket
   (`f6fd150d`, closed), which is four times the widest case seen, and on the
   mobile `contextSheet`, which reuses the same pane at a different width.
4. **Find a photo that has left the mailbox and read what it says.** Two of the
   37 are gone. The panel should show "Not available — the message may have left
   the mailbox" rather than a broken-image glyph. If a `<img onError>` state is
   never reachable in practice, this is the case that proves it works.
5. **Read the warning on a mentioned-not-attached ticket.** `0dd5cfda`
   (`delivery/problem`, « pièce jointe ») and `0f56c9eb` (`payment/problem`,
   « ci-joint », which also carries one non-image file and one furniture part, so
   it exercises three states at once). It is `var(--warning)` and deliberately
   not `--error`: confirm it reads as "something for you to do", not a failure.
6. **THE ONE THAT MATTERS FOR TRUST — check a false positive is legible as one.**
   `PHOTO_TERMS` includes `image`, and `image de marque` in a b2b email fires it.
   The block prints the matched term for this reason. Find a `partner_collaboration`
   or `b2b` ticket among the 74 and confirm an operator can see *why* the warning
   appeared. If the term is not doing that work it is noise and should be dropped.
7. **Confirm the block is absent, not empty, on an ordinary ticket.** Any of the
   269. A "no attachments" line on two thirds of the queue is the failure this
   design avoids.

**One thing this item cannot close, and it is not a rendering question.** The
dashboard has no authentication (`README.md` step 11), so this route serves
customers' photos to anyone who can reach the port. That was true of the email
bodies already on the screen; a photo raises it, because it can carry a face, a
doorway or an address label. The route is as narrow as it can be made — one
ticket's own images, by offset, images only, no caching — and none of that is
access control.

## 17. The agent test chat has never been run against live data (built 2026-08-22)

`08_testing.sql` **has been applied** (2026-08-22) and verified against the
database rather than read: 30 columns with the right nullability, 14 check
constraints and 2 foreign keys, 3 indexes, RLS on with 0 policies, the
`updated_at` trigger firing, and a round trip that inserted a row, had all four
of the interesting constraints refuse a bad one, saved an ideal answer, and
deleted itself. `agent_test_runs` holds 0 rows.

What remains is the part no schema check can cover: **every module is
unit-tested and the orchestrator is smoke-tested against a stubbed `fetch` and a
scripted model, but no rehearsal has run against real Supabase reads and real
OpenAI calls.**

**The checks to run, in order:**

1. Open `/agent-setup`, press **Test the agent**, and send a message with a real
   dev-store customer address and one of the synced order numbers
   (`#4716`–`#6770`). Confirm: the identity step links a customer, the tool cards
   show real product/order/knowledge results, and a draft comes back.
2. **The claim this exists to prove — "the rehearsal reproduces the poll".** Take
   one real ingested ticket, read its stored category, `tool_calls` and verdict,
   then type its message into the test chat with the same sender and compare.
   They will not match token for token (the models are not deterministic across
   runs), but the **category, the tool set, and the verdict** should. A divergence
   there means the substitution is not faithful and the transcript cannot be
   trusted.
3. Confirm the run wrote nothing: `tickets`, `ticket_messages`,
   `ticket_investigations` and `ticket_drafts` row counts unchanged, and the
   `/tickets` queue count unchanged. (The smoke test asserts this against a
   stubbed transport; this is the same claim against the real one.)
4. Test a knowledge article from its own rail with a question it should answer,
   and check the verdict is `used`. Then test a question it should NOT answer and
   check it is not `used` — a checker that always says yes is worse than none.
5. Read the reported cost against the OpenAI dashboard for the same minute, to
   confirm the per-model apportionment is roughly right. It is an estimate of an
   estimate (tokens are totalled per run, models per call) and is labelled as one.

**One number to watch on the first real run.** The investigation is capped at 4
turns and 6 tool calls and drafting is `gpt-4o`; the drafting backfill already hit
HTTP 429 at roughly 12 calls/minute on this account's 30 000 TPM cap. A rehearsal
is six calls in one burst, so a run started while the worker is drafting may fail
mid-transcript. If that happens it is the rate limit, not the harness — the pass's
own retry handling is what the transcript will show.

**What cannot be checked yet:** whether the ideal answers accumulate into
anything useful. Nothing reads `ideal_body_text`, by design — it is capture for a
later phase, the same standing as `ticket_draft_edits`.

## 0a. The two new tools ~~have never been called by the model~~ — THE MODEL DOES CALL THEM; whether it calls them well is unjudged (re-measured 2026-08-17)

`verifyPurchase` and `checkPhotoEvidence` are wired into the registry, the
evidence vocabulary and the case file, and both were run directly over the whole
corpus — so their outputs are measured. **An investigation has since chosen to call
them**, which is what this item said had not happened. The full ledger across the
80 stored case files:

| tool | calls |
|---|---|
| `getOrderContext` | 52 |
| `lookupCustomer` | 49 |
| `searchKnowledge` | 24 |
| `lookupProduct` | 21 |
| **`verifyPurchase`** | **17** |
| `extractPromotionCodes` | 13 |
| `listActivePromotions` / `lookupPromotion` | 12 / 12 |
| `lookupStock` | 8 |
| **`checkPhotoEvidence`** | **3** |

**What that leaves open is the interesting half.** `checkPhotoEvidence` fired 3
times while 36 tickets are `mentioned_not_attached` — the population the tool
exists for — so it looks under-called rather than ignored. And `verifyPurchase` at
17 calls needs reading against the tool-budget concern below.

**To validate:** `cd agent && npm run investigate -- --dry-run --limit 10 --show`
over `product` / `return_exchange` / `delivery` problem tickets, and read for:

1. **Does it call `verifyPurchase` on a ticket that needs it, and does the
   `known_no_orders` wording survive into the case file intact?** The prohibition
   ("never say they are not a customer") is a caveat string; a model can
   paraphrase past it, and that is the failure worth catching early.
2. **Does `checkPhotoEvidence` get called on damage tickets, or only when the
   customer already mentioned a photo?** The 36 `mentioned_not_attached` tickets
   are the ones the tool exists for.
3. **Tool budget.** Both were added to `product`, which now allows five tools
   against a ceiling of six calls. If the agent spends calls verifying a purchase
   on a ticket that only needed `searchKnowledge`, the allow-list is too wide.

**What is already measured** (run directly, 2026-08-17):

| Figure | Value |
|---|---|
| purchase states over 214 tickets | 111 `known_buyer` · 34 `known_no_orders` · 69 `unknown` |
| photo evidence over 203 tickets | 7 `attached` · 36 `mentioned_not_attached` · 160 `none` |
| attachment backfill | 48 of 48 filled, 10 with a photo, 0 failed |
| tickets with a photo, by subject | delivery 2 · return_exchange 2 · order 1 · product 1 · partner 1 |

**Known weakness, not yet decided.** Several last orders are mostly
`- échantillon` sample lines, and the cross-check happily matches a customer's
wording to a free sample — the same failure `product-lookup` already solves for
the catalogue by excluding non-active products. An order's line items cannot be
filtered that way (the customer really did receive the sample), so the honest
options are to down-weight sample lines or to report them separately. Worth
deciding once a real investigation has shown whether it matters.

**Not measured at all: precision of the photo-mention regex.** 36 tickets fire it
and nobody has read them to see how many are `image de marque` in a b2b thread
rather than a customer promising a photo. The matched term is stored in the tool
result precisely so that audit is cheap.

## 0b. "Add as ticket" has never been clicked against the live database (2026-08-19)

Promoting a dropped email is built, unit-tested (12 tests over the ingestion
writer's own in-memory store) and typechecked, and **no row has been promoted**.
Everything below the button is exercised; the button itself has produced nothing.

**The three claims that unit tests cannot make**, because each depends on the
live rows rather than on the logic:

| Claim | How to see it |
|---|---|
| The write lands | Promote one of the **49** blocked rows; a ticket appears in Queue and the row leaves Irrelevant |
| The agent picks it up | With the worker running, within a poll (60 s) the ticket carries a `category`, a `request_kind` and a `level` |
| It is idempotent | Promote the same row twice (or double-click): still one ticket, one `ticket_messages` row |

**Pick the row deliberately.** 25 of the 49 were dropped by the blocklist and 24
by the classifier; the interesting case is a **classifier** drop labelled
`irrelevant` (14 rows), since those are the ones a reviewer is most likely to
disagree with. **2 of the 49 belong to a conversation that already has a ticket**
— promoting one of those is the second case worth seeing, because it must join
that ticket, reopen it and add a message rather than create a second thread.

**What to check after, in the database rather than in the UI:** the new
`ticket_messages` row carries `raw_graph_payload -> promotedFromSpamAudit` naming
the `spam_audit` id, and the `spam_audit` row itself is **byte-for-byte
unchanged** — the promotion is recorded by the ticket existing, never by editing
the decision.

**The one thing to expect and not read as a bug:** the ticket's
`first_message_at` is the *decision* time, not the arrival time, because the
audit row carries no other clock. On this imported corpus that is the import
date, so a promoted email joins the queue as recent work.

**Not a check but the obvious follow-on question:** whether promoting should ever
also exempt the sender. It does not — the next email from that address is dropped
again — and whether that is the right default is only answerable once somebody has
promoted a few and seen whether they cluster on senders or on subjects.

## 0. The refund/returns tile needs its views re-applied (2026-08-17)

`fulfilment_summary` and `fulfilment_summary_by_channel` gained four columns —
`refunded_orders`, `fully_refunded_orders`, `returns_opened`, `refunded_amount` —
and `order_fulfilment_timing` now selects `total_refunded` and `return_status`.
**The deployed views do not have them yet**, so the `Returned or refunded` tile
in the Delivery section renders as a blocked tile naming the fix rather than as a
figure. That degradation is deliberate (`num`, not `count`, in `mapSummary`) and
is itself worth confirming once, because it is the guard against a stale database
reporting *zero orders were ever refunded*.

**To validate:** re-apply the fulfilment views, then load `/insights/fulfilment`.
The views must be dropped first — the baseline uses `create view`, not `create or
replace`, and eight views depend on `order_fulfilment_timing`.

**The figures the tile should show, read straight off `orders` on 2026-08-17:**

| Figure | Value |
|---|---|
| live orders | 2 006 |
| orders with a refund | **3** (0.1%) — `#6398` in full at €32.03, `#6328` and `#6452` in part at €6.23 each |
| returns opened | **0** |
| `return_status` | `NO_RETURN` on all 2 006 — a recorded value, not a null |
| `cancelled_at` | 0 orders |

If the tile shows anything other than 3 and 0, the view is aggregating something
other than what a direct read of `orders` says, and that is the bug to chase.

**The open business question, which no check here can answer:** whether returns
are meant to be raised in Shopify at all. All three refunds were issued with no
return record, so the workflow may well be email-and-refund-by-hand — in which
case 0.1% is a floor on what came back, and the real number is in the support
mailbox. The panel says exactly this in a note rather than presenting the rate as
a fact; confirming it with the business is what would let that note be deleted.

**Each entry says what to check and how, not just that it is unchecked.** An
item is only removed once someone has actually run the check and seen the
result.

Last updated: 2026-08-19 (item 0b added — "Add as ticket" is built and has never
been clicked against the live database). Before that: 2026-08-17 (item 14 closed — the usage sink was never constructed,
now wired and verified; item 16 added — the investigation queue is unreachable,
113 flags stranded on auto-closed tickets; items 15 and the preamble re-measured.)

## 15. The categorisation review labels are gone

**`categorisation_review` holds 0 rows**, measured 2026-08-17 across all shops.
The real-mail accuracy figures quoted in `DECISIONS.md` and previously in
`AGENT_INTEGRATION_PLAN.md` — **subject 77%, kind 90%, level 73%** — were derived
from 30 hand-labelled rows in that table. They cannot be recomputed, extended, or
defended against a change to the prompt.

**What is not affected:** the synthetic set (`agent/eval/categorisation-cases.mjs`,
40 cases, 38–39/40) is in the repo and still runs. It guards against regressions
and says nothing about real mail.

**Most likely cause is a rebuild, not retention.** Retention on this table is 3
months and the sample was taken in late July, so it was not swept. The tickets and
messages survived while this table, `ticket_forwards` and `category_forwarding` did
not — which is what a rebuild plus a re-ingestion looks like.

**To close:** `cd agent && npm run review:sample`, label blind (the agent's columns
stay empty until after labelling), and sample toward **~100** rather than back to
30 — at n=30 the harness cannot resolve a change smaller than ~16 points. Then
`npm run review:compare`.

**And treat the old numbers as history, not as a baseline.** A re-sample draws
different emails, so the first re-run is a new measurement rather than a
comparison.

## 13. The per-carrier contact rate is a floor, and its ordering is unconfirmed

**Built and arithmetically verified; the number itself is not yet trustworthy.**
The carrier table now reports how many of each carrier's shipments produced a
ticket. Verified: shipment counts unchanged after the ticket join
(1,311 / 198 / 6 — the lateral does not multiply rows), orders counted rather
than threads, and the panel renders the coverage caveat from
`fulfilment_ticket_coverage` rather than from copy.

**Why it is a floor.** A thread reaches a parcel only through
`tickets.shopify_order_number`, and **52 of 214 tickets carry one**. So the
column under-counts by an unknown factor.

**The claim on the panel that is not yet proven:** *GLS is contacted 4.1× as
often as Colissimo* (10 of 198 against 16 of 1,311). The reasoning is that the
under-counting hits both carriers alike, so the **ordering** survives even though
the absolute rates do not. That assumption has not been tested, and the
numerators are 10 and 16 — small enough that a handful of misattributed threads
would move the ratio.

**The check to run, in order:**

1. Run `orders:resolve` over the ticket backlog, then re-read the column. If
   coverage rises from 52/214 and GLS stays several times Colissimo, the
   ordering is real.
2. Test the even-bias assumption directly: of the 52 attributable tickets, is
   the GLS/Colissimo split materially different from the split among tickets
   that quote no order number but do carry a `customer_id`? A carrier whose
   customers happen to quote order numbers more often would produce this gap on
   its own.
3. Only then is it worth asking whether GLS deliveries are actually worse. Note
   what the panel already shows: GLS dispatches *faster* (23.3h vs 24.5h) and is
   late less often (13.1% vs 16.1%), so whatever drives the contact gap is not
   dispatch — it is the half of the journey the Delivery section cannot see.

## 11b. `fetch failed` is back, and it now kills WORKER passes mid-run (2026-08-20)

Item 11 below closed a *dashboard read* failure and its cause (key-shaped
headers). **The same message is now killing long-running worker passes**, which
is a different failure with a different consequence: a pass dies partway and
what it had not reached is simply not done.

Three in one session, all `Supabase request failed after 4 attempts: fetch failed`:

| Pass | Died after | Consequence |
|---|---|---|
| `ingest:once --stop-after=categorise` | ~15 min of delta paging | The `customers` and `categorise` stages **never ran**, and the delta cursor only advances on completion — so the mailbox backlog is half-ingested and re-enumerates from the same point next time |
| `customers:resolve` (1st) | ~part-way through the shop | 117 tickets left unattempted |
| `customers:resolve` (2nd) | completed | — |

**Why it matters beyond the retry.** The poll's stage order is
`customers → categorise → … → investigate`. A crash in `ingest` therefore takes
out customer linkage for everything that poll ingested, and the investigation
that runs later reads those tickets **without a `customer_id`**. Measured today:
of 10 freshly investigated tickets, 5 had never had customer resolution
attempted, and 6 produced case files with **0 established facts** against a
corpus norm of 12 in 80. Four of the five turned out to be genuine `no_match`,
so the damage was one ticket — but that is luck, not a guard.

**To validate:** run `npm run ingest:once` to completion once and confirm the
delta cursor in `shops.sync_cursors.mail_ingest_delta_link` actually advances.
Until it does, the corpus keeps re-enumerating the same pages.

**Worth considering, not yet decided:** whether a pass that dies should leave a
marker, so "not done" is distinguishable from "done and found nothing". Today the
only way to tell the two apart is `metadata.customer_resolution` being absent
rather than saying `no_match` — which is how the gap above was found, by hand.

### The lifecycle damage that crash left behind, and the order to repair it in

The same half-finished enumeration reopened the closed queue, via a separate bug
now fixed (`CHANGELOG.md` — *Re-delivery is no longer treated as arrival*). The
**code** is fixed; the **data** is not:

| | |
|---|---|
| Auto-closed tickets reopened | **136** of 139 |
| `closed_at` on them | **nulled — unrecoverable**. Only `metadata.closed_reason: "inactivity"` survives, which is how they are identifiable |
| Tickets re-flagged `needs_categorisation` | 374 of 400 |
| Backlog section | ~355, against 3 in Closed |

**The repair had a required order, and skipping step 1 would have made step 2 a
no-op.** `shouldAutoClose` refuses any ticket still flagged
`needs_categorisation` — correctly, since closing an uncategorised ticket drops
it out of the categoriser's `status = 'open'` queue for good. Before step 1,
`tickets:autoclose --dry-run` reported **would close 0 of 329; 329 exempt**.

**RUN 2026-08-21, on the owner's instruction. Both steps executed:**

1. **Categorisation drained**: 371 flagged → **0**. 155 first reads, 202
   re-reads, 14 skipped (threads holding only our own replies), **0 failed, 0
   fallbacks**. $0.22 over 366 cheap-tier calls. Corpus now 383 of 400
   categorised; the 17 without a subject are the skipped ones.
2. **Auto-close run**: **327 closed of 329, 2 exempt, 0 failed.** The dry run
   flipped from 0-of-329 to 327-of-329 once the flags cleared, which is the
   exemption working exactly as designed.

Sections went Queue ~28 → **26**, Backlog ~355 → **41**, Closed 3 → **319**.

**The accepted cost, recorded so nobody rediscovers it as a bug:** all 327 carry
`closed_at` of **2026-08-21**. Anything reading that column —
`ticket_reply_times`, the retention reads, the Insights support panel — shows a
cluster of closures on the day of the repair that reflects this run and not the
business. The original dates were already unrecoverable; the choice taken was a
wrong-but-uniform date over an empty Closed section.

**The new condition this created, which is item 16's shape at larger scale:**
357 tickets are flagged `needs_investigation` and **only 44 are still open** —
auto-close moved the other 313 behind a closed status, and the investigation pass
claims `status = 'open'` only. Those 313 are now reachable solely via
`investigate --include-closed`. Nothing is lost and nothing is urgent: a closed
ticket with a raised flag costs nothing until someone decides those case files
are worth roughly $5. The investigation queue was deliberately **not** run.

**Two level 4 tickets are open and exempt.** The corpus held zero L4 before
2026-08-21; both came out of the newly ingested older mail. L4 is never
auto-closed and never drafted, so they sit in the queue until a person reads
them. **Unreviewed — that is the one item here that wants a human eye.**

## 1. Forwarding has never actually sent a message — and its ledger is now empty too

**Status, re-measured 2026-08-17:** `ticket_forwards` holds **0 rows** and
`category_forwarding` holds **0 addresses**. So the pass cannot route anything at
all today: a null address is the off switch, and every category is off.

**What the ledger used to say**, and what the failure was: 42 messages queued at
`attempts=2`, 0 sent, every attempt returning `ErrorMailboxMoveInProgress` —
Exchange migrating the mailbox between databases, transient and Microsoft-side.
`Mail.Send` is granted and verified working: a direct `sendMail` test to
`onouailhetas@lap-groupe.com` returned HTTP 202 and arrived. Only the `/forward`
action was blocked, because it reads an item from the store being moved.

Those 42 rows are gone with the same rebuild that emptied item 15's table, so the
`unique(ticket_message_id)` guard no longer has a backlog behind it — **a first
real run would forward from scratch**, which changes the blast radius of the "42
messages, some dating to January, going out at once" warning below rather than
removing it.

**Before anything else on this item:** set at least one address, and note that
`/forward` addresses the original message by Graph id, so it is also gated on the
mailbox decision (`README.md` step 3).

**To validate:** once the move completes, `cd agent && npm run forward:dry-run`
then `forward:once`. Confirm the recipient receives the original mail **with its
attachments intact** — a CV arriving as a CV is the entire reason `/forward` was
chosen over composing a new message, and it is the one thing no test covers.

**Also unvalidated:** the three configured addresses all point at the support
mailbox itself (fine for a smoke test). Before real colleagues receive anything,
confirm the first run's backlog behaviour is acceptable — 42 messages, some
dating to January, going out at once.

## 2b. Advice from collections is built and has never answered a real ticket

Shipped 2026-09-16: the collection sync, `advice_collections`, the intersection
in `recommendProducts`, situation PR-29, the reply format and
`/agent-setup/collections`. Everything below was measured by calling the pieces
directly; **no investigation run has used any of it**, and no draft has been
written from it.

- **To validate:** run `npm run investigate` over ticket `b7b276f6` (Martine) and
  check four things — that it matches PR-29, that `recommendProducts` is called
  with requirements drawn from the activated titles, that the products proposed
  are serums rather than the men's cream it produced on 14 September, and that
  the draft names each with its description and skin fit. Then the same over a
  ticket whose requirement nobody has curated, which should route to a person
  with the *Nos soins visage* link rather than improvise.
- **The PR-29 rules are drafts.** Verified to select correctly once approved
  (`by_collection` → propose, `relaxed` → propose with the caveat, everything
  else → a person). Nothing changes on real mail until somebody approves them.
- ~~**Six collections were activated from SQL to test the sync.**~~ **Closed
  2026-09-16**: the owner has curated **22** (10 `category`, 12 `concern`), all
  with an axis and all with fresh membership. The six I guessed are a subset of
  what they chose.
- **The two new screens have not been opened in a browser.** `tsc` and lint are
  clean and the data behind them was checked with SQL, which is not the same as
  the page rendering. **To validate:** open both tabs and switch one collection
  on and off.
- **`cross_sell` has no PR-29 rule.** If a customer names a competitor product
  that happens to resolve to one of ours, the situation matches and no rule
  applies, so it routes to a person. Safe, and left rather than guessed at.
- ~~**The membership refresh is manual.**~~ **Closed 2026-09-16**: the sync runs
  last in the nightly, and `/agent-setup/collections` has a Sync button for the
  cases that cannot wait. There is still no `collections/create` webhook, so a
  collection made in Shopify is invisible for at most a day unless somebody
  presses the button. The read re-checks `products.status`, so a stale
  membership can only ever give a smaller answer, never a dead product in a
  reply.

## 3. Promotion eligibility has never seen a real minimum requirement

All three dev discounts have `minimum_requirement: null` — the thresholds come
from `customer_buys` on the BXGY code instead. The subtotal and quantity branches
of `describeMinimum` and of the basket evaluation are covered by unit tests with
synthetic rows only.

**To validate:** create (or sync) a discount with a real minimum-spend
requirement and confirm `rule_snapshot.minimum_requirement` populates as
`{ type: 'subtotal', amount, currency }`.

**Also unvalidated:** `customer_selection` has only ever come back as
`{ scope: 'all' }`. The `segments` and `customers` branches are untested against
real data.

## 4. Knowledge retrieval bands are calibrated on a small, general library

**Re-derived 2026-08-09** against the labelled retrieval set on 61 chunks:
`ANSWERABLE = 0.60` unchanged (no irrelevant chunk in the run reached it),
`WEAK` moved 0.45 → 0.50 because 0.45 sat below the irrelevant p75 of 0.458.
That is a real improvement on real measurement — restraint 30% → 70%, band
accuracy 44% → 69%, at no recall cost — but it rests on **16 labelled cases**,
and the library is still general: mostly policies and brand pages, with no
delivery or promotions article yet.

**To validate:** after specific content is written and approved, re-run
`npm run eval:retrieval` and `npm run eval:diagnose` and re-do the threshold
sweep. The expectation to test is that *relevant* scores rise as content gets
specific, which would make `WEAK = 0.55` (restraint 90%, band accuracy 81%)
affordable — today it costs a real answer. The bands are named constants in
`retrieval-rules.mjs` precisely so they can be moved.

**Two known gaps in the harness itself**, both making entity accuracy read worse
than the pipeline is: the eval measures the raw code regex rather than the real
`extractCodes` (which filters against the live store list), so precision reads
11%; and product-entity matching returns 0/0, which has not been diagnosed.

## 4c. Evidence needs: step 1 is built, STEP 2 IS NOT

**Status:** the report exists and is stored (`ticket_investigations.evidence_gaps`).
Nothing acts on it. This is deliberate, and it is not finished work.

**What step 2 is**, once the numbers below say the vocabulary can be trusted:

1. **Enforce.** An `answerable` verdict that left a declared need open gets
   downgraded, the same mechanism that already forces `needs_human` on an empty
   `established`. Any open `other_fact` forces it outright.
2. **Steer.** The prompt says *"you still do not have X"* instead of restating
   the whole per-subject checklist every turn.
3. **Exit early.** When every need is satisfied after the opening moves, skip the
   exploration turn entirely — one `gpt-4o` call saved on the common case.

**Do not start step 2 on unvalidated numbers.** A vocabulary that over-declares
would downgrade good case files for reasons about the list rather than the
ticket, and an early exit on an under-declared list would stop an investigation
that should have continued. Step 1 cannot make the agent behave worse; step 2
can.

**To validate, then decide:** run `npm run investigate:dry-run` over a real batch
and read the `Preuves attendues vs obtenues` summary. Four questions:

1. ~~**Is `not_attempted` ever non-zero?**~~ **Answered 2026-08-17: 3.** Across the
   80 stored case files the need states are satisfied **109** · attempted **100** ·
   unavailable **39** · `not_attempted` **3**. The loop is very nearly always
   calling the tools it was allowed, so **step 2's steering is not worth building**
   — the remaining value in step 2 is enforcement and the early exit, and those
   depend on questions 2 and 3 below, which are still open.
2. **Is the model over-declaring?** Needs it names "just in case" inflate the
   denominator and would make step 2's enforcement punitive. Read a sample
   against the emails.
3. **How often is `other_fact` declared, and on what?** That log is the evidence
   for growing the vocabulary. See item 4d.
4. **How often is `checkout_state` needed?** It always resolves `unavailable`
   because the abandoned-checkout tool is not in the registry. A high count is
   the argument for wiring it; a low one settles that it was right to leave out.

## 4d. The 19-fact vocabulary is a first guess and needs revisiting

Written 2026-08-09 from reasoning about the corpus, not from measurement. It will
be wrong somewhere — one gap (`checkout_state`) was spotted while writing the
list itself.

**Revisit once a few hundred tickets have run.** The `other_fact` log says what
could not be named; the per-need satisfaction rates say which needs are declared
constantly and never met (either a missing tool or a need drawn too broadly).

**Costs are not symmetrical, so treat them differently:**

- **Adding a need type is cheap.** Old rows never declared it; old measurements
  stay valid for what they measured.
- **Changing what *satisfies* a need is cheap.** The ledger is stored in
  `tool_calls`, so re-run the predicate over historical rows — no model calls.
- **Changing what a need *means* is medium.** Historical rows carry the old label
  under the old meaning, but the emails are stored, so re-running the decomposer
  re-declares them at one `gpt-4o-mini` call per ticket.
- **The expensive one is trust.** Once an operational decision has been made on a
  number derived from these, redefining the type means that decision rested on a
  different basis than its label implies. That cannot be re-run away.

**And a churning vocabulary means no baseline** — every redefinition resets the
"before". So: let it move freely until the first few hundred tickets have run,
then freeze it before drawing any conclusion from the numbers.

## 4b. Task decomposition has never seen a real email

Built and unit-tested 2026-08-09; **not run against live mail.** 35 tests cover
the pure rules, the model call and the wiring, including a no-regression check
that a single-task ticket produces identical opening moves and an identical
prompt to the pre-decomposition path. But no real ticket has been split yet.

**To validate:** `cd agent && npm run investigate:dry-run -- --show` over tickets
that are known to contain two requests, and check three things:

1. **Is it splitting mail that should not be split?** The prompt says one request
   is the normal case, and the gate (`≥320 chars`, `≥2 ?`, or a second subject
   from the categoriser) fires on plenty of ordinary long emails. Count how often
   a decomposition returns 2+ tasks and read a sample. Over-splitting spends
   model calls and dilutes the case file; it is the failure to watch for.
2. **Are the sub-questions faithful?** A paraphrase that drops the product name
   is handed to the IDF-weighted matcher and matches worse than the raw text
   would have. The verbatim `entities.products` are prepended to defend against
   exactly this — check they are actually being extracted.
3. **Does the skipped-task declaration reach the case file?** A `delivery` half
   of a `product` email must appear under `## Non vérifié` or force
   `needs_human`, not vanish. This is prose in the prompt, not a code guarantee,
   so it is the part most likely to be ignored by the model.

**And the cost has not been measured.** Decomposition adds one `gpt-4o-mini`
call to every long ticket. Check OpenAI usage before the worker runs unattended,
alongside item 9's unmeasured investigation cost.

## 5. Product tools run against a thin catalogue

Of 16 products: 5 have `usage_instructions`, 3 have `active_ingredients`, 3 have
`product_faqs`. The tools return what exists, so a usage question finds nothing
for 11 of 16 — a merchandising data gap, not a code one.

**To validate against a real catalogue:** that IDF weighting still separates
products when there are hundreds rather than sixteen (the `creme`-vs-`led`
weighting is a function of catalogue size), and that `ambiguityMargin = 0.12`
still reports genuine ambiguity without flagging every near-name.

## 6b. The order family was enabled with mismatches unexamined — OPEN AUDIT, and the count has fallen to 8

**Opened 2026-08-13, by decision rather than oversight.** `ENABLED_SUBJECTS` now
contains `order`, `delivery`, `payment` and `return_exchange`.

**Re-measured 2026-08-17:** the resolver now records **8 `mismatch`** (down from 15,
after the `message_email` rule rescued 6), plus **4 `not_found`** and **1
`name_match`** — 13 refusals in total, against 52 confirmed. Read the 8; they are
the cases where the number is real, the sender does not own it, and no address in
the message text ties them to it.

**Why it was judged safe.** A mismatch is an order number that parsed correctly
against a real order and was refused because the requester's email hash does not
own it. `isSafeToWrite()` gates the column, so a refused resolution leaves
`tickets.shopify_order_number` **null**. The agent cannot answer about the wrong
order because it never learns which order that was. The failure mode is not a
wrong answer.

**What it does cost.** On those 15, `getOrderContext` reports `not_resolved`, the
`order_identity` need goes unsatisfied, and the agent asks the customer for an
order number they already sent. Annoying, and visible to the customer.

**The working hypothesis is that the check is too strict** — a gift, a partner
ordering for someone else, a customer writing from a second address. Subjects
like *"RE: remboursement commande #5229"* point that way. If that is right, the
fix is in the resolver's identity rule, not in the data.

**To close this item:**

1. Read the 8. For each, decide whether the requester genuinely owns the order.
   `metadata.order_resolution` holds `status`, `candidates`, `email_status` and
   `suggested_action` per ticket.
2. If most are second-address customers, loosen the rule — `message_email`
   already rescued 6 of the original 15 by hashing every address in the body, so
   the remaining ones are those where no address in the text matches either.
3. Count how many tickets asked a customer for an order number they had already
   supplied. That number is the real cost of having enabled early, and it is the
   one to quote when deciding whether the trade was worth it.

**Do not close this by observing that nothing broke.** Nothing breaking is the
predicted outcome; the open question is how often the agent looked foolish.

## 6. Order-number resolver: logic validated end to end, live matching blocked

**Validated 2026-08-01 with a real-data fixture.** Real dev orders and customers,
real corpus email text with the order number substituted, the real store (so the
order lookup and range check genuinely queried Supabase), run dry. All five
scenarios behaved as expected:

| scenario | result |
| --- | --- |
| right owner, right order | `confirmed` via email |
| someone else quoting that order | `mismatch`, not written |
| no email on the ticket, names agree | `name_match`, not written |
| different email, same name | `name_match`, not written, asks for purchase email |
| different email, different name | `mismatch`, not written |
| order number the shop never had | `not_found` |
| untouched corpus text (`#4009`) | `not_found` |

**The range wording was refined off the back of it.** The check had concluded
that anything outside the synced span was "likely not an order number at all",
which it said about `#4009` — a real order, absent only because the dev store
holds twelve rows. `not_found` was the correct status; that explanation was not
something the data could support, since `max` is always somewhat stale (orders
are created continuously, the sync runs on a schedule).

Now proportionate, per the shop owner's call that the max is genuinely useful for
catching typos while orders older than ~6 months are out of scope:

| candidate vs. synced range | wording |
| --- | --- |
| below `min` | "likely older than the ~6 months of orders we keep" |
| just above `max` (within 25%, floor 500) | "may simply be too recent to have synced" |
| far above `max` | "most likely a typo or a reference that is not an order number" |
| inside the range | "no record, though it falls within the orders we hold" |

The absolute floor matters on a small or freshly seeded catalogue, where 25% of
twelve orders is three. Four regression tests hold these apart.

**What still cannot be exercised** is a real confirmed match on live mail: a dry
run over 488 tickets gives 139 `not_found`, 349 `no_candidate`, **0 confirmed**,
because the corpus quotes 101 distinct numbers from 302 to 70853 and the dev
store holds twelve.

**The digit cap is gone.** Order numbers start around four digits and keep
counting as a store sells, so the original `{3,6}` would have silently stopped
parsing once the store passed 999,999 orders — a failure that reads as "we
cannot find your order" rather than as a bug. Length is no longer treated as
evidence: the parser accepts 3-10 digits behind a `#` or `commande`, and the
**database decides** what could be an order. The store's real
`min(order_number)`-`max(order_number)` is read once per pass and used to say
"70853 is outside this shop's issued order numbers (1001-6300)" instead of a
flat "not found".

**To validate once real orders are synced:** run `npm run orders:resolve:dry-run`
and check (a) the confirmed rate, (b) that no `mismatch` is a false alarm caused
by a customer legitimately writing from a second address, and (c) that the range
check does not call genuine orders out of range while the orders table is still
partially synced — a half-synced catalogue reports a narrower range than the
shop has really issued, which would mislabel real numbers.

**Check (b) answered, 2026-08-12, and it was a false alarm 6 times out of 15.**
Each of the six quoted the order's *registered* address somewhere in the message
while writing from another one — three by forwarding the Shopify order
confirmation, three quoting it another way. Those now resolve as `confirmed` via
`verified_by: message_email` (see `DECISIONS.md` → Order resolution), taking
coverage to 50 of 214 tickets. **The remaining 9 are still unreviewed** and are
the real question: a `mismatch` now means the number is real, the sender does not
own it, and nothing in the message ties them to it.

**Still open on this item:** the six writes are validated only by the dry run and
the unit tests. Nobody has yet read the six tickets to confirm the order written
is the order the customer is actually asking about.

**The order-context bundle has now run over live tickets.** Re-measured
2026-08-17: **52 tickets carry a populated `resolved_context`**, one per confirmed
order number, and `getOrderContext` is the most-called tool in the whole ledger (52
calls across 80 case files). The earlier note that `context:build` "currently
considers zero" is retired.

**Two things are still unread.** Whether the bundle each of those 52 tickets got is
the order the customer was actually asking about — the same human check as the six
`message_email` writes above, over a larger set. And 28 of the 52 have no case file
at all yet, so most of this data has not been exercised by the agent (see the
preamble).

**Tracking is settled rather than blocked:** Shopify has no live parcel status here
(`delivered_at` on 1 order in 2 006, `in_transit_at` on none), so the tool can
report a number and never a state. See `AGENT_INTEGRATION_PLAN.md` § Open questions
for the four ways forward.

## 6c. A product name is being looked up as a discount code — KNOWN BUG

**Found 2026-08-14**, on the third ticket after evidence `details` were switched
on. A `product` ticket produced:

```
promotion_validity   satisfied   not_found   { code: "MASQUELEDVISAGE", found: false }
```

**FIRST DIAGNOSIS WAS WRONG, corrected 2026-08-14 by reading the email.** It
blamed `CODE_PATTERN` (`\b[A-Z][A-Z0-9]{3,}\b`) for matching a capitalised
product name. The source message contains **no all-caps run of four characters
anywhere** — the customer wrote « votre Masque LED visage » in ordinary case, and
`extractPromotionCodes` correctly found nothing, which is why
`promotion_identity` reads `none`.

**The model invented the argument.** With no code extracted, it called
`lookupPromotion({ code: 'MASQUELEDVISAGE' })` — a code-shaped string it composed
from the product name in the text — and the tool dutifully reported `not_found`,
which `evidence-rules` recorded as `promotion_validity: satisfied`.

So the regex is innocent and tightening it would fix nothing. The fault is a tool
argument that quotes the customer without being the customer's words.

**It found itself.** The finding alone reads as unremarkable; only the detail
shows the subject is nonsense. That is the argument for details generally, and
it is why this is filed rather than forgotten.

**Harm today is small and not zero.** The verdict was `answerable` either way, so
nothing wrong reached a customer. But a satisfied need is a need the loop stops
collecting, and `promotion_validity: not_found` is a branch answers key on — an
answer set could select "your code does not exist" for someone who never quoted
a code.

**THE FIX, and it generalises past promotions:** a tool argument that purports to
quote the customer must actually appear in the customer's message.
`lookupPromotion` now refuses a code absent from the ticket text and reports
`no_code_in_message` rather than looking it up, so a fabricated argument produces
no finding at all instead of a false one.

That rule is already the codebase's instinct elsewhere — the decomposition's
`entities` are "the one part the model was told to copy rather than rewrite", and
`promotion-lookup.mjs` says outright that when no code is named the tool "says so
rather than guessing which of three active promotions was meant". Guessing was
still reachable, just from the model's side of the boundary rather than the
tool's.

**What it deliberately does not do:** block the model from asking what offers
exist. `listActivePromotions` is the honest path for "is there something else I
could give this customer", which is a real support move and stays available.

**A second wrong guess, corrected by reading the whole email 2026-08-14.** This
entry previously called the routing suspect — "the decomposer split a *product*
ticket into a `promotions` task at all". It did not mis-split. The customer's
last paragraph asks outright: « avez-vous une offre ou une remise en cours sur ce
masque, ou un code promotionnel dont je pourrais bénéficier ? » Binding the
promotion tools was correct.

**And the agent answered that question well.** `listActivePromotions` found
`UKLED20` — 20 % off this exact mask — and the case file established it. That is
the propose-an-alternative-code case working on real mail.

**So the fault is one spurious call, not a misrouted ticket.** Having already
answered the promotion question, the model made an extra `lookupPromotion` with a
code name invented from the product. It cost a tool call and left a junk
`promotion_validity` finding; nothing a customer would see changed. The guardrail
above removes the finding. Whether the extra call is worth chasing further is a
budget question, not a correctness one.

## 7. Two sync gaps that would each close a real check

- **Order-level discount codes.** `orders` stores `total_discounts` (an amount),
  never which codes were applied, so `applies_once_per_customer` can be stated as
  a rule but never verified. Fixable in the orders sync query.
- **The live basket.** Not fixable: there are no cart tables and the Admin API
  does not expose an in-progress cart. The abandoned-checkout lookup is the
  partial substitute, and only for customers who reached checkout.

## 8. Automatic customer resolution HAS run — the link rate is 145 of 214, and nobody has spot-checked it

**Status, re-measured 2026-08-17:** it has run for real against the live table.
**145 of 214 tickets carry a `customer_id`** (68%), against 58 201 synced
customers. The premise this item was written under — a 15-customer dev store making
the match rate meaningless — is gone.

**What is now worth checking is correctness, not coverage.** Any ticket linked to a
customer whose address does not match the requester is a hash collision or a
denylist gap, and it is the kind of bug that quietly puts one customer's order
history in front of another's email. Spot-check a sample of the 145 by comparing
`ticket_first_inbound.from_email` against the linked customer's address.

**The three questions below are still worth reading off a dry run**, which now
reports on the 69 unlinked rather than on all of them: `cd agent && npm run
customers:resolve:dry-run`.

1. **How many tickets are refused as `not_a_customer_address`.** These are the
   contact-form messages whose body did not parse, leaving Shopify's mailer as
   the requester. The count is a direct measure of the parser's blind spots on
   live mail — the ingestion fix took the worst hash collision from 73 tickets
   to 8, and this number should be in that neighbourhood. If it is large, the
   fix is in `contact-form.mjs`, not here.
2. **That `no_match` dominates and that this is expected.** A form-entered
   address is frequently not the address the Shopify account was created with,
   which is unresolvable by design — the tool can only match what the customer
   typed. Worth measuring before anyone treats an unlinked ticket as a fault.
3. **That the daily retry does not thrash.** After a real (non-dry) run, a
   second pass minutes later must report every ticket as `deferred` and write
   nothing. That gate is what keeps a 60-second poll from rewriting a metadata
   row per unmatched ticket per minute.

**The "565 tickets" this item was written against no longer exists** — the live
table holds 214. Read the counts above rather than any figure quoted from that
larger corpus.

## 9. The investigation agent has run, and what it produced is not yet judged

**Status, re-measured 2026-08-17:** run for real on **80 tickets** — 15
`answerable`, 16 `needs_customer_input`, 49 `needs_human`. **70 of those 80 sit on
tickets that are still live** (48 `awaiting_human`, 13 `awaiting_customer`, 9 open
and `answerable`); the other 10 were auto-closed. The 113 tickets still carrying
`needs_investigation` are **not a backlog** — every one is closed and unreachable
(item 16).

| Shape of the 80 case files | |
|---|---|
| median `established` claims | 2 overall, **3** on an `answerable` verdict |
| median `unverified` / `missing` / `do_not_claim` | 2 / 0 / 2 |
| case files with **0** established | 12 — every one forced to `needs_human`, which is the rule working |
| `answerable` by level | L1 3 · L2 10 · L3 2 |
| `answerable` by subject | promotions 5 · product 4 · delivery 3 · order 3 |
| `answerable` carrying prohibitions | 10 of 15 |

Its guardrails were checked against what was actually written: **0 unsourced
claims stored, 0 claims dropped, 0 internal handoffs reaching a drafting
projection, and a maximum of 3 tool calls in any run against a ceiling of 6.**
Those are mechanical properties, and they hold.

**`needs_human` is 49 of 80 (61%), up from 25 of 40.** The expected cause is
unchanged and is now measurable: retrieval has **zero chunks** in `delivery`,
`order`, `promotions`, `payment` and `product_stock`, so for the highest-demand
subjects there is genuinely nothing to answer from. If it stays this high after
that content is written, the cause is the agent.

**What has not been checked is whether the case files are any good.** Nobody has
read a set of them against the emails that produced them and said "yes, a writer
could reply from this". That is a human judgement and it is the only one that
matters here — every mechanical check above can pass while the content is thin.

**To validate:** `cd agent && npm run investigate -- --dry-run --limit 10 --show`
and read the ten dossiers next to the original emails. Three questions:

1. **Is anything in `## Établi` actually false?** This is the one failure that is
   worse than no case file at all, because the drafting agent will treat it as
   ground truth. The ledger check proves a tool *ran*; it cannot prove the model
   read the tool's answer correctly.
2. **Is `needs_human` being used as a shrug?** 25 of 40 is high, and the expected
   cause is the knowledge library — retrieval reports `weak` or `none` on most
   product questions today, so there is genuinely nothing to answer from. If it
   stays this high *after* the ~46 messages' worth of product content is written,
   the cause is the agent, not the library, and the prompt needs the work.
3. **Do the `## Non vérifié` entries belong there?** The line between "the
   customer asserted this" and "a tool established this" is the agent's core
   discipline, and a model putting real tool output under *non vérifié* is
   throwing away evidence as surely as the reverse is inventing it.

**The order family is no longer dormant.** `order`, `delivery`, `payment` and
`return_exchange` are in `ENABLED_SUBJECTS` and all 52 tickets carrying a confirmed
order number have been investigated. **The ten-day stale-parcel trigger still
cannot fire**, and that is now settled rather than pending: `delivered_at` is set
on 1 order in 2 006 and `in_transit_at` on none, so there is no timestamp to do the
arithmetic on. See `AGENT_INTEGRATION_PLAN.md` § Open questions.

**And the cost is not yet measured.** 40 runs on `gpt-4o` at 1-3 tool calls each
is cheap; 565 tickets re-investigated on every customer reply is a different
number, and nobody has looked at it. Check the OpenAI usage for these runs before
the worker is left running unattended.

## 10. The nightly's new timeout, page size and stale-row sweep have not run unattended

Three changes went in on **2026-09-12** after the run of that morning was killed at
the 60-minute cap: `timeout-minutes: 180`, `--page-size=50` on the nightly, and
`failStaleIntegrationEvents` closing rows a killed run leaves on `processing`.
Unit tests cover the sweep; the live behaviour is unproven.

**What is measured.** Single pages against the live shop, 2026-09-12: customers
378 ms at `first:10` / 443 ms at `first:50`; orders 1054 ms / 1359 ms; `first:100`
answered on both connections without exceeding query cost.

**PROVEN THE SAME AFTERNOON, by a run started by hand rather than by the schedule.**
The sweep closed both stuck rows on its first outing (30 August and 06:42 that
morning), each now `failed` and carrying its reason. The sync wrote 58,359
customers and 5,997 orders, and `orders` reached **#6997, created 11:48** — the
two-day gap is closed.

**And it caught a mistake in the same change.** At `--page-size=50` the product
query priced at 1003 against Shopify's 1000-point ceiling and was refused, so the
run died after orders, before products, promotions and the content catalogue. Now
clamped by `PRODUCT_MAX_PAGE_SIZE = 25` (measured live: 30 passes, 40 and 50 are
refused) and re-run by hand — 116 products, 329 promotions, 35 content sources.

**AND THEN A WHOLE NIGHTLY RAN, END TO END: `completed` in 26.0 minutes**, against
71 before the page size changed and a 180-minute cap. Counts carried all five
sources — 58,360 customers, 5,998 orders, 116 products, 329 promotions, 35 content
sources — and `orders` reached #6998. Sustained throttling is therefore priced in
rather than guessed at, and 180 minutes is generous rather than merely enough.

It also ran with no stale rows to close, and printed no sweep line: the sweep fires
on what actually died, not on every start.

**CLOSED 2026-09-13.** The unattended run on GitHub's own runner `completed` in
**35.7 minutes** with all five sources in its counts (58,365 customers, 6,000
orders, 116 products, 329 promotions, 35 content sources). Slower than the 26.0
minutes this machine took — a shared runner is slower — and still a third of the
180-minute cap, against the 60 that was killing it.

**One thing the two unattended runs agree on and it is not good: the schedule is
hours late, consistently.** `0 2 * * *` produced a 06:42 start on 12 September and
06:59 on 13 September — about five hours adrift, twice, which is too consistent to
read as random queueing. 02:00 UTC on the hour is one of the most contended cron
slots on GitHub's shared runners. An uncommon minute off the hour (say `37 3 * * *`)
is the cheap thing to try, and the next two runs are the measurement. It did not
cause the failures, and now that webhooks carry order freshness it costs less than
it did — but a reconciliation pass that lands at breakfast is not the one that was
designed.

**The check that closed this, run after the 02:00 UTC run of 2026-09-13:**

- the new `integration_events` row should be `completed`, not `failed` and not left
  on `processing`. `finished_at - started_at` is the number that says whether 180
  minutes is generous or merely enough — against the 71 minutes the old page size
  took;
- `counts` should carry all five sources, not just customers and orders. Products
  at 116, promotions at 329 and the content catalogue at 35 are what a run that got
  past the cost ceiling looks like;
- `max(orders.shopify_created_at)` should reach that night, from #6997 now.

## 11. The order webhook endpoint has never been called by Shopify

Built 2026-09-12: `/api/webhooks/shopify`, `scripts/lib/shopify-order-webhooks.mjs`,
and both subscription blocks in `shopify.app.toml`. 14 unit tests, `tsc` clean,
and `fetchOrderByLegacyId` checked against the live shop (#1011 came back whole; a
nonexistent id returned null).

**AND IT WAS WRONG, exactly where this said it would be.** Probing the deployed
endpoint with a correctly signed body returned 401. The cause was not the secret
but the header reader: `request.headers` is a `Headers`, `Object.entries` on one
is `[]`, so no signature was ever found and every delivery — real or forged — got
the same 401. Fixed, and both suites now assert it with a real `Headers` rather
than a plain object. The signed probe is the check to re-run after deploying.

**PROVEN END TO END at 15:41 UTC on 2026-09-12, by Shopify itself.** Two deliveries
Shopify originated — identifiable by the `x-shopify-triggered-at` header, which
only Shopify sets — both `completed` with `counts = {"orders": 1}`. Order #6919
went from a copy a week old to current in seconds: `tags []` after the tag was
removed, `shopify_updated_at 2026-09-12T15:41:12`. The assumption the probe baked
in is therefore confirmed: **app-config webhooks are signed with the client
secret**, and `SHOPIFY_WEBHOOK_SECRET` is correctly left unset.

The retry backlog behaved as documented too: the delivery made while the endpoint
was still returning 401 arrived on its own once the fix deployed, 10 minutes after
it was first attempted.

**This item is closed, and the stream has now run unattended overnight.** Twelve
Shopify-originated `order_webhook` rows by the morning of 2026-09-13, **all
`completed`, none failed**. Order **#7001** was created at 09:16 and synced within
seconds — by the webhook, not the sync, which had finished at 07:35. That is the
whole point of the feature, working on a real order nobody staged.

`orders/create` and `orders/paid` both fired for the first time on that order,
alongside `orders/updated`. **Still unexercised: `orders/cancelled`,
`orders/fulfilled` and `refunds/create`.** `refunds/create` remains the one to
watch, since it is the only topic whose payload needs `order_id` rather than `id`
— covered by a unit test, never by a real delivery.

**Blocked on two things only a person can do:** the deployed URL in place of
`REPLACE-ME` in both `[[webhooks.subscriptions]]` blocks, and `shopify app deploy`.

**The check, once a real delivery has been made** — place or edit a test order, then:

- an `integration_events` row with `event_type = 'order_webhook'`, `status =
  'completed'` and `counts = {"orders": 1}`. A row that says `failed` with an HMAC
  error means the secret is wrong; NO row at all means the request never arrived,
  which is Deployment Protection or the middleware, not the handler;
- that order's `synced_at` in `orders` within seconds of the change, not at the
  next nightly;
- Shopify's own delivery log (Partners → the app → Webhooks) showing 200s. A 401
  there with a row here is impossible; a 401 there with no row is the signature.

**Then remove `SHOPIFY_ADMIN_API_ACCESS_TOKEN` from the question:** with it set,
each webhook reuses the stored token; without it, `createShopifyClient` mints a
fresh one per delivery, which is a second Shopify call on every webhook. Worth
measuring before the volume matters.

## 12. `import:exemplars` overwrote a dashboard-authored situation — INCIDENT, 2026-09-17

**What happened.** A new situation was written into `Email-Example-Queries.md`
under the key `P-21` and imported. `P-21` already existed in the database —
authored in the dashboard on 2026-09-04, approved, answer set `promotions`, and
absent from the document. The importer upserts on `(shop_id, exemplar_key)`, so
it replaced that row's `canonical_question`, `category`, `request_kind`,
`requirement_needs`, `demand_message_count` and `source_note`, and overwrote its
four phrasings in place.

**What it cost.** The old text. Nothing else: `approval_status`, `answer_set` and
`collection_mode` are never written by the importer, both rules
(`p21_offre_produit`, `p21_offre_en_cours`) live in another table and were
untouched, and **no ticket was affected** — no investigation had ever matched
P-21, so nothing was drafted or answered from it.

**How it was repaired.** `CHANGELOG.md` (2026-09-04) and `DECISIONS.md` § "An
empty offer dropdown says nothing" record the situation in prose, which is how
the canonical question and two of the three variants were recovered verbatim:
« Avez-vous une offre ou un code promotionnel en cours ? », the anchor ticket's
« avez-vous une offre ou un code promotionnel dont je pourrais bénéficier ? »,
and the product-scoped form the decomposer produced. The fourth phrasing ("a
customer waiting for a promotion before ordering") was described but never
quoted, so it is a REWRITE and `source_note` on the row says so. The new
situation was moved to `P-22`.

**The hole this leaves open.** `import-exemplars.mjs` only detects duplicate keys
WITHIN the document (`parseExemplars` warns and keeps the first). It has no idea
which keys exist in the database, so any key created in the dashboard can be
silently replaced by a file import. The fix — refuse to write a key that exists
in the database but not in the document, unless a flag says to adopt it — is NOT
built. Until it is, check `select exemplar_key from support_exemplars` before
adding a key to the document.

**A second, smaller lesson.** The prose documents were the only backup. That they
were enough is luck, not a system: a situation authored in the dashboard and
never written about would have been unrecoverable.

## 13. The attachment repair has run; what it uncovers has not been judged — 2026-09-20

**The fix is proven, the consequences are not.** `hasAttachments` is false for an
inline-only message, and three readers treated that as "nothing attached" (see
`CHANGELOG.md` → *A customer's inline photo was invisible to everything* and
`DECISIONS.md` → *`hasAttachments` is not evidence of absence*). The backfill has
since run over the whole corpus: **292 of 292 rows filled, 0 failed, 0 gone, 25
carry a photo**, and `ticket_messages.attachments` is now non-null everywhere.

**What is proven.** That the rows can be filled, and that `d48f1c08`'s 3.6 MB July
photo is on the record. Verified by query, not inference.

**What is not.**

1. **The photo counts in `DECISIONS.md` are stale.** « 7 carry a real photo, 36
   mention one and attached nothing, 160 neither » was measured over 203 tickets
   from the *flagged* rows only. 25 messages now carry a photo. **Check:**
   re-measure the three-way split across tickets and correct that paragraph.
2. **The furniture rule has not been re-judged against inline images it never
   saw.** The 50 KB floor plus name pattern was calibrated on the old set. The
   backfill's own output already shows one marketing banner —
   `bannières mails (16 × 3 cm) (3).png`, 87 KB — counted as a photo. **Check:**
   list the 25 and confirm each is customer evidence rather than furniture.
3. **One case file has been rebuilt on the new data: `d48f1c08`'s, and it now
   works.** `order` gained `checkPhotoEvidence`, `checkPhotoEvidence → attached`,
   and « Le client a joint une photo à son message » is an established fact where
   the dossier used to say the photo was not available. **Every other ticket whose
   messages now carry a photo is still reading a case file built before the
   repair. Check:** find them and re-investigate —
   `select distinct ticket_id from ticket_messages where jsonb_array_length(attachments) > 0`,
   intersected with `ticket_investigations.investigated_at < 2026-09-20`.
4. **`not_checked` has never been produced by a real run.** Post-backfill it can
   only appear where mail has left the mailbox, which is currently zero rows.
   Its behaviour — absent from `ASK_ANSWERED_BY`, so the ask still happens — is
   covered by unit tests and nothing else. **Check:** confirm on the first run
   that produces one.

## 14. The new Insights panels and the sales report have not been looked at — 2026-09-22

Overview, Marketing & funnel, the stock card, the month picker and the monthly
report are type-checked, linted, unit-tested, and every service was run against
the live database (August 2026, September in progress, 30 days, all time,
Amazon). What that cannot prove:

1. **Layout.** No page was opened in a browser. **Check:** open
   `/insights/overview?month=2026-08` and `/insights/marketing`, narrow the window
   to phone width, and download the August report from Overview; open the file
   with scripts on (tabs, MoM / YoY) and as an email attachment preview (all
   sections, MoM deltas).
2. **Stock that is not tracked reads as out of stock.** Five active products are
   listed out of stock, including two samples; a product Shopify does not track
   inventory for would read 0 as well. **Check:** confirm each of the five in
   Shopify admin, and whether any should be excluded.
3. **Amazon units look low** — 2 paid units over 9 Amazon orders in August 2026,
   because most Amazon lines carry no `product_id`. The Sales panel counts them
   the same way. **Check:** read three Amazon orders' `line_items` and decide
   whether units should fall back to the line quantity.
4. **The report takes ~8 s to build** (14 reads over 3 periods, 12 months and
   products). Fine for a download; revisit if it is ever built inside a request
   with a timeout.

## 15. The storefront figures are live on the panels, and unverified against the admin — 2026-09-23

`npm run probe:analytics` settled what ShopifyQL answers; the panels, the report
and `web/lib/server/insights/analytics.ts` now read it live at render time
(sessions, conversion, pageviews, bounce, channels). Measured against the live
store across every range and both marketplaces. What is **not** settled:

0. **The admin check has now found THREE errors, which is the argument for
   doing it on every new figure.** Bot traffic in the denominator (below), an
   AOV built on Total sales rather than net sales, and a funnel this repo
   declared impossible while it was a column name away. None was findable by a
   test: each figure was internally consistent and agreed with every other
   figure on the page. **Check:** before any new Shopify-sourced metric ships,
   read the same window in Analytics → Reports and compare.

1. **CLOSED 2026-09-23, and it found a real error.** The owner read 25 Aug –
   23 Sep in the admin: 5,076 human sessions, 125 completed checkouts, 2.46%.
   The panels read 6,839 at 1.89% — because `sessions` counts bots and the admin
   counts humans. Every sessions query now carries
   `WHERE human_or_bot_session = 'human'`, and the same window reads **5,148 at
   2.43%** against the admin's 5,076 at 2.46%; the residual is the current day
   moving between the two readings. **What remains:** re-check one CLOSED month
   (nothing moving) and confirm it lands within a whisker, and check whether the
   bot share is stable — it was 25% over this window, and a month where it
   swings is a month where a trend read from it misleads.
2. **The clock is reasoned about, not proven.** An hour series for this shop
   starts at 22:00Z, which is 00:00 Paris, so ShopifyQL days look like shop-clock
   days and are treated as such. **Check:** compare one day either side of a
   month boundary against `insights_orders_series`, and a DST weekend.
3. **Session history starts before the storefront was busy.** Monthly sessions
   exist from Sep 2024 (0, then 7, 71, 13, 15) and only reach thousands from
   March 2025 — the same ramp the orders show. **Check:** confirm those early
   months are real rather than a partial rollout, or the report's YoY divides by
   a number nobody trusts.
4. **Nothing yet proves the failure path in a browser.** The timeout, the
   refusal and the marketplace block are unit-tested and were exercised by the
   Amazon filter; a real Shopify outage has not been seen. **Check:** point
   `SHOPIFY_STORE_DOMAIN` at an unreachable host once and confirm the panel
   renders with blocked cards rather than an error page.
5. **AOV and net sales now depend on a live read.** When Shopify cannot be
   reached the AOV card falls back to Total sales ÷ orders and says which
   formula it used; net sales and the bridge render blocked. Seen twice in
   testing through transient local network failures. **Check:** confirm the
   fallback label is visible enough that nobody quotes the fallback as Shopify's
   figure.
6. **The line-revenue caption is untested against a reader.** Product, country
   and promotion revenue are VAT-inclusive line totals (€9,608.95 for August)
   and will not sum to either headline. **Check:** ask someone who did not build
   it whether the caption makes that obvious.
7. **The five-minute cache is per process.** Serverless means several instances,
   each with its own copy, so two readers can see figures minutes apart while
   both are within TTL. Acceptable for traffic figures; worth knowing before
   anyone reports a discrepancy as a bug.

## 16. Stored session months and the streamed Shopify cards — 2026-09-24

The numbers are verified (12 windows, new path vs. a direct ShopifyQL query, identical on sessions, conversion, net sales, AOV and orders — see `DECISIONS.md` § "Closed months of sessions are stored"). What is **not**:

1. **Nobody has watched the panels stream.** Types, lint and tests pass; the Suspense boundaries have not been rendered in a browser. **Check:** open Overview on 6 months and 1 year with the cache cold: database cards at once, Net sales and AOV first, sessions next, no card blank and no "could not be read".
2. **Switching ranges quickly.** **Check:** 1 year → 7 days → 24 hours → 6 months within one minute; every card fills (some after waiting for the minute to reset), none blocks.
3. **The nightly step has not run unattended.** **Check:** after the next scheduled run, `storefront_session_months.fetched_at` is that night and the run's counts carry `storefront_session_months: 36` with no `storefront_months_error`.
4. **Restatement is unmeasured.** **Check:** watch `storefront_months_restated` for a month; a closed month outside the live window that keeps changing means `LIVE_MONTHS` should grow.
5. **The to-the-second windows against the admin.** **Check:** read "last 7 days" and its comparison in Shopify Analytics and compare net sales both ways.

## 17. Klaviyo — 2026-09-25

Built and unit-tested against Klaviyo's documented shapes, never against the account.

1. ~~**The first real sync.**~~ **Closed 2026-09-25.** `npm run sync:klaviyo` → `{"flow_days":1227,"campaigns":366,"backfill":true}`, ~3 minutes, waiting out Klaviyo's rate limit six times. Stored: 4 flows over 2025-09-26 – 2026-09-25 (295 clicks, €12,916.61), 366 email campaigns all named and dated (360 with a click, €120,330.55). Last 30 days on the card: 27 of 28 listed, €10,616.21. Found and fixed: campaign dates were cut in UTC, so a 00:00 Paris send showed the day before.
2. **Figures against Klaviyo's own dashboard.** **Check:** one campaign's recipients, unique clicks and revenue on the card against its Klaviyo report; one flow's last-30-days revenue against Klaviyo's flow analytics (same conversion metric).
3. **Campaign timeframe semantics.** Assumed: the values report's timeframe selects campaigns by send date and returns their whole performance. **Check:** a campaign sent ~11 months ago appears with its full revenue, not only recent days.
4. **The nightly step unattended.** **Check:** after the next scheduled run, `klaviyo_connections.last_sync_at` is that night, and the run's counts carry `klaviyo_error: null`.

## 18. The mail layer: send path and Graph webhook — 2026-09-28

Built and unit-tested; nothing below has run against the real mailbox.

1. **Migrations 46 and 47 applied 2026-09-28** (both reported applied, PostgREST schema reloaded). **Still to check:** `npm run db:apply:migration supabase/migrations/46_mail_jobs.sql`, then `47_outbound_actions.sql`. Then `npm run mail:status` (agent) prints the switches, empty queues and no subscriptions, and the next poll logs no `mail_jobs.claim_failed` / `outbound.confirm_failed`.
2. **`Mail.ReadWrite` granted 2026-09-28** (confirmed by the business). **Check:** the first send (item 3) creates its reply draft without `ErrorAccessDenied`. A missing permission shows as `outbound.retry` … `ErrorAccessDenied`, then `failed`.
3a. **A held draft first.** **Check:** with `OUTBOUND_SEND_ENABLED=true` and `OUTBOUND_STOP_BEFORE_SEND=true`, approve one draft on a test thread. One reply draft appears in the support mailbox's Drafts folder: threaded under the customer's message, To = the answered message's `from_email`, body as approved. Nothing is in Sent Items. The ticket reads « Reply draft created … Not sent yet ». Sending it from Outlook turns it « Sent » after the next poll.
3. **The first real send.** Assumed: `createReply` + PATCH threads the reply under the customer's message with our To line, and the immutable draft id equals the Sent Items copy's id. **Check:** on a test thread you own, with `OUTBOUND_SEND_ENABLED=true`, approve one draft. Then exactly one message in Sent Items, threaded, To = the answered message's `from_email`. The next poll moves the action to `sent_confirmed` and the draft to `sent`, and approving again is refused. Also a contact-form ticket: the reply goes to the form's address, not Shopify's.
4. **The uncertain-send path.** **Check:** stop the worker between `send_requested` and confirmation (or delete the Sent Items copy's ingestion by hand on a test row): the next run calls `findSentMessage` and sends nothing twice.
5. **The webhook, once deployed.** **Check:** set `MAIL_WEBHOOK_URL`, run one poll: two `mail_subscriptions` rows, Graph's validation handshake answered. A test email to the support address produces `ingest.woken_by_job` within `JOB_CHECK_INTERVAL_MS` of the notification. Let a subscription come within 24 h of expiry: it is renewed.
6. **`SUPPORT_MAILBOX` is the support address** before sending is switched on (AGENT_INTEGRATION_PLAN records it once pointing at a personal mailbox). Replies go out from whatever it names.

## 19. « Edit case »: human overrides — 2026-09-29

Built and unit-tested. Migration 48 applied 2026-09-29; no correction has been made on a real ticket yet.

1. ~~**Apply migration 48 before deploying.**~~ **Closed 2026-09-29.** Applied with `db:apply:migration` and the schema reloaded. Read back: 1,003 tickets, 0 with an override; `ticket_overrides` empty, RLS on; `ticket_queue.overrides` present. Through PostgREST, `COLUMNS.ticketQueue` and `COLUMNS.ticketForInvestigation` both return `overrides`. **Still to check:** open /tickets on the deployed dashboard; the queue loads.
2. **No case version moved on apply.** **Check:** `select count(*) from case_current` before and after a full `fold:once -- --all`: `versionsRaised` is 0, because no ticket carries an override yet.
3. **The PostgREST jsonb equality filter.** `applyOverrides` filters on `overrides=eq.<json>`. Assumed: PostgREST casts the value to jsonb and compares semantically. **Partly checked 2026-09-29:** `overrides=eq.{}` matches an untouched ticket through PostgREST. **Still to check:** a SECOND Save on a ticket that already carries an override succeeds (a non-empty object compared as jsonb, not as text), and a Save from a stale page is refused with « This ticket changed since you opened it ».
4. **One situation correction, end to end, on a test ticket with a pending draft.** **Check:** on Save, `case_current.version` rises by one, the pending draft becomes `stale / case_changed`, `needs_investigation` is true and `ticket_overrides` has one `set` row. On the next poll, the new `ticket_investigations.exemplar_match` reads `verdict: 'human'`, `resolved_from: 'person'` with the chosen key; its rule is re-selected, and a new draft is written for the new version. An outbound action on the old version, if any, is cancelled `case_moved`.
5. **A category moved out of scope.** **Check:** move an open ticket's category to one `isInvestigable` refuses. The Save says a person answers it, `needs_investigation` stays false, and the draft is withdrawn.
6. **The categoriser keeps a correction.** **Check:** on an overridden ticket, a customer reply re-categorises it. The column keeps the person's value, and `overrides.<field>.ai_value` holds the model's new reading.
7. **A held state.** **Check:** set State = Open on an `awaiting_customer` ticket. The next polls leave it open. The customer writing again lets the fold move it.

## 20. Manual replies and formatted replies — 2026-09-30

Built and unit-tested. Migration 52 applied 2026-09-30 and read back (the four columns, both indexes; the 3 existing actions untouched). Nothing below has been done on screen or through the real mailbox.

1. **The grey, then the step aside.** **Check:** with `OUTBOUND_SEND_ENABLED=true` and `OUTBOUND_STOP_BEFORE_SEND=true`, approve a draft and go back to the ticket: the draft is grey with no buttons. After the next poll (within ~15 s of it, without a reload) it is replaced by « The approved reply is in the support mailbox's Drafts folder… » and a « Create draft » button.
2. **A manual reply, held.** **Check:** « Create draft », type a line with **bold**, a bulleted list and a link on selected words; « Draft in Outlook ». One reply draft in Outlook's Drafts: threaded under the customer's latest message, To = its `from_email`, formatting and link intact, no attributes but `href` in its HTML. `outbound_actions` has one `manual` / `manual_reply` row with `draft_id` null.
3. **Paste.** **Check:** paste a paragraph from Word and one from a web page. The box shows only bold/italic/underline/lists/links, and the Outlook draft matches the box.
4. **The draft's link.** **Check:** approve (without editing) a draft that carries a `[[ici]]` marker. The Outlook draft has « ici » as a link to the rule's address, not the brackets.
5. **An unchanged edit is not an edit.** **Check:** Edit a draft with a marker, save without changing anything: no `ticket_draft_edits` row (the text folds back to the same `[[marker]]`).
6. **No agent pass.** **Check:** after a manual reply is confirmed from Sent Items, `llm_usage` gains at most the Case Manager reading for that message (`pass = 'casework'`), and no `investigate` or `draft` row for the ticket until the customer writes again.
7. **The customer wrote meanwhile.** **Check:** open a ticket, have the customer write, then send a manual reply from the stale page: it is refused with « The customer has written again… ».

## 21. Snooze — 2026-09-30

Built and unit-tested. Migration 54 applied 2026-09-30 and read back through PostgREST (empty table).

1. **Apply 54.** **Check:** `ticket_snoozes` exists with its three indexes; `/tickets` loads with an empty Snoozed tab.
2. **A manual snooze.** **Check:** on an open ticket, Snooze → « Until the customer replies » with a note. The ticket leaves Queue, the next one opens, and it is in Snoozed with « Snoozed · back … ». Reopen it: the banner reads « Waiting for the customer », the date, « Snoozed by a person » and the note. The menu showed « No delay set » until `customer_reply_wait_days` was saved in Agent Setup.
3. **A new message wakes it.** **Check:** have the customer answer a snoozed ticket. After the next poll it is back in Queue with « Back: the customer wrote », and its row in `ticket_snoozes` has `wake_reason = customer_message`.
4. **The deadline.** **Check:** snooze a ticket « Later today ». About 3 h later, after the next poll, it is back with « Back: snooze time reached ». No `llm_usage` row appeared for it.
5. **Automatic snooze on send.** **Check:** with `AGENT_AUTO_SNOOZE=true` on the full worker and `customer_reply_wait_days` set, approve a reply that asks the customer something. Nothing snoozes while it waits in Outlook's Drafts. Once it is sent and read back from Sent Items, the ticket moves to Snoozed, marked « Snoozed by the agent ».
6. **Waiting on Deret.** **Check:** a ticket where we wrote to the 3PL (a partner check opened by that message) snoozes on the partner until `partner_check_overdue_days`. A ticket whose partner check only a rule opened stays in the queue.
7. **An order update.** **Check:** a ticket snoozed on a partner about an order wakes « Back: the order was updated » when that parcel's status changes in Shopify. A price or tag edit wakes nothing.

## 22. Company policies — 2026-09-30

Built and unit-tested. Migration 55 applied 2026-09-30 and read back through PostgREST: three empty tables, `company_policies` = `[]` on existing case files. The library is empty until the owner writes it.

1. **Apply 55.** **Check:** the three tables exist and `ticket_investigations.company_policies` reads `[]` on existing rows. Agent Setup shows **Policies** before Rules, empty.
2. **Write one.** **Check:** create `delivery_time_policy` with `{dispatch_days}` in its text. Save a change: version 2, and a row in `company_policy_versions`. Saving from a second tab opened before that save is refused (« changed meanwhile »).
3. **Link it.** **Check:** on Rules → D-07, add it under Linked policies. The library's « Used by » names D-07. On a D-07 rule it shows greyed as inherited.
4. **Situation link.** **Check:** in « Test the agent », ask « combien de temps pour être livré ? ». The transcript shows `getPolicy` as an opening move, the draft quotes the policy, and the ticket page reads « policies used: delivery_time_policy v2 (situation) ».
5. **Fetched by the agent.** **Check:** a delivery-problem message that adds « et normalement c'est combien de jours ? » on a situation not linked to it shows `getPolicy` called by the model, with source « fetched by the agent ».
6. **Central edit.** **Check:** change the policy's text and redraft: the new text is in the prompt, and `prompt_inputs.company_policies` has the new version.
7. **Unset parameter.** **Check:** a policy quoting a parameter with no value is not shown to the agent or the draft, and a `policy_parameter_unset` / `company_policy_dropped` warning is logged.

## 23. Policy search path and « Core setup » retired — 2026-10-01

1. **Apply 56.** Done 2026-10-01: no situation declares `policy_answer` any more (read back). **Check:** saving an article with a non-brand `core_topic` is refused.
2. **Knowledge list.** **Check:** with more articles than fit, the left list scrolls inside its panel, and the last article and « Create new » can be reached. No « Core setup » section; the Brand voice section is still there; « Other » is the last group.
3. **Delete a tested article.** **Check:** an article used in a « Test the agent » run deletes without an error, and the run stays in its history with no article verdict.
4. **D-33 with its policy.** **Check:** in « Test the agent », « Livrez-vous en Suisse ? » reads `delivery_location_policy` as an opening move, selects `d33_livraison_documentee`, and the draft answers on Switzerland only.
5. **The fallback.** **Check:** switch `delivery_location_policy` off and ask again: `d33_livraison_non_documentee` is selected and the ticket goes to a person. Switch it back on.
6. **D-07.** **Check:** « Quels sont vos délais ? » selects `d07_delais` with `dispatch_time_policy` attached; with it off, `D07_reponse_generique` (which also offers a code and the newsletter).

## 24. Cosmetovigilance on its policy, and the forwarding tag — 2026-10-01

Rules written to `support_answers` 2026-10-01 (11 rows; the previous rows are kept in the session's scratchpad). Selection checked offline for every situation × `policy_attached` × `reaction_product`; one rehearsal of « rougeurs et irritations » selected `reaction_conduite_a_tenir` with every check passing. The tag is unit-tested; no ticket carries a routing decision yet, so it has not been seen on real data.

1. **The fallback.** **Check:** switch `product_reaction_complaint_policy` off, rehearse the same message: `cv01_reaction_sans_politique` is selected, the verdict is `needs_human`, and the draft asks nothing and gives no advice. Switch it back on.
2. **No product named, severe.** **Check:** « j'ai eu une grosse réaction, je veux être remboursée » with no product: `reaction_grave_produit_a_preciser`, asking product, batch number and place of purchase in one message, with no promise of a refund.
3. **CV-03.** **Check:** « je suis enceinte, puis-je utiliser le sérum ? » selects `conseil_etat_de_sante`, answers nothing about the condition, and recommends a specialist.
4. **The first real cosmetovigilance ticket since the switch.** **Check:** the queue row shows « To Cosmétovigilance after first reply » before our reply; after a person sends it, the next poll forwards it and the row shows « Forwarded to Cosmétovigilance ». The ticket stays in the queue with its status unchanged.
5. **On screen.** **Check:** the chip fits a narrow list row next to the level badge, and the banner sits under the snooze banner.
6. **Situations tagged on the Rules page.** **Check:** in the cosmetovigilance set, CV-01 to CV-04 each show « To Cosmétovigilance after 1st reply » in the rail and the sentence under the title. Switch the Cosmétovigilance destination off: the tags go after a reload. No other set shows one.

## TikTok connection and worker sync (2026-10-09) — open

Fixture checks passed: scope refusal, exact consent/callback parameters, token rotation/persistence ordering, secret-safe errors, account identity, paging, reconnect preservation, dry-run behavior, report metric scope and the real worker sync entry point. **Migration 85 applied and verified on Qiriness Supabase 2026-10-09.** No production TikTok login has been authorized and no worker deployment was performed.

1. **PROVEN 2026-10-09:** applied migration 85 to Qiriness project `gvgcvftjtgtnpkdonooh` and requested PostgREST schema reload. Verified all four widened constraints, the TikTok follower read, pinned security-definer refresh RPC, and EXECUTE denied to anon/authenticated but granted to service_role. Before/after counts unchanged: 1 connection, 10 accounts, 731 account-day rows, 60 posts and 8 bands. No tokens were read during verification. Actual rotation with an authorized TikTok token remains in check 4.
2. Configure the approved TikTok Login Kit/Display API app with the exact callback in README. Set `TIKTOK_CLIENT_KEY` and `TIKTOK_CLIENT_SECRET` on Vercel, Render and GitHub Actions; retain the existing 32+ character OAuth state secret on Vercel. Deploy web and worker changes.
3. Connect an authorized brand account through Connections. Confirm the callback queues a shop-scoped `sync_social` job with provider `tiktok`; the worker leases and completes it, the connection status updates, and profile/posts appear. Sync now uses the same queue. Compare public video counters and the follower snapshot with TikTok at the observation time.
4. Run nightly/CLI sync and repeat it: no duplicate videos/day rows, manual tags/non-follower percentages and the existing tracking/basis choice stay intact. Verify rotation after access-token expiry saves the renewed bundle in Vault without changing connecting user/date. Revoke TikTok access: needs_reconnect closes the job; retry transient rate limits/server failures through existing worker backoff.
5. Connect a different login: previous accounts retain history but stop tracking, and neither login receives the other's videos. Confirm declined scopes, mismatched OAuth state/user and unauthorized dashboard roles cannot connect or read credentials. Check English/French UI and TikTok report naming; daily views/unique reach remain unavailable and video metrics are labeled lifetime snapshots.

## Social report integration (2026-10-09) — open

**Production blank-report regression PROVEN locally (2026-10-09):** `node web/scripts/verify-report-production.mjs` reproduced `w is not defined` from fresh HTML generated by the minified Next bundle, then passed after moving posting constants inside their serialized function. Production-rendered posts, activity and period controls passed, alongside 19 focused tests, source browser wiring, lint, TypeScript and a production build. A new deployed download must render chapters and usable controls; deployed verification remains open.

**Presentation corrections PROVEN 2026-10-09:** countries exclude cities; current/previous availability paragraphs are removed. Browser fixtures reproduce all six supplied December best-hours/day values, including average engagement and post counts, using the shared dashboard calculation. Rankings recalculate on period change. Long captions truncate to one line with ellipsis and full-caption hover text; no overfull pages. Nineteen focused tests, historical post/browser regressions, editing/PDF/90-post pagination, lint and TypeScript passed. The previous city and availability-text presentation described below is superseded. Deployment and a new authenticated export remain open; fixture timings do not claim independent live Meta reconciliation.

**Audience/followers/comparison wiring PROVEN 2026-10-09:** read-only audit confirms Instagram demographics captured October 7 and follower snapshots beginning October 7–8, 2026. The renderer now displays dated gender/age/country/city snapshots, manual post percentages, latest follower counts separately from historical endpoints, and measured daily follows/unfollows. Verified against anonymized live daily/audience rows for September 2026: monthly Instagram views 2,395 / net follows -186; current Apr–Sep six months views 20,309 / net follows -841; previous Oct–Mar totals unavailable due missing early October days. Annual Oct 2025–Sep 2026 and the previous year lack complete history and remain unavailable with coverage reasons. December Instagram net change -49 renders correctly while its historical follower count remains unavailable. Dummy tests cover complete 6m/12m sums (including leap year), boundary snapshots, negative changes, manual percentages and missing explanations; browser checks cover exact dates, audience charts, 12-month trend and no overfull pages. Live Meta reconciliation and a newly deployed/authenticated export remain open. No production data was changed.

**December 2025 post-selection check PROVEN 2026-10-09:** read-only Qiriness audit found 11 Instagram and 11 Facebook posts, all first observed after the report month. The old historical-snapshot cutoff reproduced an empty table. Connected exports now include period publications with clearly dated latest lifetime counters; imported historical-snapshot datasets still exclude later observations. Browser verification against anonymized live rows produced 22 table rows and exact stored Instagram daily totals (422,383 views, 1,069 interactions, 11 posts), plus 11 Facebook posts with daily views unavailable. No upstream Meta reconciliation is claimed. Dummy regression, adapter tests, the existing editing/PDF/pagination suite, TypeScript, lint and production build passed. Deploy and download a new authenticated December report to verify the served version; old HTML exports retain their original data/behavior.

Built and verified with synthetic data: dated complete-month adapter, enabled-platform controls, saved band thresholds/ER basis, offline editor and Chromium PDF. No production export has been downloaded in an authenticated session yet.

Check: open Insights → Social → All platforms as Management/Developer, pick an ended month and platforms, download HTML, and reconcile additive totals against provider exports using the same provider clock. Confirm disabled/unselected platforms do not render, saved bands and ER basis match the selected platform, and connected post tables use publication dates with clearly dated lifetime figures rather than treating them as period-only totals. Imported historical-snapshot datasets must still exclude later observations. Verify the single-account Instagram <=30-day unique read when provider permissions allow. Attempt unauthenticated and Contact-role API calls (401/403). Inspect a real exported PDF and reopen a saved revision. Historical post observations, exact follower endpoints, long-period reach and account follower splits may be unavailable under current source retention; this is documented in the report, not filled with estimates.

## Direct connection for the worker and the nightly (2026-10-26) — open

Built and proven sealed against production (CHANGELOG 2026-10-26): reads identical to REST, writes and RPCs executed in rolled-back transactions, 0 REST requests. Not yet run live.

Check, after deploying with `WORKER_DB_URL` + `SUPABASE_DB_TRANSPORT=pg` on Render and the `WORKER_DB_URL` GitHub secret:
1. Render log: `db.transport` says `pg`, `jobs.listener_up` appears, and there is no `db.transport_fallback`.
2. New mail: `ingest.woken_by_job` within seconds of the Graph webhook. Click « Sync now » on a social connection, and approve a reply if sending is on.
3. `pg_stat_activity`: `qiriness-worker` (pool) and `qiriness-worker-listen`.
4. The next nightly: green, with the usual counts in its log.
5. A day later: `node scripts/.tmp-egress-diff.mjs tmp-egress/snap-2026-10-26.json --by=calls`. PostgREST requests should fall from ~26k to the dashboard's and webhooks' share. Supabase Usage log ingest should fall from ~50 MB toward ~19 MB.

## Barbara Gould in Insights (2026-10-26) — open

Built and unit-tested (CHANGELOG 2026-10-26); nothing seen against Barbara Gould's store yet.

Check:
1. ~~Install the Qiriness app on Barbara Gould's store.~~ Done 2026-10-26: the app's client-credentials token reads the shop (`gurkk8-er.myshopify.com`, « Barbara Gould », Europe/Paris).
2. Set `DASHBOARD_SHOPS=qiriness.myshopify.com,gurkk8-er.myshopify.com` on Vercel and as a GitHub Actions repository **variable** (owner says GitHub is set, 2026-10-27; the 10-27 07:04 nightly still ran Qiriness only, so check the next run). Since 2026-10-27 also on Render.
3. Run the nightly by hand (workflow_dispatch). Both shops' groups should be green in the log, and Barbara Gould's `shops` row should exist.
4. In the dashboard:
   - the sidebar switcher shows both names (moved from the Insights title, 2026-10-27);
   - Barbara Gould has no Support or AI agent tab;
   - its Overview, Sales and Customers figures match its Shopify admin, not Qiriness's;
   - switching back shows Qiriness's figures unchanged.
5. Place or update an order on Barbara Gould's store. The webhook should write it under Barbara Gould's `shop_id`, and Qiriness's orders should not move.
6. A day later, the log ingest change should be ≈ +1–3 MB a day.

## Stock alert and per-shop mail settings (2026-10-27) — open

Built and unit-tested (CHANGELOG 2026-10-27). Migration 03 applied 2026-10-27.

Check:
1. Settings → Integrations, on each shop: « Monthly sales report » shows the sender (contact@qiriness.com) and « Every Management account »; « Stock alert » is Off until a sender and a recipient are saved.
2. Set the stock alert for a shop. After the next nightly, `stock_alerts` has one `baseline` row for it and nothing is mailed.
3. When a product newly crosses (out of stock, under 14 days, or under 40 units) at a later nightly: one mail from the configured sender, with the .xlsx listing every out-of-stock / critical product, the new ones marked « Oui », and a `sent` row. The file opens in Excel.
4. Fulfilment's last card lists every out / critical product, then 10 more; Overview no longer shows a « Low » pill.

## Per-shop connections, report and sidebar (2026-10-27) — open

Built and unit-tested (CHANGELOG 2026-10-27). Migration `02_shop_report_sender.sql` is applied and both shops' sender is set to Qiriness's contact mailbox (2026-10-27). The deploy still needs `DASHBOARD_SHOPS` on **Render** (as on Vercel and GitHub).

Check:
1. Sidebar: both shops are listed with their logos; Barbara Gould shows its initial until `web/public/brand/shops/gurkk8-er.png` is added. On Barbara Gould the nav shows only Insights and Settings; switching from Sales keeps Sales and its period; from Tickets, Barbara Gould opens its Insights.
2. Settings → Integrations on Barbara Gould: the caption names Barbara Gould, and Klaviyo and Meta show « not connected ». On Qiriness, they show the current key (…7aaf) and the Meta connection, unchanged.
3. Connect Klaviyo for Barbara Gould: `klaviyo_connections` gains a row under `d92c8096…`, and Qiriness's row is unchanged. The next nightly's Barbara Gould group reports `klaviyo_campaigns`.
4. Connect Meta for Barbara Gould: the accounts land under Barbara Gould's shop id. Qiriness's page, Instagram and ad account arrive **switched off** there. Ticking one is refused (« Another shop tracks this account »). The worker log shows `social.synced` with Barbara Gould's shop id within seconds.
5. On the 1st (or `npm run report:sales:test -- --shop=gurkk8-er` first): the report has Barbara Gould's figures, comes from the sender on its Settings page, is named `barbara-gould-sales-report-YYYY-MM.html`, and goes to the management accounts. Without a sender, the log shows `sales_report.no_sender` once.
6. Insights → Overview → download the report on Barbara Gould: the file is `barbara-gould-sales-report-….html`.

## Insights time-frame switching speed (2026-10-26) — open

Check: on a production build (`PAGE_TIMING=1`), repeat the 11-step click sequence (Overview 30 d → 7 d → 24 h → 6 m → 1 yr → 30 d → Sales → 7 d → Customers → Marketing → Overview). The switch to 1 yr should change the page in ~1–2 s with Shopify cards filling in after, not 18 s. Tabs should still feel instant once prefetched.

## Storefront Agent dashboard (2026-10-30) — open

Built against the dev store's chat log, checked offline only: the migration, backfill and dashboard function were run on a local PGlite build loaded with the dev store's real 707 questions (read-only copy), and the page was type-checked, not opened in a browser.

1. ~~Apply migration 07~~ **done 2026-10-30**: applied to production, baseline regenerated (`db:check:baseline` identical), file in `archive/`; `npm test` 3955/3955.
2. ~~Backfill~~ **done 2026-10-30**: 707 turns written (513 llm / 191 rules / 3 mock, 19 `no_reply`); a re-run writes 0. The RPC answers on production for 7/30/90 days (~200 ms warm, 3 s cold).
3. **Live turns:** send one message (`npm run storefront:chat -- --message "Bonjour"`); a `storefront_agent_turns` row appears with `backfilled = false`, its `latency_ms` and `user_message_id`.
4. **Widget (dev store, after `shopify app deploy` from `storefront-app/`):** opening the panel writes one `storefront_agent_opens` row; adding a card to the cart sets the cart attribute `_advisor_conversation` (check `/cart.js` → `attributes`).
5. **Page:** open `/storefront-agent` as management: 7/30/90 days and a custom range change every section; visits, accuracy and incremental revenue read « Not yet tracked »; purchases too while the dev store has no synced orders. As contact the link is absent and the URL redirects.
6. **Purchases (only once the advisor runs on a shop whose orders are synced):** an order placed from an advisor cart gets `orders.advisor_conversation_id` on the next order sync, and appears once in assisted orders/revenue.

## 👍 / 👎 in the storefront chat (2026-11-02) — open

After migration 08, the web deploy and `shopify app deploy`:
1. On the dev store, ask for a product. The thumbs appear under the cards and not under a plain answer. A click shows the thanks line, and that turn's row gets `feedback` and `feedback_at`.
2. Click the other thumb: the row changes. Reload the page: the choice is still shown.
3. On the dashboard, Recommendation accuracy shows a percentage with « Ratings 1 » and is no longer « Not yet tracked ». The LLM or rule-based column shows it per route.

## Storefront Agent → Routines donuts and the chatbot cost card (2026-11-02) — open

After the web deploy, open `/storefront-agent` as management:
1. The Overview shows « Coût du chatbot (LLM) » right after « CA assisté », with the cost per conversation; the same figure as the Technical section's LLM cost.
2. « Routines » shows four donuts. Over 30 days on the dev store the totals equal « Routines proposées »; each answer reads as the Rules tab names it (« Hydratation », « Peau mixte », « 25 à 34 ans », « Jour et nuit »), not a code. Hover a slice: its name, count and share.
3. Switch to English: the answers follow (« Hydration », « Day and night »).
4. The funnel starts at chat opens; « Visites de la boutique » is gone.

## Storefront chat caps on the dashboard (2026-11-02) — open

1. ~~**Migration**~~ **done 2026-11-02:** applied to production, baseline regenerated (identical to production), file in `archive/`.
2. **Card:** after the web deploy, open `/storefront-agent` as management. « Chat limits » shows two empty fields (placeholders 500 and 40) and « Last 24 hours: N of 500 messages ». Enter 5000 and 30, save: the line reads « of 5,000 », and the shop's row holds 5000 / 30. Empty a field and save: back to the default.
3. **Applied by the chat:** set the per-conversation cap to 2 on staging; the third message of a new conversation shows « Cette conversation a atteint sa limite de messages… » with « Nouvelle conversation », which opens a fresh chat that answers. Put the cap back.
4. **Contact role:** `PUT /api/storefront-agent/caps` answers 403.

## Insights → Customers, redesigned (2026-12-04) — open

1. ~~**Migration**~~ **done 2026-12-04:** applied, baseline regenerated (identical to production), file in `archive/`. Rendered locally on live data the same day: 624 customers (334 new, 290 returning), 90-day repeat 12.8%, LTV €119.
2. **Figures, last 30 days, Qiriness:** purchasing customers ≈ new + returning (623 = 333 + 290 measured on 2026-12-04 in PGlite); the Sales panel's « new vs returning » counts may differ slightly — it counts €0 and fully refunded orders, this panel does not.
3. **Sources:** the bars' new-customer total is close to Marketing's « new customers » for the same model and range; switching the model changes both; Unattributed is hatched and last. Channel quality shows n per row; rows under 30 are faded.
4. **Heatmap:** recent cohort months show hatched « still filling » cells (no number) at 60 / 90 / 180 days; hovering a cell gives its counts.
5. **Look:** desktop and a narrow window — the KPI row, two-up rows and segment cards reflow without overflow; French and English.
