import { Router } from 'express';
import { query, queryOne } from '../db/query.js';
import { invalidateRulesCache } from '../services/eventService.js';

const router = Router();

// List rules for a site
router.get('/sites/:siteId/rules', async (req, res) => {
  const rules = await query(
    'SELECT * FROM rules WHERE site_id = $1 ORDER BY priority DESC, created_at ASC',
    [req.params.siteId]
  );
  res.json(rules);
});

// Create rule
router.post('/sites/:siteId/rules', async (req, res) => {
  const { name, trigger_event, conditions = [], action_type, action_data = {}, priority = 0 } = req.body;

  if (!name || !trigger_event || !action_type) {
    return res.status(400).json({ error: 'name, trigger_event, and action_type are required' });
  }

  const rule = await queryOne(
    `INSERT INTO rules (site_id, name, trigger_event, conditions, action_type, action_data, priority)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [req.params.siteId, name, trigger_event,
     JSON.stringify(conditions), action_type,
     JSON.stringify(action_data), priority]
  );

  invalidateRulesCache(req.params.siteId);
  res.status(201).json(rule);
});

// Update rule
router.put('/rules/:id', async (req, res) => {
  const { name, trigger_event, conditions, action_type, action_data, priority, is_active } = req.body;

  const rule = await queryOne(
    `UPDATE rules SET
       name          = COALESCE($1, name),
       trigger_event = COALESCE($2, trigger_event),
       conditions    = COALESCE($3, conditions),
       action_type   = COALESCE($4, action_type),
       action_data   = COALESCE($5, action_data),
       priority      = COALESCE($6, priority),
       is_active     = COALESCE($7, is_active)
     WHERE id = $8
     RETURNING *`,
    [
      name ?? null,
      trigger_event ?? null,
      conditions != null ? JSON.stringify(conditions) : null,
      action_type ?? null,
      action_data != null ? JSON.stringify(action_data) : null,
      priority ?? null,
      is_active ?? null,
      req.params.id,
    ]
  );

  if (!rule) return res.status(404).json({ error: 'Rule not found' });
  invalidateRulesCache(rule.site_id);
  res.json(rule);
});

// Delete rule
router.delete('/rules/:id', async (req, res) => {
  const rule = await queryOne('DELETE FROM rules WHERE id = $1 RETURNING site_id', [req.params.id]);
  if (rule) invalidateRulesCache(rule.site_id);
  res.status(204).end();
});

export default router;
