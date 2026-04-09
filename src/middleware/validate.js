// UUID v4 regex
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isUuid(val) {
  return typeof val === 'string' && UUID_RE.test(val);
}

export function validateEvent(req, res, next) {
  if (!req.body || typeof req.body !== 'object') {
    return res.status(400).json({ error: 'Missing or invalid request body' });
  }

  const { site_id, visitor_id, session_id, event_type } = req.body;

  if (!site_id || !visitor_id || !session_id || !event_type) {
    return res.status(400).json({ error: 'Missing required fields: site_id, visitor_id, session_id, event_type' });
  }

  if (!isUuid(visitor_id) || !isUuid(session_id)) {
    return res.status(400).json({ error: 'visitor_id and session_id must be valid UUIDs' });
  }

  if (typeof event_type !== 'string' || event_type.length > 64) {
    return res.status(400).json({ error: 'event_type must be a string under 64 chars' });
  }

  next();
}
