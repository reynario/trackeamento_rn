import { query } from '../db/query.js';

export async function upsertVisitor(visitorId, siteId) {
  await query(
    `INSERT INTO visitors (id, site_id)
     VALUES ($1, $2)
     ON CONFLICT (id) DO UPDATE SET last_seen = NOW()`,
    [visitorId, siteId]
  );
}

export async function upsertSession(sessionId, visitorId, siteId, sessionData = {}) {
  const {
    utm_source = null, utm_medium = null, utm_campaign = null,
    utm_content = null, utm_term = null,
    referrer = null, landing_page = null,
    fbclid = null, gclid = null,
  } = sessionData;

  await query(
    `INSERT INTO sessions
       (id, visitor_id, site_id, utm_source, utm_medium, utm_campaign,
        utm_content, utm_term, referrer, landing_page, fbclid, gclid)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
     ON CONFLICT (id) DO NOTHING`,
    [sessionId, visitorId, siteId,
     utm_source, utm_medium, utm_campaign,
     utm_content, utm_term, referrer, landing_page,
     fbclid, gclid]
  );
}
