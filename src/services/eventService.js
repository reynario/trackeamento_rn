import { query, queryOne } from '../db/query.js';
import { evaluate } from './rulesEngine.js';
import { dispatch } from './integrations.js';

// Rules cache: site_id → { rules, loadedAt }
const rulesCache = new Map();
const CACHE_TTL_MS = 30_000;

async function getRules(siteId) {
  const cached = rulesCache.get(siteId);
  if (cached && Date.now() - cached.loadedAt < CACHE_TTL_MS) {
    return cached.rules;
  }

  const rules = await query(
    `SELECT id, name, is_active, trigger_event, conditions, action_type, action_data
     FROM rules
     WHERE site_id = $1 AND is_active = TRUE
     ORDER BY priority DESC`,
    [siteId]
  );

  rulesCache.set(siteId, { rules, loadedAt: Date.now() });
  return rules;
}

export function invalidateRulesCache(siteId) {
  rulesCache.delete(siteId);
}

export async function ingest(eventData) {
  const {
    site_id, visitor_id, session_id,
    event_type, page_url = null, element = null,
    properties = {},
  } = eventData;

  // 1. Insert the raw event
  const inserted = await queryOne(
    `INSERT INTO events (site_id, visitor_id, session_id, event_type, page_url, element, properties)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING id`,
    [site_id, visitor_id, session_id, event_type, page_url, element, JSON.stringify(properties)]
  );

  const eventId = inserted.id;

  // 2. Evaluate rules
  const rules = await getRules(site_id);
  const matched = evaluate({ event_type, page_url, element, properties }, rules);

  // 3. Handle each matched rule
  for (const rule of matched) {
    if (rule.action_type === 'conversion') {
      const value = rule.action_data?.value ?? properties?.value ?? null;

      // Insert derived event
      const derived = await queryOne(
        `INSERT INTO events (site_id, visitor_id, session_id, event_type, page_url, element, properties, derived_from)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id`,
        [site_id, visitor_id, session_id,
         rule.action_data?.event_name ?? rule.name,
         page_url, element, JSON.stringify({ rule_id: rule.id, ...rule.action_data }),
         eventId]
      );

      await query(
        `INSERT INTO conversions (site_id, visitor_id, session_id, event_id, rule_id, value, currency)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [site_id, visitor_id, session_id,
         derived.id, rule.id, value,
         rule.action_data?.currency ?? 'BRL']
      );

      await dispatch(rule, eventData, derived.id);

    } else if (rule.action_type === 'lead') {
      const { name = null, email = null, phone = null } = { ...properties, ...rule.action_data };

      await query(
        `INSERT INTO leads (site_id, visitor_id, session_id, name, email, phone, properties)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [site_id, visitor_id, session_id, name, email, phone, JSON.stringify(properties)]
      );

      await dispatch(rule, eventData, eventId);

    } else {
      await dispatch(rule, eventData, eventId);
    }
  }

  return eventId;
}
