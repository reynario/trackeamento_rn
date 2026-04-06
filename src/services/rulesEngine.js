/**
 * Pure rules engine — no IO, fully unit-testable.
 *
 * A rule fires when:
 *   rule.is_active === true
 *   rule.trigger_event === event.event_type
 *   ALL conditions in rule.conditions pass (AND logic)
 *
 * Condition types:
 *   { type: "url_contains",   value: "/obrigado" }
 *   { type: "selector_match", value: ".btn-comprar" }
 *   { type: "text_contains",  value: "Comprar" }
 *   { type: "form_id",        value: "lead-form" }
 *   { type: "event_prop",     key: "scroll_depth", op: "gte", value: 75 }
 */

export function evaluate(event, rules) {
  return rules.filter(rule =>
    rule.is_active &&
    rule.trigger_event === event.event_type &&
    rule.conditions.every(cond => matchCondition(cond, event))
  );
}

function matchCondition(cond, event) {
  switch (cond.type) {
    case 'url_contains':
      return typeof event.page_url === 'string' && event.page_url.includes(cond.value);

    case 'selector_match':
      return event.element === cond.value;

    case 'text_contains':
      return typeof event.properties?.text === 'string' &&
             event.properties.text.includes(cond.value);

    case 'form_id':
      return event.properties?.form_id === cond.value;

    case 'event_prop': {
      const actual = event.properties?.[cond.key];
      if (actual === undefined || actual === null) return false;
      return compareProp(actual, cond.op, cond.value);
    }

    default:
      return false;
  }
}

function compareProp(actual, op, expected) {
  switch (op) {
    case 'eq':  return actual === expected;
    case 'neq': return actual !== expected;
    case 'gt':  return actual > expected;
    case 'gte': return actual >= expected;
    case 'lt':  return actual < expected;
    case 'lte': return actual <= expected;
    case 'contains':
      return typeof actual === 'string' && actual.includes(expected);
    default:
      return false;
  }
}
