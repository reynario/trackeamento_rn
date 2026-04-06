/* TrackHub Dashboard — Vanilla JS SPA */

const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];

// ── State ─────────────────────────────────────────────────────────────────────
let currentSiteId = localStorage.getItem('_th_site') || null;
let currentPage = 'overview';
let sites = [];

// ── API helpers ───────────────────────────────────────────────────────────────
async function api(path, opts = {}) {
  const res = await fetch('/api' + path, {
    headers: { 'Content-Type': 'application/json', ...opts.headers },
    ...opts,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || 'API error');
  }
  if (res.status === 204) return null;
  return res.json();
}

// ── Toast ─────────────────────────────────────────────────────────────────────
let toastTimer;
function toast(msg, type = 'success') {
  const el = $('#toast');
  el.textContent = msg;
  el.className = `show ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = ''; }, 3000);
}

// ── Modal ─────────────────────────────────────────────────────────────────────
function openModal(html, onSubmit) {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `<div class="modal">${html}</div>`;
  document.body.appendChild(overlay);

  overlay.addEventListener('click', e => { if (e.target === overlay) overlay.remove(); });

  const form = $('form', overlay);
  if (form && onSubmit) {
    form.addEventListener('submit', async e => {
      e.preventDefault();
      try {
        await onSubmit(new FormData(form), overlay);
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  }

  return overlay;
}

// ── Sites selector ────────────────────────────────────────────────────────────
async function loadSites() {
  try {
    sites = await api('/sites');
  } catch {
    sites = [];
  }

  const sel = $('#site-select');
  sel.innerHTML = '<option value="">Selecionar site...</option>' +
    sites.map(s => `<option value="${s.id}" ${s.id === currentSiteId ? 'selected' : ''}>${s.name}</option>`).join('');
}

$('#site-select').addEventListener('change', e => {
  currentSiteId = e.target.value || null;
  if (currentSiteId) localStorage.setItem('_th_site', currentSiteId);
  else localStorage.removeItem('_th_site');
  render(currentPage);
});

// ── Router ────────────────────────────────────────────────────────────────────
function navigate(page) {
  currentPage = page;
  $$('.nav-link').forEach(a => a.classList.toggle('active', a.dataset.page === page));
  render(page);
}

window.addEventListener('hashchange', () => {
  const page = location.hash.replace('#/', '') || 'overview';
  navigate(page);
});

// ── Render dispatcher ─────────────────────────────────────────────────────────
function render(page) {
  const content = $('#page-content');
  content.innerHTML = '<div class="empty"><div class="icon">⏳</div><p>Carregando...</p></div>';

  if (!currentSiteId && page !== 'sites') {
    content.innerHTML = '<div class="empty"><div class="icon">🌐</div><p>Selecione ou cadastre um site para começar</p></div>';
    return;
  }

  const pages = { overview, events, sources, pages: pagesPage, conversions, leads, rules, sites: sitesPage };
  const fn = pages[page];
  if (fn) fn(content).catch(err => {
    content.innerHTML = `<div class="empty"><div class="icon">❌</div><p>${err.message}</p></div>`;
  });
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function fmt(n) { return Number(n).toLocaleString('pt-BR'); }
function fmtDate(d) { return new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }); }
function truncate(s, n = 60) { return s && s.length > n ? s.slice(0, n) + '…' : (s || '—'); }

function statsCard(label, value, color = '') {
  return `<div class="card"><div class="label">${label}</div><div class="value" style="color:${color}">${fmt(value)}</div></div>`;
}

function barChart(rows, labelKey, valueKey) {
  if (!rows.length) return '<div class="empty" style="padding:20px"><p>Sem dados</p></div>';
  const max = Math.max(...rows.map(r => Number(r[valueKey])));
  return `<div class="bar-chart">` +
    rows.map(r => {
      const pct = max ? Math.round((Number(r[valueKey]) / max) * 100) : 0;
      return `<div style="flex:1;display:flex;flex-direction:column;align-items:center">
        <div class="bar" style="height:${pct}px" title="${r[labelKey]}: ${r[valueKey]}"></div>
        <div class="bar-label">${String(r[labelKey]).slice(-5)}</div>
      </div>`;
    }).join('') + '</div>';
}

// ── Pages ─────────────────────────────────────────────────────────────────────

async function overview(el) {
  const [stats, chart] = await Promise.all([
    api(`/dashboard/${currentSiteId}/overview`),
    api(`/dashboard/${currentSiteId}/chart?days=14`),
  ]);

  el.innerHTML = `
    <h1>Visão Geral</h1>
    <div class="cards">
      ${statsCard('Pageviews', stats.pageviews, 'var(--accent)')}
      ${statsCard('Visitantes', stats.visitors, 'var(--accent2)')}
      ${statsCard('Sessões', stats.sessions)}
      ${statsCard('Conversões', stats.conversions, 'var(--success)')}
    </div>
    <div class="section">
      <h2>Pageviews — 14 dias</h2>
      <div class="chart-wrap">${barChart(chart, 'day', 'pageviews')}</div>
    </div>`;
}

async function events(el) {
  const rows = await api(`/dashboard/${currentSiteId}/events?limit=50`);

  el.innerHTML = `
    <h1>Eventos Recentes</h1>
    <div class="section table-wrap">
      <table>
        <thead><tr>
          <th>Tipo</th><th>Página</th><th>Elemento</th><th>Propriedades</th><th>Hora</th>
        </tr></thead>
        <tbody>
          ${rows.map(r => `<tr>
            <td><span class="badge badge-purple">${r.event_type}</span></td>
            <td title="${r.page_url}">${truncate(r.page_url, 50)}</td>
            <td><code>${r.element || '—'}</code></td>
            <td><code>${truncate(JSON.stringify(r.properties), 50)}</code></td>
            <td>${fmtDate(r.occurred_at)}</td>
          </tr>`).join('') || '<tr><td colspan="5" class="empty">Sem eventos</td></tr>'}
        </tbody>
      </table>
    </div>`;
}

async function sources(el) {
  const rows = await api(`/dashboard/${currentSiteId}/traffic-sources`);

  el.innerHTML = `
    <h1>Origens de Tráfego</h1>
    <div class="section table-wrap">
      <table>
        <thead><tr><th>Fonte</th><th>Mídia</th><th>Campanha</th><th>Sessões</th></tr></thead>
        <tbody>
          ${rows.map(r => `<tr>
            <td>${r.source}</td>
            <td><span class="badge badge-gray">${r.medium}</span></td>
            <td>${r.campaign}</td>
            <td><strong>${fmt(r.sessions)}</strong></td>
          </tr>`).join('') || '<tr><td colspan="4" class="empty">Sem dados</td></tr>'}
        </tbody>
      </table>
    </div>`;
}

async function pagesPage(el) {
  const rows = await api(`/dashboard/${currentSiteId}/top-pages`);

  el.innerHTML = `
    <h1>Páginas Mais Acessadas</h1>
    <div class="section table-wrap">
      <table>
        <thead><tr><th>URL</th><th>Pageviews</th><th>Visitantes Únicos</th></tr></thead>
        <tbody>
          ${rows.map(r => `<tr>
            <td title="${r.page_url}">${truncate(r.page_url, 70)}</td>
            <td>${fmt(r.pageviews)}</td>
            <td>${fmt(r.unique_visitors)}</td>
          </tr>`).join('') || '<tr><td colspan="3" class="empty">Sem dados</td></tr>'}
        </tbody>
      </table>
    </div>`;
}

async function conversions(el) {
  const rows = await api(`/dashboard/${currentSiteId}/conversions?limit=50`);

  el.innerHTML = `
    <h1>Conversões</h1>
    <div class="section table-wrap">
      <table>
        <thead><tr><th>Regra</th><th>Valor</th><th>Fonte</th><th>Campanha</th><th>Página de Entrada</th><th>Data</th></tr></thead>
        <tbody>
          ${rows.map(r => `<tr>
            <td><span class="badge badge-green">${r.rule_name || '—'}</span></td>
            <td>${r.value ? `R$ ${Number(r.value).toFixed(2)}` : '—'}</td>
            <td>${r.utm_source || 'direct'}</td>
            <td>${r.utm_campaign || '—'}</td>
            <td title="${r.landing_page}">${truncate(r.landing_page, 40)}</td>
            <td>${fmtDate(r.converted_at)}</td>
          </tr>`).join('') || '<tr><td colspan="6" class="empty">Sem conversões</td></tr>'}
        </tbody>
      </table>
    </div>`;
}

async function leads(el) {
  const rows = await api(`/dashboard/${currentSiteId}/leads?limit=50`);

  el.innerHTML = `
    <h1>Leads</h1>
    <div class="section table-wrap">
      <table>
        <thead><tr><th>Nome</th><th>Email</th><th>Telefone</th><th>Fonte</th><th>Data</th></tr></thead>
        <tbody>
          ${rows.map(r => `<tr>
            <td>${r.name || '—'}</td>
            <td>${r.email || '—'}</td>
            <td>${r.phone || '—'}</td>
            <td>${r.utm_source || 'direct'}</td>
            <td>${fmtDate(r.captured_at)}</td>
          </tr>`).join('') || '<tr><td colspan="5" class="empty">Sem leads</td></tr>'}
        </tbody>
      </table>
    </div>`;
}

async function rules(el) {
  const rows = await api(`/sites/${currentSiteId}/rules`);

  el.innerHTML = `
    <h1>Regras</h1>
    <div style="margin-bottom:20px">
      <button class="btn btn-primary" id="btn-new-rule">+ Nova Regra</button>
    </div>
    <div class="section table-wrap">
      <table>
        <thead><tr><th>Nome</th><th>Dispara em</th><th>Ação</th><th>Condições</th><th>Status</th><th></th></tr></thead>
        <tbody id="rules-tbody">
          ${rows.map(r => `<tr>
            <td><strong>${r.name}</strong></td>
            <td><span class="badge badge-purple">${r.trigger_event}</span></td>
            <td><span class="badge badge-green">${r.action_type}</span></td>
            <td>${r.conditions.length} condição(ões)</td>
            <td><span class="badge ${r.is_active ? 'badge-green' : 'badge-gray'}">${r.is_active ? 'Ativa' : 'Inativa'}</span></td>
            <td>
              <button class="btn btn-ghost btn-toggle-rule" data-id="${r.id}" data-active="${r.is_active}" style="font-size:12px;padding:4px 10px">${r.is_active ? 'Desativar' : 'Ativar'}</button>
              <button class="btn btn-danger btn-del-rule" data-id="${r.id}" style="font-size:12px;padding:4px 10px;margin-left:6px">Excluir</button>
            </td>
          </tr>`).join('') || '<tr><td colspan="6" class="empty">Nenhuma regra</td></tr>'}
        </tbody>
      </table>
    </div>`;

  $('#btn-new-rule').addEventListener('click', () => showNewRuleModal());

  $$('.btn-toggle-rule', el).forEach(btn => {
    btn.addEventListener('click', async () => {
      const active = btn.dataset.active === 'true';
      await api(`/rules/${btn.dataset.id}`, {
        method: 'PUT',
        body: JSON.stringify({ is_active: !active }),
      });
      toast('Regra atualizada');
      rules(el);
    });
  });

  $$('.btn-del-rule', el).forEach(btn => {
    btn.addEventListener('click', async () => {
      if (!confirm('Excluir esta regra?')) return;
      await api(`/rules/${btn.dataset.id}`, { method: 'DELETE' });
      toast('Regra excluída');
      rules(el);
    });
  });
}

function showNewRuleModal() {
  const condTypes = ['url_contains','selector_match','text_contains','form_id','event_prop'];
  const html = `
    <h2>Nova Regra</h2>
    <form id="rule-form">
      <div class="form-group">
        <label>Nome</label>
        <input type="text" name="name" placeholder="Ex: Conversão página obrigado" required />
      </div>
      <div class="form-group">
        <label>Dispara quando o evento for</label>
        <select name="trigger_event" required>
          <option value="page_view">page_view</option>
          <option value="click">click</option>
          <option value="form_submit">form_submit</option>
          <option value="scroll">scroll</option>
          <option value="whatsapp_click">whatsapp_click</option>
          <option value="external_link">external_link</option>
        </select>
      </div>
      <div class="form-group">
        <label>Tipo de Condição</label>
        <select name="cond_type">
          ${condTypes.map(t => `<option value="${t}">${t}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label>Valor da Condição</label>
        <input type="text" name="cond_value" placeholder="Ex: /obrigado ou .btn-comprar" />
      </div>
      <div class="form-group">
        <label>Ação</label>
        <select name="action_type" required>
          <option value="conversion">conversion</option>
          <option value="lead">lead</option>
          <option value="webhook">webhook</option>
        </select>
      </div>
      <div class="form-group">
        <label>Valor monetário (opcional)</label>
        <input type="text" name="action_value" placeholder="Ex: 297" />
      </div>
      <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:20px">
        <button type="button" class="btn btn-ghost" id="btn-cancel">Cancelar</button>
        <button type="submit" class="btn btn-primary">Criar Regra</button>
      </div>
    </form>`;

  const overlay = openModal(html, async (formData) => {
    const condType  = formData.get('cond_type');
    const condValue = formData.get('cond_value');
    const conditions = condValue ? [{ type: condType, value: condValue }] : [];
    const actionValue = formData.get('action_value');

    await api(`/sites/${currentSiteId}/rules`, {
      method: 'POST',
      body: JSON.stringify({
        name:          formData.get('name'),
        trigger_event: formData.get('trigger_event'),
        conditions,
        action_type:   formData.get('action_type'),
        action_data:   actionValue ? { value: parseFloat(actionValue) } : {},
      }),
    });

    toast('Regra criada!');
    overlay.remove();
    render('rules');
  });

  $('#btn-cancel', overlay).addEventListener('click', () => overlay.remove());
}

async function sitesPage(el) {
  const rows = await api('/sites');

  el.innerHTML = `
    <h1>Sites</h1>
    <div style="margin-bottom:20px">
      <button class="btn btn-primary" id="btn-new-site">+ Novo Site</button>
    </div>
    <div class="section table-wrap">
      <table>
        <thead><tr><th>Nome</th><th>Domínio</th><th>Criado em</th><th></th></tr></thead>
        <tbody>
          ${rows.map(s => `<tr>
            <td><strong>${s.name}</strong></td>
            <td>${s.domain}</td>
            <td>${fmtDate(s.created_at)}</td>
            <td>
              <button class="btn btn-ghost btn-snippet" data-id="${s.id}" style="font-size:12px;padding:4px 10px">Ver Snippet</button>
              <button class="btn btn-danger btn-del-site" data-id="${s.id}" style="font-size:12px;padding:4px 10px;margin-left:6px">Excluir</button>
            </td>
          </tr>`).join('') || '<tr><td colspan="4" class="empty">Nenhum site cadastrado</td></tr>'}
        </tbody>
      </table>
    </div>`;

  $('#btn-new-site').addEventListener('click', showNewSiteModal);

  $$('.btn-snippet', el).forEach(btn => {
    btn.addEventListener('click', async () => {
      const data = await api(`/sites/${btn.dataset.id}/snippet`);
      const overlay = openModal(`
        <h2>Instalar TrackHub</h2>
        <p style="color:var(--muted);margin-bottom:16px;font-size:13px">Cole este código antes do &lt;/head&gt; do seu site:</p>
        <div class="snippet-box">${data.snippet.replace(/</g, '&lt;')}</div>
        <div style="margin-top:20px;display:flex;gap:10px;justify-content:flex-end">
          <button class="btn btn-success" id="btn-copy-snippet">Copiar</button>
          <button class="btn btn-ghost" id="btn-close-snippet">Fechar</button>
        </div>`);

      $('#btn-copy-snippet', overlay).addEventListener('click', async () => {
        await navigator.clipboard.writeText(data.snippet);
        toast('Snippet copiado!');
      });
      $('#btn-close-snippet', overlay).addEventListener('click', () => overlay.remove());
    });
  });

  $$('.btn-del-site', el).forEach(btn => {
    btn.addEventListener('click', async () => {
      if (!confirm('Excluir este site e todos os seus dados?')) return;
      await api(`/sites/${btn.dataset.id}`, { method: 'DELETE' });
      if (currentSiteId === btn.dataset.id) {
        currentSiteId = null;
        localStorage.removeItem('_th_site');
      }
      toast('Site excluído');
      await loadSites();
      sitesPage(el);
    });
  });
}

function showNewSiteModal() {
  const overlay = openModal(`
    <h2>Novo Site</h2>
    <form>
      <div class="form-group">
        <label>Nome</label>
        <input type="text" name="name" placeholder="Ex: Minha Loja" required />
      </div>
      <div class="form-group">
        <label>Domínio</label>
        <input type="text" name="domain" placeholder="Ex: minhaloja.com.br" required />
      </div>
      <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:20px">
        <button type="button" class="btn btn-ghost" id="btn-cancel-site">Cancelar</button>
        <button type="submit" class="btn btn-primary">Criar Site</button>
      </div>
    </form>`, async (formData) => {
      const site = await api('/sites', {
        method: 'POST',
        body: JSON.stringify({
          name:   formData.get('name'),
          domain: formData.get('domain'),
        }),
      });
      toast('Site criado!');
      overlay.remove();
      await loadSites();
      currentSiteId = site.id;
      localStorage.setItem('_th_site', site.id);
      $('#site-select').value = site.id;
      navigate('sites');
    });

  $('#btn-cancel-site', overlay).addEventListener('click', () => overlay.remove());
}

// ── Boot ──────────────────────────────────────────────────────────────────────
(async function boot() {
  await loadSites();

  $$('.nav-link').forEach(a => {
    a.addEventListener('click', e => {
      e.preventDefault();
      navigate(a.dataset.page);
    });
  });

  const page = location.hash.replace('#/', '') || 'overview';
  navigate(page);
})();
