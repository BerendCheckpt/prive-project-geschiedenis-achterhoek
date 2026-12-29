import { canEdit } from '../auth/roles.js';
import { badRequest, forbidden, notFound } from '../errors.js';
import { PinCriteria } from '../db/repositories/PinCriteria.js';
import { RouteTrace } from '../../public/js/core/RouteTrace.js';
import { bool, ids, num, text } from '../validate.js';
import { PinFilter } from './PinFilter.js';
import { PinService } from './PinService.js';
import { RouteExporter } from './RouteExporter.js';

const NOT_FOUND = 'Route niet gevonden';

export class RouteService {
  /** @param {import('../db/repositories/Repositories.js').Repositories} repos */
  constructor(repos, exporter = new RouteExporter()) {
    this.repos = repos;
    this.exporter = exporter;
  }

  static parseInput(body) {
    const pinIds = ids(body.pinIds);
    return {
      route: {
        title: text(body.title, 'Titel', { required: true, max: 200 }),
        description: text(body.description, 'Beschrijving', { max: 5000 }),
        // left out: the database default for a new route, unchanged for an existing one
        travel_mode: body.travel_mode === undefined ? undefined : RouteService.parseTravelMode(body.travel_mode),
        published: bool(body.published, true),
      },
      pinIds,
      traces: body.traces === undefined ? undefined : RouteService.parseTraces(body.traces, pinIds),
    };
  }

  /** 
   * Haal geldige traces op.
   * Als een trace niet meer wordt gevolgd of al is geweest dan wordt deze ook overgeslagen
   */
  static parseTraces(traces, pinIds) {
    const invalid = () => badRequest('Ongeldige trace');

    if (traces === null 
      || typeof traces !== 'object' 
      || Array.isArray(traces)
    ) throw invalid();

    return Object.entries(traces).map(([mode, traceParts]) => {
      if (!RouteTrace.MODES.includes(mode) || !Array.isArray(traceParts)) throw invalid();

      const parsed = traceParts.map((part) => {
        if (!RouteTrace.LINES.includes(part?.line) 
          || !Array.isArray(part.path) 
          || part.path.length < 2
        ) throw invalid();

        const path = part.path.map((point) => {
          if (!Array.isArray(point)) throw invalid();
          return [
            num(point[0], 'Lengtegraad', { 
              required: true, 
              min: -180, 
              max: 180 
            }),
            num(point[1], 'Breedtegraad', { 
              required: true, 
              min: -90, 
              max: 90 
            }),
          ];
        });
        return { from: part.from, to: part.to, line: part.line, path };
      });
      return { mode, traceParts: RouteTrace.neighbours(parsed, pinIds) };
    });
  }

  static parseTravelMode(mode) {
    if (!RouteExporter.TRAVEL_MODES.includes(mode)) 
      throw badRequest('Onbekende vervoerswijze');
    
    return mode;
  }

  /** Same filters as pins, except `pin` (ids) replaces `route`. */
  list(query, user) {
    const scope = PinService.scopeFor(query, user);
    const filter = PinFilter.fromQuery({ ...query, route: undefined });
    return this.repos.routes.search({
      ...scope,
      pinIds: ids(query.pin),
      pinCriteria: filter.isEmpty ? null : new PinCriteria(filter, { 
        publishedOnly: true, 
        userId: user?.id 
      }),
    });
  }

  async get(id, user) {
    const route = await this.repos.routes.findById(id);
    const editable = route && canEdit(user, route);

    if (!route || (!route.published && !editable)) 
      throw notFound(NOT_FOUND);

    const stops = await this.repos.routes.stops(id, { publishedOnly: !editable });
    const traces = await this.repos.routeTraces.findAll({ route_id: id });
    
    const visible = (traceParts) => 
      RouteTrace.neighbours(traceParts, stops.map((s) => s.id));

    return { 
      ...route, 
      stops, 
      traces: Object.fromEntries(traces.map((t) => [t.mode, visible(t.trace_parts)])), 
      can_edit: !!editable 
    };
  }

  async findEditable(id, user) {
    const route = await this.repos.routes.findById(id);

    if (!route) 
      throw notFound(NOT_FOUND);

    if (!canEdit(user, route)) 
      throw forbidden();

    return route;
  }

  /** Een route bevat meestal gepubliceerde pins. 
   * In het geval van een mapper worden ook de ongepubliceerde pins van de mapper getoond.
   * Je moet wel je drafts kunnen zien natuurlijk!
   */
  async assertUsablePins(pinIds, user) {
    if (!pinIds.length) 
      return;

    const pins = await this.repos.pins.findAll({ id: pinIds });
    const usable = pins.filter((p) => p.published || canEdit(user, p));

    if (usable.length !== pinIds.length) 
      throw badRequest('Route bevat onbekende of niet-gepubliceerde verhalen');
  }

  async create(body, user) {
    const { route, pinIds, traces } = RouteService.parseInput(body);

    await this.assertUsablePins(pinIds, user);

    return this.repos.transaction(async (r) => {
      const created = await r.routes.insert({ 
        ...route, 
        owner_id: user.id 
      });

      await RouteService.saveStops(r, created.id, pinIds);
      await RouteService.saveTraces(r, created.id, traces);

      return created;
    });
  }

  async update(id, body, user) {
    await this.findEditable(id, user);

    const { route, pinIds, traces } = RouteService.parseInput(body);

    await this.assertUsablePins(pinIds, user);

    return this.repos.transaction(async (r) => {
      const updated = await r.routes.updateById(id, { 
        ...route, 
        updated_at: new Date() 
      });

      await RouteService.saveStops(r, id, pinIds);
      await RouteService.saveTraces(r, id, traces);

      return updated;
    });
  }

  async remove(id, user) {
    await this.findEditable(id, user);
    await this.repos.routes.deleteById(id);
  }

  async gpx(id, user, baseUrl) {
    const route = await this.get(id, user);
    return { route, gpx: this.exporter.gpx(route, route.stops, baseUrl) };
  }

  async links(id, user, mode = 'walking') {
    RouteService.parseTravelMode(mode);
    const { stops } = await this.get(id, user);
    return {
      google: this.exporter.googleMapsUrls(stops, mode),
      apple: this.exporter.appleMapsUrls(stops, mode),
    };
  }

  static async saveStops(r, routeId, pinIds) {
    await r.routePins.delete({ route_id: routeId });

    await r.routePins.insertMany(pinIds.map((pin_id, position) => ({ 
      route_id: routeId, 
      pin_id, position 
    })));
  }

  /** Replaces all traces of a route; undefined leaves them as they are. */
  static async saveTraces(r, routeId, traces) {
    if (!traces) 
      return;
    await r.routeTraces.delete({ route_id: routeId });

    await r.routeTraces.insertMany(traces
      .filter(({ traceParts }) => traceParts.length)
      .map(({ mode, traceParts }) => ({ 
        route_id: routeId, 
        mode, 
        trace_parts: JSON.stringify(traceParts) 
      })));
  }
}
