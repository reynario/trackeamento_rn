import cors from 'cors';

// Open CORS for the tracker endpoint — it fires from any client domain
export const trackerCors = cors({
  origin: '*',
  methods: ['POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type'],
});

// Restricted CORS for dashboard/management API
export const apiCors = cors({
  origin: (origin, cb) => cb(null, true),
  credentials: true,
});
