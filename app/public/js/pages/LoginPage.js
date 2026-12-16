import { Layout } from '../core/Layout.js';
import { session } from '../core/Session.js';
import { $, $$, Notifier, formValues, queryParam } from '../core/dom.js';

/** Pages a login may return to; the target always comes from this list, never from the URL. */
const RETURN_PAGES = {
  '/': '/', '/index': '/', '/account': '/account.html', '/pin': '/pin.html', '/pins': '/pins.html',
  '/route': '/route.html', '/routes': '/routes.html',
};

class LoginPage {
  /** Maps ?next= to a known page of this site (keeping only its ?id=), or the home page. */
  static nextPage(next) {
    if (!next) return '/';
    const url = new URL(next, location.origin);
    const page = url.origin === location.origin ? RETURN_PAGES[url.pathname.replace(/\.html$/, '')] : undefined;
    if (!page) return '/';
    const id = url.searchParams.get('id');
    return id ? `${page}?id=${encodeURIComponent(id)}` : page;
  }

  async init() {
    await Layout.init();
    $$('[data-tab]').forEach((tab) => tab.addEventListener('click', () => this.showTab(tab.dataset.tab)));
    $('#login').addEventListener('submit', (e) => this.submit(e, (v) => session.login(v.username, v.password)));
    $('#register').addEventListener('submit', (e) => this.submit(e, (v) => session.register(v)));
  }

  showTab(name) {
    for (const tab of $$('[data-tab]')) tab.classList.toggle('w3-theme', tab.dataset.tab === name);
    $('#login').classList.toggle('w3-hide', name !== 'login');
    $('#register').classList.toggle('w3-hide', name !== 'register');
  }

  async submit(event, action) {
    event.preventDefault();
    try {
      await action(formValues(event.target));
      location.href = LoginPage.nextPage(queryParam('next'));
    } catch (err) {
      Notifier.error(err);
    }
  }
}

new LoginPage().init().catch(Notifier.error);
