import basicAuth from 'express-basic-auth';
import config from '../config.js';

export const requireAuth = basicAuth({
  users: { [config.adminUser]: config.adminPass },
  challenge: true,
  realm: 'TrackHub',
});
