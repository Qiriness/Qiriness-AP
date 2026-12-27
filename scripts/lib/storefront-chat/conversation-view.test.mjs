import test from 'node:test';
import assert from 'node:assert/strict';
import { boldRuns, facetCounts, filterConversations, foldTranscript, languageOf, listRow, productHandle } from './conversation-view.mjs';

const RATES = { 'model-a': { input: 1, output: 2 } };

test('productHandle reads the reply shapes and ignores anything else', () => {
  assert.equal(productHandle({ p: '/products/masque-led-visage' }), 'masque-led-visage');
  assert.equal(productHandle('/en/products/creme-x?variant=1'), 'creme-x');
  assert.equal(productHandle('creme-y'), 'creme-y');
  assert.equal(productHandle('/collections/visage'), null);
  assert.equal(productHandle(null), null);
  assert.equal(productHandle({}), null);
});

test('languageOf keeps the language of a locale', () => {
  assert.equal(languageOf('fr-FR'), 'fr');
  assert.equal(languageOf('EN'), 'en');
  assert.equal(languageOf(''), null);
  assert.equal(languageOf(null), null);
});

const row = (over = {}) =>
  listRow({
    id: 'a',
    created_at: '2026-12-01T10:00:00Z',
    last_activity_at: '2026-12-01T10:05:00Z',
    locale: 'fr',
    questions: 2,
    replies: 1,
    signed_in: false,
    first_question: 'Bonjour',
    intents: ['faq'],
    failed: 0,
    escalated: false,
    rated_up: 0,
    rated_down: 0,
    routine: false,
    carted: 0,
    orders: [],
    ...over,
  });

test('filterConversations: intent, language and every flag must hold', () => {
  const rows = [
    row({ id: 'a' }),
    row({ id: 'b', locale: 'en', intents: ['routine_building', 'faq'], routine: true, orders: [{ id: 'o', name: '#1', total: '12.50', currency: 'EUR', cancelled: false }] }),
    row({ id: 'c', failed: 2, escalated: true }),
  ];
  assert.deepEqual(filterConversations(rows).map((r) => r.id), ['a', 'b', 'c']);
  assert.deepEqual(filterConversations(rows, { intent: 'routine_building' }).map((r) => r.id), ['b']);
  assert.deepEqual(filterConversations(rows, { language: 'fr' }).map((r) => r.id), ['a', 'c']);
  assert.deepEqual(filterConversations(rows, { flags: ['failed', 'escalated'] }).map((r) => r.id), ['c']);
  assert.deepEqual(filterConversations(rows, { flags: ['order', 'failed'] }).map((r) => r.id), []);
  assert.equal(rows[1].orders[0].total, 12.5);

  const facets = facetCounts(rows);
  assert.deepEqual(facets.intents, { faq: 3, routine_building: 1 });
  assert.deepEqual(facets.languages, { fr: 2, en: 1 });
  assert.equal(facets.flags.order, 1);
  assert.equal(facets.flags.failed, 1);
});

const doc = {
  session: { id: 's1', created_at: '2026-12-01T10:00:00Z', last_activity_at: '2026-12-01T10:05:00Z', locale: 'fr', turn_count: 3 },
  messages: [
    { id: 'q1', role: 'user', content: 'Quelle crème ?', action: 'find_product', created_at: '2026-12-01T10:00:00Z', page_type: 'product', path: '/products/creme-x', product_handle: 'creme-x', country: 'FR', logged_in: true },
    { id: 'r1', role: 'assistant', content: 'Essayez **celle-ci**.', created_at: '2026-12-01T10:00:02Z', model: 'model-a', products: [{ p: '/products/creme-y' }, { p: '/products/creme-y' }], follow_up: { text: 'Et ceci ?', choices: ['flow:cart:yes'], products: ['/products/masque-z'] }, cart_add: null },
    { id: 'q2', role: 'user', content: 'Et la livraison ?', created_at: '2026-12-01T10:01:00Z' },
    { id: 'q3', role: 'user', content: 'Merci', created_at: '2026-12-01T10:02:00Z' },
    { id: 'r3', role: 'assistant', content: 'Avec plaisir', created_at: '2026-12-01T10:02:01Z', model: null, products: [], cart_add: 2 },
  ],
  turns: [
    { user_message_id: 'q1', status: 'answered', route: 'llm', intent: 'product_discovery', model: 'model-a', input_tokens: 1000000, output_tokens: 500000, feedback: 'up', latency_ms: 2100 },
    { user_message_id: 'q2', status: 'failed', error_code: 'model_error', route: 'llm', intent: 'faq', model: 'model-b', input_tokens: 10, output_tokens: 0 },
    { user_message_id: 'q3', status: 'answered', route: 'rules', intent: 'other', escalated: true },
  ],
  events: [{ event_type: 'routine_builder_completed' }, { event_type: 'added_to_cart' }, { event_type: 'added_to_cart' }],
  orders: [{ id: 'o1', name: '#8140', total: 124, currency: 'EUR', cancelled: false }],
  products: { 'creme-x': 'Crème X', 'creme-y': 'Crème Y' },
};

test('foldTranscript pairs each question with its turn and marks the missing reply', () => {
  const view = foldTranscript(doc, { rates: RATES });
  assert.deepEqual(view.entries.map((e) => e.kind), ['question', 'reply', 'question', 'noReply', 'question', 'reply']);

  const [q1, r1, , none] = view.entries;
  assert.equal(q1.turn.intent, 'product_discovery');
  assert.deepEqual(q1.page.product, { handle: 'creme-x', title: 'Crème X' });
  assert.equal(r1.feedback, 'up', "the turn's rating sits on its reply");
  assert.equal(r1.answers, 'q1');
  assert.deepEqual(r1.products, [{ handle: 'creme-y', title: 'Crème Y' }], 'a product named twice is shown once');
  assert.deepEqual(r1.followUp, { text: 'Et ceci ?', products: [{ handle: 'masque-z', title: null }] });
  assert.equal(none.errorCode, 'model_error');
  assert.equal(view.entries[5].cartAdd, 2);

  assert.equal(view.signedIn, true);
  assert.equal(view.startPage.type, 'product');
  assert.equal(view.country, 'FR');
  assert.deepEqual(view.outcome, { routine: true, carted: 2, clicked: 0, escalated: true, failed: 1 });
  assert.equal(view.turns.length, 3);
  assert.equal(view.turns[1].turn.status, 'failed');
});

test('foldTranscript prices the turns it has rates for and says when one is not', () => {
  const view = foldTranscript(doc, { rates: RATES });
  assert.equal(view.totals.inputTokens, 1000010);
  assert.equal(view.totals.outputTokens, 500000);
  assert.ok(view.totals.costUsd > 0);
  assert.equal(view.totals.unpriced, true, 'model-b has no rate');
});

test('a last question still waiting is not called unanswered unless its turn failed', () => {
  const waiting = foldTranscript({ ...doc, messages: doc.messages.slice(0, 3), turns: [] });
  assert.equal(waiting.entries.at(-1).kind, 'question');
  const failed = foldTranscript({ ...doc, messages: doc.messages.slice(0, 3) });
  assert.equal(failed.entries.at(-1).kind, 'noReply');
});

test('boldRuns renders the advisor markers only', () => {
  assert.deepEqual(boldRuns('Cela fait **12 jours** déjà'), [
    { text: 'Cela fait ', bold: false },
    { text: '12 jours', bold: true },
    { text: ' déjà', bold: false },
  ]);
  assert.deepEqual(boldRuns('a ** b'), [{ text: 'a ** b', bold: false }]);
  assert.deepEqual(boldRuns(''), []);
});
