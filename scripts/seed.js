/**
 * Seed script — creates a demo site with sample rules.
 * Run: npm run seed
 */

import pg from 'pg';
import 'dotenv/config';

const { Client } = pg;
const client = new Client({ connectionString: process.env.DATABASE_URL });

async function seed() {
  await client.connect();

  // Insert demo site
  const { rows: existing } = await client.query(
    "SELECT id FROM sites WHERE domain = 'localhost'"
  );

  let siteId;

  if (existing.length) {
    siteId = existing[0].id;
    console.log(`[skip] Site localhost already exists: ${siteId}`);
  } else {
    const { rows } = await client.query(
      "INSERT INTO sites (name, domain) VALUES ('Demo Local', 'localhost') RETURNING id, api_key"
    );
    siteId = rows[0].id;
    console.log(`[created] Site: ${siteId}`);
    console.log(`[api_key] ${rows[0].api_key}`);
  }

  // Sample rules
  const rules = [
    {
      name: 'Conversão — Página de Obrigado',
      trigger_event: 'page_view',
      conditions: [{ type: 'url_contains', value: '/obrigado' }],
      action_type: 'conversion',
      action_data: { event_name: 'purchase' },
      priority: 10,
    },
    {
      name: 'Lead — Clique WhatsApp',
      trigger_event: 'whatsapp_click',
      conditions: [],
      action_type: 'lead',
      action_data: {},
      priority: 5,
    },
    {
      name: 'Lead — Envio de Formulário de Contato',
      trigger_event: 'form_submit',
      conditions: [{ type: 'form_id', value: 'contact-form' }],
      action_type: 'lead',
      action_data: {},
      priority: 5,
    },
    {
      name: 'Scroll 75% — Engajamento',
      trigger_event: 'scroll',
      conditions: [{ type: 'event_prop', key: 'scroll_depth', op: 'gte', value: 75 }],
      action_type: 'custom_event',
      action_data: { event_name: 'high_engagement' },
      priority: 1,
    },
  ];

  for (const rule of rules) {
    const { rows: existing } = await client.query(
      'SELECT id FROM rules WHERE site_id = $1 AND name = $2',
      [siteId, rule.name]
    );

    if (existing.length) {
      console.log(`[skip] Rule: ${rule.name}`);
      continue;
    }

    await client.query(
      `INSERT INTO rules (site_id, name, trigger_event, conditions, action_type, action_data, priority)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [siteId, rule.name, rule.trigger_event,
       JSON.stringify(rule.conditions),
       rule.action_type,
       JSON.stringify(rule.action_data),
       rule.priority]
    );
    console.log(`[created] Rule: ${rule.name}`);
  }

  await client.end();
  console.log('\nSeed complete. Start the server with: npm run dev');
}

seed().catch(err => {
  console.error(err);
  process.exit(1);
});
