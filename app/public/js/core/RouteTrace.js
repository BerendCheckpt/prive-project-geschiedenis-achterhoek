import { Geo } from './Geo.js';

const MIN_METERS = 5; // positions closer together than this do not change the line
const MAX_ACCURACY_METERS = 50; // a less accurate position would pull the line away from the path

/**
 * The custom lines of a route. A trace belongs to one travel mode or to all of them, and consists
 * of trace parts { from, to, line, path }, one per pair of stops: `from` and `to` are pin ids, `line` is
 * 'snap' or 'free' and `path` holds [lon, lat] points. A pair of stops without a trace part gets the
 * automatic path.
 */
export class RouteTrace {
  static ALL = 'all';
  static MODES = [RouteTrace.ALL, ...Object.keys(Geo.TRAVEL_MODES)];
  static LINES = ['snap', 'free'];

  /** @param {Object<string, object[]>} traces trace parts per trace mode, as in the API */
  constructor(traces = {}) {
    this.traces = { ...traces };
  }

  /** The trace parts whose stops still follow each other in `pinIds`. */
  static neighbours(traceParts, pinIds) {
    const next = new Map(pinIds.slice(1).map((id, i) => [pinIds[i], id]));
    return traceParts.filter((part) => next.has(part.from) && next.get(part.from) === part.to);
  }

  /** The parts of one trace: per pair of stops a trace part, or undefined. */
  traceParts(traceMode, stops) {
    const traceParts = this.traces[traceMode] ?? [];
    return stops.slice(1).map((stop, i) => traceParts.find((part) => part.from === stops[i].id && part.to === stop.id));
  }

  /** What a visitor gets: the trace for their own travel mode, otherwise the one for all travel modes. */
  tracePartsFor(travelMode, stops) {
    const own = this.traceParts(travelMode, stops);
    return own.some(Boolean) ? own : this.traceParts(RouteTrace.ALL, stops);
  }

  setTracePart(traceMode, tracePart) {
    this.removeTracePart(traceMode, tracePart);
    const path = tracePart.path.map((point) => point.map((degrees) => Number(degrees.toFixed(6)))); // about 10 cm
    this.traces[traceMode].push({ ...tracePart, path });
  }

  removeTracePart(traceMode, { from, to }) {
    this.traces[traceMode] = (this.traces[traceMode] ?? []).filter((part) => part.from !== from || part.to !== to);
  }
}

/** Records a walked route: the positions between two pins become a free trace part. */
export class TraceRecorder {
  /** Last position that was accurate enough. */
  position = null;
  /** The pin where the current trace part started; nothing is recorded before the first one. */
  lastPin = null;
  #track = [];

  /** @param {{ lat: number, lon: number, accuracy: number }} position */
  addPosition(position) {
    if (position.accuracy > MAX_ACCURACY_METERS) return;
    this.position = position;
    if (this.lastPin) this.#track.push(Geo.toLonLat(position));
  }

  /** The line since the last pin. */
  get path() {
    return this.lastPin ? [Geo.toLonLat(this.lastPin), ...this.#track] : [];
  }

  /** Ends the current trace part at this pin and starts the next one there. Returns it, or null at the first pin. */
  placePin(pin) {
    const tracePart = this.lastPin && {
      from: this.lastPin.id, to: pin.id, line: 'free', path: Geo.thinPath([...this.path, Geo.toLonLat(pin)], MIN_METERS),
    };
    this.lastPin = pin;
    this.#track = [];
    return tracePart;
  }
}
