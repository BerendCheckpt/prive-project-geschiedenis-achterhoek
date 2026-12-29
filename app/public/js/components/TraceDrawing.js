import { Geo } from '../core/Geo.js';
import { Notifier } from '../core/dom.js';
import { MapView } from './MapView.js';

/**
 * Drawing a tracing with the following modes:
 * - auto: automatic path between placed points.
 * - snap: drawn line snaps to nearest road.
 * - free: line drawn stays as is. (useful for new routes that are planned to be created).
 */
export class TraceDrawing {
  /**
   * @param {MapView} map
   * @param {{ from: object, to: object, line: 'snap'|'free', mode: string }} options
   */
  constructor(map, { from, to, line, mode }) {
    Object.assign(this, { map, from, to, line, mode });
    this.path = null;
    this.map.enablePicking((point) => this.show([...this.points, point]), { marker: false });
    this.show([]);
  }

  undo() {
    this.show(this.points.slice(0, -1));
  }

  show(points) {
    this.request?.abort();
    this.request = new AbortController();
    this.points = points;
    this.shown = this.draw(points, this.request.signal);
  }

  async draw(points, signal) {
    const all = [this.from, ...points, this.to];
    const { path, straight } = this.line === 'free'
      ? { path: all.map(Geo.toLonLat), straight: false }
      : await MapView.snapPath(all, this.mode, signal);
    if (signal.aborted) return;
    if (straight) { 
      this.points = this.lastPoints ?? [];
      Notifier.show('De router is niet bereikbaar. Probeer het opnieuw, of teken deze lijn vrij.');
      return;
    }
    this.lastPoints = points;
    this.path = path;
    this.map.showDraft(path);
  }

  async finish() {
    await this.shown;
    this.cancel();
    return this.path && { from: this.from.id, to: this.to.id, line: this.line, path: this.path };
  }

  cancel() {
    this.request.abort();
    this.map.disablePicking();
    this.map.showDraft([]);
  }
}
