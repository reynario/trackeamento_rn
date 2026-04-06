import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { evaluate } from '../src/services/rulesEngine.js';

const baseEvent = {
  event_type: 'page_view',
  page_url: 'https://example.com/obrigado',
  element: null,
  properties: {},
};

const baseRule = {
  id: 'rule-1',
  name: 'Thank you page',
  is_active: true,
  trigger_event: 'page_view',
  conditions: [],
  action_type: 'conversion',
  action_data: {},
};

describe('evaluate — basic matching', () => {
  test('matches when trigger_event matches and conditions empty', () => {
    const matched = evaluate(baseEvent, [baseRule]);
    assert.equal(matched.length, 1);
  });

  test('does not match when trigger_event differs', () => {
    const rule = { ...baseRule, trigger_event: 'click' };
    assert.equal(evaluate(baseEvent, [rule]).length, 0);
  });

  test('does not match when is_active is false', () => {
    const rule = { ...baseRule, is_active: false };
    assert.equal(evaluate(baseEvent, [rule]).length, 0);
  });
});

describe('evaluate — url_contains', () => {
  const rule = {
    ...baseRule,
    conditions: [{ type: 'url_contains', value: '/obrigado' }],
  };

  test('matches when URL contains value', () => {
    assert.equal(evaluate(baseEvent, [rule]).length, 1);
  });

  test('does not match when URL does not contain value', () => {
    const event = { ...baseEvent, page_url: 'https://example.com/home' };
    assert.equal(evaluate(event, [rule]).length, 0);
  });

  test('does not match when page_url is null', () => {
    const event = { ...baseEvent, page_url: null };
    assert.equal(evaluate(event, [rule]).length, 0);
  });
});

describe('evaluate — selector_match', () => {
  const rule = {
    ...baseRule,
    trigger_event: 'click',
    conditions: [{ type: 'selector_match', value: '.btn-comprar' }],
  };
  const clickEvent = { ...baseEvent, event_type: 'click', element: '.btn-comprar' };

  test('matches when element matches selector', () => {
    assert.equal(evaluate(clickEvent, [rule]).length, 1);
  });

  test('does not match on different selector', () => {
    const event = { ...clickEvent, element: '.btn-outro' };
    assert.equal(evaluate(event, [rule]).length, 0);
  });
});

describe('evaluate — text_contains', () => {
  const rule = {
    ...baseRule,
    trigger_event: 'click',
    conditions: [{ type: 'text_contains', value: 'Comprar' }],
  };
  const clickEvent = { ...baseEvent, event_type: 'click', properties: { text: 'Comprar agora' } };

  test('matches when text contains value', () => {
    assert.equal(evaluate(clickEvent, [rule]).length, 1);
  });

  test('does not match when text is missing', () => {
    const event = { ...clickEvent, properties: {} };
    assert.equal(evaluate(event, [rule]).length, 0);
  });
});

describe('evaluate — form_id', () => {
  const rule = {
    ...baseRule,
    trigger_event: 'form_submit',
    conditions: [{ type: 'form_id', value: 'contact-form' }],
  };
  const formEvent = { ...baseEvent, event_type: 'form_submit', properties: { form_id: 'contact-form' } };

  test('matches on correct form_id', () => {
    assert.equal(evaluate(formEvent, [rule]).length, 1);
  });

  test('does not match on different form_id', () => {
    const event = { ...formEvent, properties: { form_id: 'other-form' } };
    assert.equal(evaluate(event, [rule]).length, 0);
  });
});

describe('evaluate — event_prop', () => {
  const rule = {
    ...baseRule,
    trigger_event: 'scroll',
    conditions: [{ type: 'event_prop', key: 'scroll_depth', op: 'gte', value: 75 }],
  };

  test('matches when prop satisfies gte', () => {
    const event = { ...baseEvent, event_type: 'scroll', properties: { scroll_depth: 75 } };
    assert.equal(evaluate(event, [rule]).length, 1);
  });

  test('matches when prop exceeds threshold', () => {
    const event = { ...baseEvent, event_type: 'scroll', properties: { scroll_depth: 100 } };
    assert.equal(evaluate(event, [rule]).length, 1);
  });

  test('does not match when prop is below threshold', () => {
    const event = { ...baseEvent, event_type: 'scroll', properties: { scroll_depth: 50 } };
    assert.equal(evaluate(event, [rule]).length, 0);
  });

  test('does not match when prop is missing', () => {
    const event = { ...baseEvent, event_type: 'scroll', properties: {} };
    assert.equal(evaluate(event, [rule]).length, 0);
  });
});

describe('evaluate — AND logic (multiple conditions)', () => {
  const rule = {
    ...baseRule,
    trigger_event: 'click',
    conditions: [
      { type: 'url_contains', value: '/checkout' },
      { type: 'text_contains', value: 'Pagar' },
    ],
  };
  const event = {
    event_type: 'click',
    page_url: 'https://example.com/checkout',
    element: 'button.pay',
    properties: { text: 'Pagar agora' },
  };

  test('matches when all conditions pass', () => {
    assert.equal(evaluate(event, [rule]).length, 1);
  });

  test('does not match when one condition fails', () => {
    const e = { ...event, page_url: 'https://example.com/home' };
    assert.equal(evaluate(e, [rule]).length, 0);
  });
});
