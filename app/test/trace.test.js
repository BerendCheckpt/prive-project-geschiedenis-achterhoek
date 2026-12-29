import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { before, beforeEach, test } from 'node:test';

import { Geo } from '../public/js/core/Geo.js';
import { Notifier } from '../public/js/core/dom.js';
import { RouteTrace, TraceRecorder } from '../public/js/core/RouteTrace.js';
import { TraceDrawing } from '../public/js/components/TraceDrawing.js';
import { MapView } from '../public/js/components/MapView.js';
import { RouteService } from '../src/services/RouteService.js';

before(async () => {
  await Geo.load(await readFile(new URL('../public/wasm/geo/geo_wasm_bg.wasm', import.meta.url)));
});
beforeEach(() => { MapView.routerInterval = 0; });

const [a, b, c] = [{ id: 1, lat: 52, lon: 6 }, { id: 2, lat: 52.01, lon: 6 }, { id: 3, lat: 52.02, lon: 6 }];
const tracePart = (from, to, line = 'free') => ({ from: from.id, to: to.id, line, path: [Geo.toLonLat(from), [6.1, 52.005], Geo.toLonLat(to)] });
const routerAnswer = (...paths) => ({
  ok: true,
  json: async () => ({ routes: [{ legs: paths.map((coordinates) => ({ steps: [{ geometry: { coordinates } }] })) }] }),
});

// --- which line a visitor gets ---

test('A visitor gets the trace of their own mode, otherwise the one for all modes, otherwise nothing', () => {
  const trace = new RouteTrace({ all: [tracePart(a, b)], motorcycle: [tracePart(b, c)] });
  assert.deepEqual(trace.tracePartsFor('motorcycle', [a, b, c]), [undefined, tracePart(b, c)]);
  assert.deepEqual(trace.tracePartsFor('walking', [a, b, c]), [tracePart(a, b), undefined]);
  assert.deepEqual(new RouteTrace().tracePartsFor('walking', [a, b, c]), [undefined, undefined]);
});

test('Reordering stops drops only the lines between stops that are no longer neighbours', () => {
  const d = { id: 4, lat: 52.03, lon: 6 };
  const traceParts = [tracePart(a, b), tracePart(b, c), tracePart(c, d)];
  assert.deepEqual(RouteTrace.neighbours(traceParts, [2, 1, 3, 4]), [tracePart(c, d)]);
  assert.deepEqual(RouteTrace.neighbours(traceParts, [1, 2, 4]), [tracePart(a, b)]);
  assert.deepEqual(RouteTrace.neighbours([{ line: 'free', path: [] }], [1, 2]), []);
});

test('A new line replaces the old one between the same stops, in its own trace', () => {
  const trace = new RouteTrace({ all: [tracePart(a, b)] });
  trace.setTracePart('all', tracePart(a, b, 'snap'));
  trace.setTracePart('walking', { ...tracePart(a, b), path: [[6.00000049, 52], [6, 52.01]] });
  assert.deepEqual(trace.traces.all, [tracePart(a, b, 'snap')]);
  assert.deepEqual(trace.traces.walking[0].path, [[6, 52], [6, 52.01]]);
  trace.removeTracePart('all', tracePart(a, b));
  assert.deepEqual(trace.traces.all, []);
});

test('The router is only asked for the lines that are missing', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => routerAnswer([[6.2, 52.001]], [[6.3, 52.011]]));
  const all = await MapView.routePath([a, b, c], { mode: 'walking', traceParts: [tracePart(a, b), tracePart(b, c)] });
  assert.equal(fetch.mock.callCount(), 0);
  assert.deepEqual(all, { paths: [tracePart(a, b).path, tracePart(b, c).path], straight: false });

  const mixed = await MapView.routePath([a, b, c], { mode: 'walking', traceParts: [undefined, tracePart(b, c)] });
  assert.equal(fetch.mock.callCount(), 1);
  assert.deepEqual(mixed.paths, [[[6, 52], [6.2, 52.001], [6, 52.01]], tracePart(b, c).path]);
});

// --- recording ---

const fix = (lat, accuracy = 10) => ({ lat, lon: 6, accuracy });

test('A recording ignores positions before the first pin', () => {
  const recorder = new TraceRecorder();
  recorder.addPosition(fix(51.99));
  assert.deepEqual(recorder.path, []);
  assert.equal(recorder.placePin(a), null);
  assert.deepEqual(recorder.path, [[6, 52]]);
});

test('Placing a pin ends the line and starts the next one there', () => {
  const recorder = new TraceRecorder();
  recorder.placePin(a);
  for (const lat of [52.00001, 52.005, 52.00501]) recorder.addPosition(fix(lat));
  assert.deepEqual(recorder.placePin(b), { from: 1, to: 2, line: 'free', path: [[6, 52], [6, 52.005], [6, 52.01]] });
  recorder.addPosition(fix(52.015));
  assert.deepEqual(recorder.placePin(c).path, [[6, 52.01], [6, 52.015], [6, 52.02]]);
});

test('A recording skips positions that are not accurate', () => {
  const recorder = new TraceRecorder();
  recorder.placePin(a);
  recorder.addPosition(fix(53, 900));
  assert.equal(recorder.position, null);
  assert.deepEqual(recorder.path, [[6, 52]]);
});

// --- drawing ---

class FakeMap {
  enablePicking(callback) { this.click = (lat, lon) => callback({ lat, lon }); }
  disablePicking() { this.click = null; }
  showDraft(path) { this.draft = path; }
}

test('Free keeps the line exactly as drawn, and a point can be taken back', async () => {
  const map = new FakeMap();
  const drawing = new TraceDrawing(map, { from: a, to: b, line: 'free', mode: 'walking' });
  map.click(52.003, 6.05);
  map.click(52.006, 6.09);
  drawing.undo();
  assert.deepEqual(await drawing.finish(), { from: 1, to: 2, line: 'free', path: [[6, 52], [6.05, 52.003], [6, 52.01]] });
  assert.equal(map.click, null);
  assert.deepEqual(map.draft, []);
});

test('Snap follows the paths past the clicked points', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => routerAnswer([[6.01, 52.001]], [[6.02, 52.004], [6.01, 52.009]]));
  const map = new FakeMap();
  const drawing = new TraceDrawing(map, { from: a, to: b, line: 'snap', mode: 'walking' });
  map.click(52.003, 6.05);
  const { line, path } = await drawing.finish();
  assert.equal(line, 'snap');
  assert.deepEqual(path, [[6, 52], [6.01, 52.001], [6.02, 52.004], [6.01, 52.009], [6, 52.01]]);
  assert.match(fetch.mock.calls.at(-1).arguments[0], /routed-foot\/route\/v1\/foot\/6,52;6\.05,52\.003;6,52\.01\?/);
});

test('Snap never saves a straight line when the router is unavailable', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const show = t.mock.method(Notifier, 'show', () => {});
  t.mock.method(globalThis, 'fetch', async () => ({ ok: false, status: 503 }));
  const drawing = new TraceDrawing(new FakeMap(), { from: a, to: b, line: 'snap', mode: 'walking' });
  assert.equal(await drawing.finish(), null);
  assert.equal(show.mock.callCount(), 1);
});

// --- validation ---

test('RouteService checks traces and keeps only lines between neighbouring stops', () => {
  assert.deepEqual(RouteService.parseTraces({ all: [tracePart(a, b), tracePart(a, c)], driving: [] }, [1, 2, 3]), [
    { mode: 'all', traceParts: [tracePart(a, b)] }, { mode: 'driving', traceParts: [] },
  ]);
  const invalid = [
    null, [], 'x', { raket: [] }, { all: {} }, { all: [null] }, { all: [{ ...tracePart(a, b), line: 'auto' }] },
    { all: [{ ...tracePart(a, b), path: [[6, 52]] }] }, { all: [{ ...tracePart(a, b), path: [[6, 52], [6, 95]] }] },
    { all: [{ ...tracePart(a, b), path: [[6, 52], null] }] }, { all: [{ ...tracePart(a, b), path: [[6, 52], [6]] }] },
  ];
  for (const traces of invalid) {
    assert.throws(() => RouteService.parseTraces(traces, [1, 2]), { status: 400 }, JSON.stringify(traces));
  }
});
