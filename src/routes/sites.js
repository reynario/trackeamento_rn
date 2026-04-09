import { Router } from 'express';
import { query, queryOne } from '../db/query.js';
import config from '../config.js';

const router = Router();

// List all sites
router.get('/', async (req, res) => {
  const sites = await query('SELECT * FROM sites ORDER BY created_at DESC');
  res.json(sites);
});

// Get one site
router.get('/:id', async (req, res) => {
  const site = await queryOne('SELECT * FROM sites WHERE id = $1', [req.params.id]);
  if (!site) return res.status(404).json({ error: 'Site not found' });
  res.json(site);
});

// Create site
router.post('/', async (req, res) => {
  const { name, domain } = req.body;
  if (!name || !domain) {
    return res.status(400).json({ error: 'name and domain are required' });
  }

  const site = await queryOne(
    'INSERT INTO sites (name, domain) VALUES ($1, $2) RETURNING *',
    [name, domain.toLowerCase().trim()]
  );
  res.status(201).json(site);
});

// Update site
router.put('/:id', async (req, res) => {
  const { name, domain } = req.body;
  const site = await queryOne(
    `UPDATE sites SET
       name   = COALESCE($1, name),
       domain = COALESCE($2, domain)
     WHERE id = $3
     RETURNING *`,
    [name ?? null, domain?.toLowerCase().trim() ?? null, req.params.id]
  );
  if (!site) return res.status(404).json({ error: 'Site not found' });
  res.json(site);
});

// Delete site
router.delete('/:id', async (req, res) => {
  await query('DELETE FROM sites WHERE id = $1', [req.params.id]);
  res.status(204).end();
});

// Get install snippet
router.get('/:id/snippet', async (req, res) => {
  const site = await queryOne('SELECT id, name, api_key FROM sites WHERE id = $1', [req.params.id]);
  if (!site) return res.status(404).json({ error: 'Site not found' });

  const base = config.publicUrl || `${req.protocol}://${req.get('host')}`;
  const endpoint = `${base}/api/events`;
  const snippet = [
    `<!-- TrackHub: ${site.name} -->`,
    '<script',
    `  src="${base}/tracker.min.js"`,
    `  data-api-key="${site.api_key}"`,
    `  data-endpoint="${endpoint}"`,
    '  async',
    '></script>',
  ].join('\n');

  res.json({ snippet, api_key: site.api_key });
});

export default router;
