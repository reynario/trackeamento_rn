import { Router } from 'express';
import { query, queryOne } from '../db/query.js';

const router = Router();

function dateRange(req) {
  const days = parseInt(req.query.days || '7', 10);
  return `NOW() - INTERVAL '${days} days'`;
}

// Overview stats
router.get('/:siteId/overview', async (req, res) => {
  const { siteId } = req.params;
  const since = dateRange(req);

  const [pageviews, visitors, sessions, conversions] = await Promise.all([
    queryOne(
      `SELECT COUNT(*) AS total FROM events WHERE site_id = $1 AND event_type = 'page_view' AND occurred_at >= ${since}`,
      [siteId]
    ),
    queryOne(
      `SELECT COUNT(DISTINCT visitor_id) AS total FROM events WHERE site_id = $1 AND occurred_at >= ${since}`,
      [siteId]
    ),
    queryOne(
      `SELECT COUNT(DISTINCT session_id) AS total FROM events WHERE site_id = $1 AND occurred_at >= ${since}`,
      [siteId]
    ),
    queryOne(
      `SELECT COUNT(*) AS total FROM conversions WHERE site_id = $1 AND converted_at >= ${since}`,
      [siteId]
    ),
  ]);

  res.json({
    pageviews:   parseInt(pageviews.total),
    visitors:    parseInt(visitors.total),
    sessions:    parseInt(sessions.total),
    conversions: parseInt(conversions.total),
  });
});

// Paginated event feed
router.get('/:siteId/events', async (req, res) => {
  const { siteId } = req.params;
  const limit  = Math.min(parseInt(req.query.limit || '50', 10), 200);
  const offset = parseInt(req.query.offset || '0', 10);

  const events = await query(
    `SELECT id, event_type, page_url, element, properties, occurred_at
     FROM events
     WHERE site_id = $1
     ORDER BY occurred_at DESC
     LIMIT $2 OFFSET $3`,
    [siteId, limit, offset]
  );

  res.json(events);
});

// Traffic sources (UTM breakdown)
router.get('/:siteId/traffic-sources', async (req, res) => {
  const { siteId } = req.params;
  const since = dateRange(req);

  const sources = await query(
    `SELECT
       COALESCE(utm_source, 'direct') AS source,
       COALESCE(utm_medium, '(none)') AS medium,
       COALESCE(utm_campaign, '(none)') AS campaign,
       COUNT(DISTINCT s.id) AS sessions
     FROM sessions s
     WHERE s.site_id = $1 AND s.started_at >= ${since}
     GROUP BY 1, 2, 3
     ORDER BY sessions DESC
     LIMIT 50`,
    [siteId]
  );

  res.json(sources);
});

// Top pages
router.get('/:siteId/top-pages', async (req, res) => {
  const { siteId } = req.params;
  const since = dateRange(req);

  const pages = await query(
    `SELECT
       page_url,
       COUNT(*) AS pageviews,
       COUNT(DISTINCT visitor_id) AS unique_visitors
     FROM events
     WHERE site_id = $1 AND event_type = 'page_view' AND occurred_at >= ${since}
     GROUP BY page_url
     ORDER BY pageviews DESC
     LIMIT 50`,
    [siteId]
  );

  res.json(pages);
});

// Conversions list
router.get('/:siteId/conversions', async (req, res) => {
  const { siteId } = req.params;
  const limit  = Math.min(parseInt(req.query.limit || '50', 10), 200);
  const offset = parseInt(req.query.offset || '0', 10);

  const conversions = await query(
    `SELECT
       c.id, c.value, c.currency, c.converted_at,
       r.name AS rule_name,
       s.utm_source, s.utm_medium, s.utm_campaign,
       s.referrer, s.landing_page
     FROM conversions c
     LEFT JOIN rules r ON r.id = c.rule_id
     LEFT JOIN sessions s ON s.id = c.session_id
     WHERE c.site_id = $1
     ORDER BY c.converted_at DESC
     LIMIT $2 OFFSET $3`,
    [siteId, limit, offset]
  );

  res.json(conversions);
});

// Leads list
router.get('/:siteId/leads', async (req, res) => {
  const { siteId } = req.params;
  const limit  = Math.min(parseInt(req.query.limit || '50', 10), 200);
  const offset = parseInt(req.query.offset || '0', 10);

  const leads = await query(
    `SELECT
       l.id, l.name, l.email, l.phone, l.captured_at,
       s.utm_source, s.utm_medium, s.utm_campaign, s.referrer
     FROM leads l
     LEFT JOIN sessions s ON s.id = l.session_id
     WHERE l.site_id = $1
     ORDER BY l.captured_at DESC
     LIMIT $2 OFFSET $3`,
    [siteId, limit, offset]
  );

  res.json(leads);
});

// Daily pageviews chart data
router.get('/:siteId/chart', async (req, res) => {
  const { siteId } = req.params;
  const days = Math.min(parseInt(req.query.days || '30', 10), 90);

  const rows = await query(
    `SELECT
       DATE_TRUNC('day', occurred_at) AS day,
       COUNT(*) AS pageviews,
       COUNT(DISTINCT visitor_id) AS visitors
     FROM events
     WHERE site_id = $1 AND event_type = 'page_view'
       AND occurred_at >= NOW() - INTERVAL '${days} days'
     GROUP BY 1
     ORDER BY 1`,
    [siteId]
  );

  res.json(rows);
});

export default router;
