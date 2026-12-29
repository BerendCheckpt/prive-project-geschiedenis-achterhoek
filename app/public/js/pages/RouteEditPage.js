/* global w3 */
import { api } from '../core/ApiClient.js';
import { Layout } from '../core/Layout.js';
import { $, $$, Notifier, esc, formValues, formatDistance, queryParam, years } from '../core/dom.js';
import { Geo } from '../core/Geo.js';
import { RouteTrace, TraceRecorder } from '../core/RouteTrace.js';
import { TraceDrawing } from '../components/TraceDrawing.js';
import { MapView } from '../components/MapView.js';

const LINE_LABELS = { auto: 'Auto', snap: 'Snap', free: 'Vrij' };

class RouteEditPage {
  async init() {
    await Layout.init({ requireRole: 'mapper' });
    await Geo.load();
    this.id = queryParam('id');
    this.form = $('#form');
    this.mode = this.form.elements.travel_mode;
    this.mode.innerHTML = Geo.travelModeOptions();
    this.mode.value = 'bicycling';
    this.traceMode = $('#trace-mode');
    this.traceMode.innerHTML = `<option value="${RouteTrace.ALL}">Alle vervoerswijzen</option>${Geo.travelModeOptions()}`;
    this.trace = new RouteTrace();
    try {
      // published pins plus the mapper's own (possibly unpublished) ones
      const [published, own, route] = await Promise.all([
        api.get('/pins'),
        api.get('/pins', new URLSearchParams({ mine: '1' })),
        this.id ? api.get(`/routes/${encodeURIComponent(this.id)}`).then((r) => r.route) : null,
      ]);
      this.pins = new Map([...published.pins, ...own.pins].map((p) => [p.id, p]));
      this.stops = route ? route.stops.map((s) => s.id).filter((id) => this.pins.has(id)) : [];
      if (route) this.fill(route);
    } catch (err) {
      return Notifier.error(err);
    }
    this.map = new MapView('map', { cluster: false, popups: false });
    this.bind();
    this.render();
    this.showPath();
  }

  fill(route) {
    $('#heading').textContent = 'Route bewerken';
    this.form.elements.title.value = route.title;
    this.form.elements.description.value = route.description || '';
    this.form.elements.published.checked = route.published;
    this.mode.value = route.travel_mode;
    this.trace = new RouteTrace(route.traces);
  }

  bind() {
    $('#search').addEventListener('input', (e) => w3.filterHTML('#available', 'li', e.target.value));
    $('#new-story').addEventListener('submit', (e) => this.placeStory(e));
    $('#record').addEventListener('click', () => this.toggleRecording());
    this.form.addEventListener('submit', (e) => this.save(e));
    for (const select of [this.mode, this.traceMode]) {
      select.addEventListener('change', () => {
        this.stopDrawing();
        this.render();
        this.showPath({ fit: false });
      });
    }
    window.addEventListener('beforeunload', (e) => { if (this.recorder) e.preventDefault(); });
  }

  // --- the side panel ---

  render() {
    const stops = this.stopPins();
    const traceParts = this.trace.traceParts(this.traceMode.value, stops);
    const available = [...this.pins.values()].filter((p) => !this.stops.includes(p.id));

    $('#available').innerHTML = available.map((p) => `<li class="app-row">
        <div class="app-grow">${RouteEditPage.label(p)}</div>
        <button type="button" class="w3-button w3-theme-l3 w3-round w3-small" data-add="${p.id}" aria-label="Toevoegen">+</button>
      </li>`).join('') || '<li class="w3-text-grey">Geen verhalen meer</li>';

    $('#stops').innerHTML = stops.map((pin, i) => `${i ? this.tracePartItem(i - 1, traceParts[i - 1]) : ''}${this.stopItem(pin, i)}`).join('')
      || '<li class="w3-text-grey">Voeg verhalen toe uit de lijst, of plaats een nieuw verhaal.</li>';

    const on = (name, type, handler) => $$(`[data-${name}]`).forEach((el) => el.addEventListener(type, () => handler(el.dataset[name], el)));
    on('add', 'click', (id) => this.addStop(Number(id)));
    on('here', 'click', (i) => this.arriveAt(stops[i]));
    on('remove', 'click', (i) => { this.stops.splice(Number(i), 1); this.stopsChanged(); });
    on('up', 'click', (i) => this.swap(Number(i) - 1));
    on('down', 'click', (i) => this.swap(Number(i)));
    on('line', 'change', (i, select) => this.changeLine(stops[i], stops[Number(i) + 1], select.value));
    on('draw', 'click', (action) => (action === 'finish' ? this.finishDrawing() : this.drawing.undo()));
    w3.filterHTML('#available', 'li', $('#search').value);
  }

  static label(pin) {
    const details = [years(pin), pin.place_name, pin.published === false ? 'concept' : ''].filter(Boolean).join(' · ');
    return `<b>${esc(pin.title)}</b><br><span class="w3-small w3-text-grey">${esc(details)}</span>`;
  }

  stopItem(pin, i) {
    const last = this.recorder?.lastPin;
    const canArrive = this.recorder && (!last || this.stops[i - 1] === last.id);
    return `<li class="app-row">
        <span class="w3-tag w3-theme w3-round">${i + 1}</span>
        <div class="app-grow">${RouteEditPage.label(pin)}</div>
        ${canArrive ? `<button type="button" class="w3-button w3-small w3-theme w3-round" data-here="${i}">Ik ben hier</button>` : ''}
        <div>
          <button type="button" class="w3-button w3-small" data-up="${i}" ${i === 0 ? 'disabled' : ''} aria-label="Omhoog">▲</button>
          <button type="button" class="w3-button w3-small" data-down="${i}" ${i === this.stops.length - 1 ? 'disabled' : ''} aria-label="Omlaag">▼</button>
          <button type="button" class="w3-button w3-small w3-text-red" data-remove="${i}" ${last?.id === pin.id ? 'disabled' : ''} aria-label="Verwijderen">✕</button>
        </div>
      </li>`;
  }

  /** Between two stops: how the line from stop i to the next one is drawn. */
  tracePartItem(i, tracePart) {
    const drawing = this.drawing?.from.id === this.stops[i] ? this.drawing : null;
    const line = drawing?.line ?? tracePart?.line ?? 'auto';
    const options = Object.entries(LINE_LABELS).map(([value, label]) => `<option value="${value}" ${value === line ? 'selected' : ''}>${label}</option>`).join('');
    return `<li class="w3-theme-l5">
        <label class="app-row w3-small"><span class="app-grow">Lijn van stop ${i + 1} naar ${i + 2}</span>
          <select class="w3-border" data-line="${i}" ${this.recorder ? 'disabled' : ''}>${options}</select></label>
        ${drawing ? `<p class="w3-small">Klik op de kaart om punten toe te voegen.</p>
          <button type="button" class="w3-button w3-small w3-theme w3-round" data-draw="finish">Klaar</button>
          <button type="button" class="w3-button w3-small w3-theme-l3 w3-round" data-draw="undo">Punt terug</button>` : ''}
      </li>`;
  }

  // --- stops ---

  stopPins() {
    return this.stops.map((id) => this.pins.get(id));
  }

  /** While recording a pin belongs right after the previous one, otherwise at the end. */
  addStop(id) {
    const last = this.recorder?.lastPin;
    this.stops.splice(last ? this.stops.indexOf(last.id) + 1 : this.stops.length, 0, id);
    if (this.recorder) this.arriveAt(this.pins.get(id));
    else this.stopsChanged();
  }

  swap(i) {
    [this.stops[i], this.stops[i + 1]] = [this.stops[i + 1], this.stops[i]];
    this.stopsChanged();
  }

  stopsChanged() {
    this.stopDrawing();
    this.render();
    this.showPath({ fit: !this.recorder });
  }

  showPath({ fit = true } = {}) {
    const stops = this.stopPins();
    this.map.showRoute(stops, { mode: this.travelMode, traceParts: this.trace.traceParts(this.traceMode.value, stops), fit });
  }

  /** The travel mode whose paths the lines follow; a trace for all modes uses the mode of the route. */
  get travelMode() {
    return this.traceMode.value === RouteTrace.ALL ? this.mode.value : this.traceMode.value;
  }

  // --- a new story on the map ---

  /** While recording the story is placed where the mapper is, otherwise with a click on the map. */
  placeStory(event) {
    event.preventDefault();
    if (this.recorder) {
      if (this.recorder.position) return this.createStory(this.recorder.position);
      return Notifier.show('Je locatie is nog niet nauwkeurig genoeg. Probeer het zo opnieuw.');
    }
    this.stopDrawing();
    this.render();
    Notifier.show('Klik op de kaart om het verhaal te plaatsen.', 'info');
    this.map.enablePicking((position) => {
      this.map.disablePicking();
      this.createStory(position);
    }, { marker: false });
  }

  async createStory({ lat, lon }) {
    try {
      const { pin } = await api.post('/pins', { ...formValues($('#new-story')), lat, lon, published: false });
      this.pins.set(pin.id, pin);
      $('#new-story').reset();
      this.addStop(pin.id);
      Notifier.success('Verhaal geplaatst als concept. Bezoekers zien het pas als je het publiceert.');
    } catch (err) {
      Notifier.error(err);
    }
  }

  // --- drawing a line ---

  changeLine(from, to, line) {
    this.stopDrawing();
    if (line === 'auto') this.trace.removeTracePart(this.traceMode.value, { from: from.id, to: to.id });
    else this.drawing = new TraceDrawing(this.map, { from, to, line, mode: this.travelMode });
    this.render();
    if (!this.drawing) this.showPath({ fit: false });
  }

  async finishDrawing() {
    const { drawing } = this;
    const tracePart = await drawing?.finish();
    if (!drawing || this.drawing !== drawing) return; // stopped in the meantime
    this.drawing = null;
    if (tracePart) this.trace.setTracePart(this.traceMode.value, tracePart);
    this.render();
    this.showPath({ fit: false });
  }

  stopDrawing() {
    this.drawing?.cancel();
    this.drawing = null;
    this.map.disablePicking();
  }

  // --- recording while travelling the route ---

  toggleRecording() {
    this.stopDrawing();
    if (this.recorder) {
      this.recorder = null;
      this.map.stopTracking();
      this.map.showDraft([]);
    } else {
      this.recorder = new TraceRecorder();
      this.map.startTracking({
        onPosition: (position) => {
          this.recorder.addPosition(position);
          this.showRecording();
        },
        onError: () => Notifier.error('Je locatie is niet beschikbaar. Sta locatietoegang toe (werkt alleen via https).'),
      });
    }
    this.traceMode.disabled = !!this.recorder;
    $('#record').textContent = this.recorder ? '■ Opname stoppen' : '● Opname starten';
    this.showRecording();
    this.render();
  }

  showRecording() {
    const { lastPin, path = [] } = this.recorder ?? {};
    this.map.showDraft(path.length > 1 ? path : []);
    const status = lastPin
      ? `Opname loopt vanaf “${lastPin.title}”: ${formatDistance(Geo.routeLength(path))}.`
      : 'Opname loopt. De lijn begint bij het eerste verhaal dat je plaatst.';
    $('#record-status').textContent = this.recorder ? status : '';
  }

  /** The mapper is at this pin: the line recorded since the previous pin is done. */
  arriveAt(pin) {
    const tracePart = this.recorder.placePin(pin);
    if (tracePart) this.trace.setTracePart(this.traceMode.value, tracePart);
    this.showRecording();
    this.stopsChanged();
  }

  // --- saving ---

  async save(event) {
    event.preventDefault();
    await this.finishDrawing();
    try {
      const body = { ...formValues(this.form), pinIds: this.stops, traces: this.trace.traces };
      const { route } = await (this.id ? api.put(`/routes/${this.id}`, body) : api.post('/routes', body));
      if (!this.id) { // stay on this page: a reload would end a recording
        this.id = route.id;
        history.replaceState(null, '', `?id=${route.id}`);
        $('#heading').textContent = 'Route bewerken';
      }
      Notifier.success('Route opgeslagen');
    } catch (err) {
      Notifier.error(err);
    }
  }
}

new RouteEditPage().init().catch(Notifier.error);
