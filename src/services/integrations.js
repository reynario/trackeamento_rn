/**
 * Integration dispatcher — stub for MVP.
 * Called when a rule fires to trigger external platform events.
 *
 * Future integrations: Meta CAPI, Google Ads, webhooks.
 */

export async function dispatch(rule, event, derivedEventId) {
  const { action_type, action_data } = rule;

  switch (action_type) {
    case 'conversion':
      // TODO: fire Meta CAPI / Google Ads conversion
      console.log(`[integration] conversion fired for rule "${rule.name}" (event ${derivedEventId})`);
      break;

    case 'lead':
      // TODO: fire CRM webhook
      console.log(`[integration] lead captured for rule "${rule.name}" (event ${derivedEventId})`);
      break;

    case 'webhook':
      if (action_data?.url) {
        // TODO: POST to action_data.url
        console.log(`[integration] webhook → ${action_data.url}`);
      }
      break;

    default:
      console.log(`[integration] unknown action_type "${action_type}" for rule "${rule.name}"`);
  }
}
