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

test('Distances are calculated properly and according to Geo core.', () => {
    const rust = Geo.distance(doetinchem, winterswijk);
    const haversineResult = haversine(doetinchem, winterswijk);
    assert.ok(Math.abs(rust - haversineResult) < 1e-6, `got haversine ${haversineResult}`);
});

test('Distances can be calculated with strings.', () => {
    const a = { lat: '51.965', lon: '6.288' };
    const b = { lat: '51.972', lon: '6.72' };
    assert.equal(Geo.distance(a, b), Geo.distance(doetinchem, winterswijk));
});

test('Route length adds up all the distances between consecutive stops.', () => {
    const legs = haversine(stops[0], stops[1]) + haversine(stops[1], stops[2]);
    assert.ok(Math.abs(Geo.routeLength(stops) - legs) < 1e-6);
});

test('A route with one stop or less has a lenght of 0.', () => {
    assert.equal(Geo.routeLength([stops[0]]), 0);
    assert.equal(Geo.routeLength([]), 0);
});

test('follow() returns a RouteFollower that keeps track its next stop.', () => {
    const follower = Geo.follow(stops);

    try {
        assert.equal(follower.nextStopIndex, 0);
        assert.equal(follower.update(52.0001, 6.0), 1);
        assert.equal(follower.nextStopIndex, 1);
    } finally {
        follower.free();
    }
})

test('A freed follower can not be reused.', () => {
    const follower = Geo.follow(stops);
    follower.free();
    assert.throws(() => follower.update(52.0001, 6.0), /null pointer/);
})