import { Router } from 'express';
import { queryOne } from '../db/query.js';
import { upsertVisitor, upsertSession } from '../services/sessionService.js';
import { ingest } from '../services/eventService.js';
import { validateEvent } from '../middleware/validate.js';
import { trackerCors } from '../middleware/cors.js';

const router = Router();

router.options('/', trackerCors);

router.post('/', trackerCors, validateEvent, async (req, res) => {
  const {
    site_id, visitor_id, session_id, event_type,
    page_url, element, properties = {},
    // session context (only present on first event of session)
    utm_source, utm_medium, utm_campaign, utm_content, utm_term,
    referrer, landing_page, fbclid, gclid,
  } = req.body;

  // Validate site exists and api_key matches
  const site = await queryOne(
    'SELECT id FROM sites WHERE api_key = $1',
    [site_id]
  );

  if (!site) {
    return res.status(401).json({ error: 'Invalid site_id' });
  }

  const resolvedSiteId = site.id;

  await upsertVisitor(visitor_id, resolvedSiteId);
  await upsertSession(session_id, visitor_id, resolvedSiteId, {
    utm_source, utm_medium, utm_campaign, utm_content, utm_term,
    referrer, landing_page, fbclid, gclid,
  });

  await ingest({
    site_id: resolvedSiteId,
    visitor_id,
    session_id,
    event_type,
    page_url,
    element,
    properties,
  });

  res.status(204).end();
});

export default router;
