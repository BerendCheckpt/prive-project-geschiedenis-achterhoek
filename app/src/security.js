import { rateLimit } from 'express-rate-limit';
import { HttpError } from './errors.js';

const TILE_HOSTS ='https://tile.openstreetmap.org https://*.tile.openstreetmap.org';

const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  // OpenLayers sets inline styles on its controls and overlays
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${TILE_HOSTS}`,
  `connect-src 'self' ${TILE_HOSTS}`,
  "media-src 'self' blob:",
  "frame-ancestors 'self'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

export function securityHeaders(req, res, next) {
  res.set({
    'Content-Security-Policy': CSP,
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin', // OSM tile policy needs a referrer
    'X-Frame-Options': 'SAMEORIGIN',
    'Permissions-Policy': 'geolocation=(self), camera=(), microphone=()',
  });
  next();
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * CSRF protection for the cookie session: state-changing requests must come from this site.
 * Browsers send Origin (and Sec-Fetch-Site) on every POST/PUT/PATCH/DELETE, so a cross-site
 * form or fetch is rejected. Non-browser clients without these headers carry no victim cookie.
 */
export function csrfProtection(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next();
  const fetchSite = req.get('Sec-Fetch-Site');
  if (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'none') {
    return next(new HttpError(403, 'Verzoek van een andere site geweigerd'));
  }
  const origin = req.get('Origin');
  if (origin && !isSameHost(origin, req.get('Host'))) {
    return next(new HttpError(403, 'Verzoek van een andere site geweigerd'));
  }
  next();
}

function isSameHost(origin, host) {
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

const tooMany = (req, res, next) => next(new HttpError(429, 'Te veel verzoeken, probeer het later opnieuw'));

/** Allows `limit` requests per client IP per `windowMs`, then answers 429. */
export const rateLimiter = (windowMs, limit) =>
  rateLimit({ windowMs, limit, standardHeaders: 'draft-8', legacyHeaders: false, handler: tooMany });
