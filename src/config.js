import 'dotenv/config';

function require_env(key) {
  const val = process.env[key];
  if (!val) throw new Error(`Missing required environment variable: ${key}`);
  return val;
}

const config = Object.freeze({
  port: parseInt(process.env.PORT || '3000', 10),
  databaseUrl: require_env('DATABASE_URL'),
  adminUser: process.env.ADMIN_USER || 'admin',
  adminPass: process.env.ADMIN_PASS || 'changeme',
  publicUrl: process.env.PUBLIC_URL || null,
});

export default config;
