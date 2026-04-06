import express from 'express';
import morgan from 'morgan';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

import config from './config.js';
import { requireAuth } from './middleware/auth.js';
import { apiCors } from './middleware/cors.js';

import eventsRouter    from './routes/events.js';
import sitesRouter     from './routes/sites.js';
import rulesRouter     from './routes/rules.js';
import dashboardRouter from './routes/dashboard.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

const app = express();

// Security headers (relaxed for dashboard inline scripts)
app.use(helmet({ contentSecurityPolicy: false }));

// Request logging
app.use(morgan('dev'));

// Body parsing
app.use(express.json({ limit: '64kb' }));

// Rate limit the tracker endpoint
const eventsLimiter = rateLimit({
  windowMs: 60_000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests' },
});

// Static files (dashboard + tracker.min.js)
app.use(express.static(join(__dirname, 'public')));

// Routes
app.use('/api/events', eventsLimiter, eventsRouter);

// Management API — protected
app.use('/api', apiCors, requireAuth);
app.use('/api/sites', sitesRouter);
app.use('/api', rulesRouter);
app.use('/api/dashboard', dashboardRouter);

// Health check
app.get('/health', (req, res) => res.json({ ok: true }));

// Fallback: serve dashboard SPA for any non-API GET
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api')) {
    res.sendFile(join(__dirname, 'public', 'index.html'));
  } else {
    res.status(404).json({ error: 'Not found' });
  }
});

app.listen(config.port, () => {
  console.log(`TrackHub running on http://localhost:${config.port}`);
});

export default app;
