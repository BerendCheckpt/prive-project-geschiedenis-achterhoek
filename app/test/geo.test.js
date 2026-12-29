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
    const follower = Geo.follow(stops, 'walking');

    try {
        assert.equal(follower.nextStopIndex, 0);
        assert.equal(follower.update(52.0001, 6.0), 1);
        assert.equal(follower.nextStopIndex, 1);
    } finally {
        follower.free();
    }
})

test('A freed follower can not be reused.', () => {
    const follower = Geo.follow(stops, 'walking');
    follower.free();
    assert.throws(() => follower.update(52.0001, 6.0), /null pointer/);
})

test('Every travel mode in JavaScript is known in Rust under its own name.', () => {
    const inRust = Object.keys(Geo.TRAVEL_MODES).map((mode) => {
        const follower = Geo.follow(stops, mode);
        const travelMode = follower.travelMode;
        follower.free();
        return [mode, travelMode];
    });

    assert.deepEqual(Object.fromEntries(inRust), {
        walking: 'Benenwagen', bicycling: 'Cycling', motorcycle: 'Motorcycle', driving: 'Car',
    });
});

test('A follower measures along the path, and not at all to a stop that was passed.', () => {
    const follower = Geo.follow(stops, 'bicycling');
    const detour = [[6.0, 52.0], [6.01, 52.0], [6.01, 52.001], [6.0, 52.001]]; // [lon, lat], as in GeoJSON

    try {
        assert.equal(follower.start(52.0, 6.0), false);
        follower.update(52.0, 6.0);
        Geo.setPathToNextStop(follower, 1, detour);

        const length = Geo.routeLength(detour);
        assert.ok(length > 10 * Geo.distance(stops[0], stops[1]));
        assert.ok(Math.abs(follower.distanceTo(1, 52.0, 6.0) - length) < 0.5);
        assert.equal(follower.distanceTo(0, 52.0, 6.0), undefined);
    } finally {
        follower.free();
    }
});

test('Away from the first stop the route starts at the user.', () => {
    const follower = Geo.follow(stops, 'driving');

    try {
        assert.equal(follower.start(51.99, 6.0), true);
        assert.equal(follower.update(51.99, 6.0), 0);
    } finally {
        follower.free();
    }
});

const route = { id: 7, name: 'Langs de Oude IJssel', summary: 'Kastelen & molens' };
const gpxStops = [
{ pin_id: 31, title: 'Huis "De Kemnade"', summary: "Huis waar de familie De Kemnada heeft gewoond", lat: 51.93, lon: 6.32 },
{ pin_id: 32, title: 'Stuw <1920>', summary: 'Een stuw uit 1920', lat: 52.0, lon: 6.5 },
];

/** The same document built in JavaScript. In the app this is RouteExporter.gpx(). */
function gpxInJavaScript(route, stops, baseUrl) {
    const entities = { '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' };
    const xml = (s) => String(s).replace(/[<>&'"]/g, (c) => entities[c]);

    const lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<gpx version="1.1" creator="Geschiedenis Achterhoek"' +
        ' xmlns="http://www.topografix.com/GPX/1/1">',
        '    <metadata>',
        `        <name>${xml(route.name)}</name>`,
        `        <desc>${xml(route.summary)}</desc>`,
        `        <link href="${xml(baseUrl)}/routes/${route.id}"/>`,
        '    </metadata>',
        ...stops.flatMap((stop) => [
        `    <wpt lat="${stop.lat}" lon="${stop.lon}">`,
        `        <name>${xml(stop.title)}</name>`,
        `        <desc>${xml(stop.summary)}</desc>`,
        `        <link href="${xml(baseUrl)}/pins/${stop.pin_id}"/>`,
        '    </wpt>',
        ]),
        '    <rte>',
        `        <name>${xml(route.name)}</name>`,
        ...stops.flatMap((stop) => [
        `        <rtept lat="${stop.lat}" lon="${stop.lon}">`,
        `            <name>${xml(stop.title)}</name>`,
        `            <link href="${xml(baseUrl)}/pins/${stop.pin_id}"/>`,
        '        </rtept>',
        ]),
        '    </rte>',
        '</gpx>',
    ];
    return `${lines.join('\n')}\n`;
}

test('JavaScript generates the same gpx_route result as in Rust.', () => {
    const rust = Geo.gpx(route, gpxStops, 'https://example.test');
    assert.equal(rust, gpxInJavaScript(route, gpxStops, 'https://example.test'));
});