import { api } from '../core/ApiClient.js';
import { Layout } from '../core/Layout.js';
import { $, $$, Notifier, esc, formatDistance, queryParam } from '../core/dom.js';
import { Geo } from '../core/Geo.js';
import { RouteTrace } from '../core/RouteTrace.js';
import { MapView } from '../components/MapView.js';
import { PinCard } from '../components/PinCard.js';

const ARRIVED_METERS = 40.0;

class RoutePage {
  async init() {
    await Layout.init();
    await Geo.load();
    try {
      this.route = (await api.get(`/routes/${encodeURIComponent(queryParam('id'))}`)).route;
    } catch (err) {
      return Notifier.error(err);
    }
    this.nextIndex = 0;
    this.render();
  }

  render() {
    const { route } = this;
    document.title = `${route.title} – Geschiedenis Achterhoek`;
    $('#title').textContent = route.title;
    $('#description').textContent = route.description || '';
    $('#gpx').href = `/api/routes/${route.id}/export.gpx`;
    if (route.can_edit) {
      $('#edit').href = `/manage/route-edit.html?id=${route.id}`;
      $('#edit').classList.remove('w3-hide');
    }
    $('#route').classList.remove('w3-hide');
    $('#mode').innerHTML = Geo.travelModeOptions();
    $('#mode').value = route.travel_mode;
    $('#mode').addEventListener('change', () => this.showPath());
    this.map = new MapView('map', { cluster: false });
    this.showPath();
    this.renderStops();
    $('#follow').disabled = !route.stops.length;
    $('#follow').addEventListener('click', () => this.toggleFollow());
    $$('[data-app]').forEach((b) => b.addEventListener('click', () => this.openInApp(b.dataset.app)));
  }

  get mode() {
    return $('#mode').value;
  }

  /** Shows the path for the chosen travel mode, and its length. */
  async showPath() {
    const { stops } = this.route;
    this.paths = [];
    $('#summary').textContent = `${stops.length} stops`;
    const traceParts = new RouteTrace(this.route.traces).tracePartsFor(this.mode, stops);
    const route = await this.map.showRoute(stops, { mode: this.mode, traceParts });
    if (!route) return; // another travel mode was chosen in the meantime
    this.paths = route.paths;
    this.passPaths();
    $('#summary').textContent = `${stops.length} stops · ${formatDistance(Geo.routeLength(route.paths.flat()))}${route.straight ? ' hemelsbreed' : ''}`;
  }

  /** Gives the follower the path to each stop after the first one. */
  passPaths() {
    if (!this.routeFollower) return;
    this.paths.forEach((path, i) => Geo.setPathToNextStop(this.routeFollower, i + 1, path));
    if (this.position) this.updatePosition(this.position); // the distances have changed
  }

  renderStops(position) {
    $('#stops').innerHTML = this.route.stops.map((stop, i) => {
      const distance = position && this.routeFollower.distanceTo(i, position.lat, position.lon); // undefined once passed
      const extra = distance === undefined ? '' : `<span class="w3-tag w3-small w3-round ${i === this.nextIndex ? 'w3-theme' : 'w3-light-grey'}">${formatDistance(distance)}</span>`;
      return PinCard.stop(stop, i + 1, extra);
    }).join('');
  }

  toggleFollow() {
    const button = $('#follow');
    if (this.following) {
      this.following = false;
      this.routeFollower.free();
      this.routeFollower = null;
      this.position = null;
      this.nextIndex = 0;
      this.map.stopTracking();
      if (this.approach) this.map.removePath(this.approach);
      this.approach = null;
      $('#mode').disabled = false;
      button.textContent = '▶ Route volgen';
      $('#next-stop').classList.add('w3-hide');
      this.renderStops();
      return;
    }
    this.following = true;
    $('#mode').disabled = true; // the travel mode is fixed while following
    this.routeFollower = Geo.follow(this.route.stops, this.mode, ARRIVED_METERS);
    this.passPaths();
    button.textContent = '■ Stoppen met volgen';
    this.map.startTracking({
      follow: true,
      onPosition: (position) => this.updatePosition(position),
      onError: () => {
        Notifier.error('Je locatie is niet beschikbaar. Sta locatietoegang toe (werkt alleen via https).');
        if (this.following) this.toggleFollow();
      },
    });
  }

  /** Away from the first stop the route starts at the user: adds the path from there to the first stop. */
  async startRoute(position) {
    const follower = this.routeFollower;
    if (!follower.start(position.lat, position.lon)) return;
    const { paths: [approach] } = await MapView.roadPath([position, this.route.stops[0]], this.mode);
    if (this.routeFollower !== follower) return; // stopped following in the meantime
    Geo.setPathToNextStop(follower, 0, approach);
    this.approach = this.map.drawPath(approach);
    this.updatePosition(this.position); // the distances have changed
  }

  /** The follower advances to the next stop once the user is within ARRIVED_METERS of the current one. */
  updatePosition(position) {
    const first = !this.position;
    this.position = position;
    if (first) this.startRoute(position);
    this.nextIndex = this.routeFollower.update(position.lat, position.lon);

    const panel = $('#next-stop');
    const next = this.route.stops[this.nextIndex];
    const distance = this.routeFollower.distanceTo(this.nextIndex, position.lat, position.lon);
    panel.innerHTML = MapView.distance(position, next) < ARRIVED_METERS
      ? `<b>Je bent bij stop ${this.nextIndex + 1}:</b> <a href="/pin.html?id=${next.id}">${esc(next.title)}</a>`
      : `<b>Volgende stop ${this.nextIndex + 1}:</b> ${esc(next.title)} – nog ${formatDistance(distance)}`;
    panel.classList.remove('w3-hide');
    this.renderStops(position);
  }

  async openInApp(app) {
    try {
      const links = await api.get(`/routes/${this.route.id}/links`, new URLSearchParams({ mode: this.mode }));
      const urls = links[app];
      if (urls.length === 1) {
        window.open(urls[0], '_blank', 'noopener');
        $('#route-parts').innerHTML = '';
        return;
      }
      $('#route-parts').innerHTML = `<p>Deze route is te lang voor één link en is opgedeeld in delen:</p>
        ${urls.map((u, i) => `<a class="w3-button w3-border w3-round w3-small w3-margin-right w3-margin-bottom" target="_blank" rel="noopener" href="${esc(u)}">Deel ${i + 1}</a>`).join('')}`;
    } catch (err) {
      Notifier.error(err);
    }
  }
}

new RoutePage().init().catch(Notifier.error);
