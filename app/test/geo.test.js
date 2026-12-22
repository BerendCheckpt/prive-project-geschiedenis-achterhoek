import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { before, test } from 'node:test';

import { Geo } from '../public/js/core/Geo.js';

before(async () => {
    const geoCoreWasm = await readFile(new URL('../public/wasm/geo/geo_wasm_bg.wasm', import.meta.url));
    await Geo.load(geoCoreWasm);
});

function haversine(a, b) {
const rad = (deg) => (deg * Math.PI) / 180;
const dLat = rad(b.lat - a.lat) / 2;
const dLon = rad(b.lon - a.lon) / 2;
const h =
Math.sin(dLat) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon) ** 2;
return 2 * 6371008.8 * Math.asin(Math.sqrt(h));
}
const doetinchem = { lat: 51.965, lon: 6.288 };
const winterswijk = { lat: 51.972, lon: 6.72 };
const stops = [
    { lat: 52.0, lon: 6.0 },
    { lat: 52.001, lon: 6.0 },
    { lat: 52.002, lon: 6.0 },
];
test('distance equals the JavaScript formula to a thousandth of a millimetre', () => {
    const rust = Geo.distance(doetinchem, winterswijk);
    assert.ok(Math.abs(rust - haversine(doetinchem, winterswijk)) < 1e-6, `got ${rust}`);
});
test('distance accepts the strings a form or a query string gives', () => {
    const a = { lat: '51.965', lon: '6.288' };
    const b = { lat: '51.972', lon: '6.72' };
    assert.equal(Geo.distance(a, b), Geo.distance(doetinchem, winterswijk));
});
test('route length adds up the legs', () => {
    const legs = haversine(stops[0], stops[1]) + haversine(stops[1], stops[2]);
    assert.ok(Math.abs(Geo.routeLength(stops) - legs) < 1e-6);
});
test('a route of one stop, or none, has length 0', () => {
    assert.equal(Geo.routeLength([stops[0]]), 0);
    assert.equal(Geo.routeLength([]), 0);
});