import { randomBytes, timingSafeEqual } from 'node:crypto';
import { rateLimit } from 'express-rate-limit';
import { HttpError } from './errors.js';

const TILE_HOSTS ='https://tile.openstreetmap.org https://*.tile.openstreetmap.org';

const CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  // OpenLayers sets inline styles on its controls and overlays
  "style-src 'self'",
  `img-src 'self' data: blob: ${TILE_HOSTS}`,
  // routing.openstreetmap.de: path along the roads for MapView.showRoute
  `connect-src 'self' https://routing.openstreetmap.de ${TILE_HOSTS}`,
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

export const CSRF_COOKIE = 'ga.csrf';
export const CSRF_HEADER = 'X-CSRF-Token';

/**
 * CSRF protection for the cookie session (double-submit token). Every API response sets a random
 * `ga.csrf` cookie if the browser has none; the front end copies it into the X-CSRF-Token header
 * of each state-changing request. Another site can make the browser send the cookie, but cannot
 * read it, so it cannot set the matching header. As a second line, requests that the browser marks
 * as cross-site (Origin / Sec-Fetch-Site) are rejected too.
 */
export function csrfProtection(req, res, next) {
  const cookieToken = readCookie(req, CSRF_COOKIE);
  if (!cookieToken) {
    // Readable by the page script (not httpOnly): it has to copy the value into the header.
    // The literal name keeps CodeQL's js/missing-token-validation able to see this is a CSRF cookie.
    res.cookie('ga.csrf', randomBytes(32).toString('hex'), { sameSite: 'strict', secure: req.secure, path: '/' });
  }
  if (SAFE_METHODS.has(req.method)) return next();
  if (isCrossSite(req)) return next(new HttpError(403, 'Verzoek van een andere site geweigerd'));
  if (!tokensMatch(cookieToken, req.get(CSRF_HEADER))) {
    return next(new HttpError(403, 'Beveiligingscode ontbreekt of klopt niet; herlaad de pagina'));
  }
  next();
}

function readCookie(req, name) {
  for (const part of (req.get('Cookie') || '').split(';')) {
    const [key, ...value] = part.trim().split('=');
    if (key === name) return decodeURIComponent(value.join('='));
  }
  return undefined;
}

function tokensMatch(cookieToken, headerToken) {
  if (!cookieToken || !headerToken) return false;
  const a = Buffer.from(cookieToken);
  const b = Buffer.from(headerToken);
  return a.length === b.length && timingSafeEqual(a, b);
}

function isCrossSite(req) {
  const fetchSite = req.get('Sec-Fetch-Site');
  if (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'none') return true;
  const origin = req.get('Origin');
  return Boolean(origin) && !isSameHost(origin, req.get('Host'));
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
