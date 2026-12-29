import { Geo } from './Geo.js';

const MIN_METERS = 5;
const MAX_ACCURACY_METERS = 50;

/**
 * Dit zijn de verschillende traces die bij een route horen. 
 * Verder behoren deze traces ook tot de vervoerswijze.
 * Een trace bevat de volgende data: { from, to, line, path }.
 * Een trace krijgt standaard de horizontale afstand wanneer er geen specifieke trace
 * is gemaakt.
 */
export class RouteTrace {
  static ALL = 'all';
  static MODES = [RouteTrace.ALL, ...Object.keys(Geo.TRAVEL_MODES)];
  static LINES = ['snap', 'free'];

  /** @param {Object<string, object[]>} traces per tracing methode. */
  constructor(traces = {}) {
    this.traces = { ...traces };
  }

  /** Traces naar pins in de buurt. */
  static neighbours(traceParts, pinIds) {
    const next = new Map(pinIds.slice(1).map((id, i) => [pinIds[i], id]));
    return traceParts.filter((part) => next.has(part.from) && next.get(part.from) === part.to);
  }

  /** Hier halen wij stukjes van de trace op die tussen de stops zelf liggen. */
  traceParts(traceMode, stops) {
    const traceParts = this.traces[traceMode] ?? [];
    return stops.slice(1).map((stop, i) => traceParts.find((part) => part.from === stops[i].id && part.to === stop.id));
  }

  /** 
   * Traces worden opgehaald per vervoerswijze. 
   * Als standaard en bij gebrek aan beter wordt een generiek trace opgehaald. 
   */
  tracePartsFor(travelMode, stops) {
    const own = this.traceParts(travelMode, stops);
    return own.some(Boolean) ? own : this.traceParts(RouteTrace.ALL, stops);
  }

  /** 
   * Hier bewerken wij de gedeelte van een trace. 
   * Wij geven ook mee hoe de trace wordt gemaakt. 
   */
  setTracePart(traceMode, tracePart) {
    this.removeTracePart(traceMode, tracePart);
    const path = tracePart.path.map((point) => point.map((degrees) => Number(degrees.toFixed(6)))); // about 10 cm
    this.traces[traceMode].push({ ...tracePart, path });
  }

  removeTracePart(traceMode, { from, to }) {
    this.traces[traceMode] = (this.traces[traceMode] ?? []).filter((part) => part.from !== from || part.to !== to);
  }
}

/** Deze klasse neemt de traces op. */
export class TraceRecorder {
  /** De laatste en meest accurate positie. */
  position = null;
  /** 
   * De pin waar de trace begint. 
   * Bij null dan wordt er nog geen trace aangemaakt. 
   * Je moet dus eerst een pin plaatsen om te beginnen. 
   */
  lastPin = null;
  #track = [];

  /** @param {{ lat: number, lon: number, accuracy: number }} position */
  addPosition(position) {
    if (position.accuracy > MAX_ACCURACY_METERS) return;
    this.position = position;
    if (this.lastPin) this.#track.push(Geo.toLonLat(position));
  }

  /** Het pad vanaf de laatste pin. */
  get path() {
    return this.lastPin ? [Geo.toLonLat(this.lastPin), ...this.#track] : [];
  }

  /** 
   * Beindigt de huidge trace en start een nieuwe. 
   * Het resultaat wordt teruggestuurd of niet op basis van of lastPin een waarde heeft. 
   */
  placePin(pin) {
    const tracePart = this.lastPin && {
      from: this.lastPin.id, to: pin.id, line: 'free', path: Geo.thinPath([...this.path, Geo.toLonLat(pin)], MIN_METERS),
    };
    this.lastPin = pin;
    this.#track = [];
    return tracePart;
  }
}
