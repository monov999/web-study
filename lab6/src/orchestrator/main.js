import {
  LOAD_ERROR,
  MOUNTED,
  SKIP_BECAUSE_BROKEN,
  addErrorHandler,
  getAppStatus,
  navigateToUrl,
  registerApplication,
  start,
  triggerAppChange,
} from 'single-spa';
import './style.css';

const apps = [
  {
    name: 'lab3-react',
    label: 'React',
    path: '/react',
    container: document.getElementById('react-app'),
    load: () => import('../microfrontends/react/entry.jsx'),
  },
  {
    name: 'lab4-vue',
    label: 'Vue',
    path: '/vue',
    container: document.getElementById('vue-app'),
    load: () => import('../microfrontends/vue/entry.js'),
  },
];

const home = document.getElementById('home');
const routePanel = document.getElementById('route-panel');
const routeHeading = document.getElementById('route-heading');
const routeDescription = document.getElementById('route-description');
const routeHome = document.getElementById('route-home');
const routeRetry = document.getElementById('route-retry');
const menuLinks = document.querySelectorAll('.shell-header [data-route]');
const appMenu = document.getElementById('app-menu');
const profile = document.getElementById('shell-profile');
const profileName = document.getElementById('profile-name');
const signIn = document.getElementById('sign-in');
const signInSubmit = document.getElementById('sign-in-submit');
const signInStatus = document.getElementById('sign-in-status');
const returnTo = document.getElementById('return-to');
const sessionRetry = document.getElementById('session-retry');
const signInMessages = new Map([
  ['expired', 'Запрос на вход устарел. Попробуйте ещё раз.'],
  ['cancelled', 'Вход отменён.'],
  ['failed', 'Войти через Google не удалось. Попробуйте ещё раз.'],
  ['unavailable', 'Вход через Google временно недоступен. Попробуйте ещё раз.'],
  ['rate-limit', 'Слишком много попыток входа. Попробуйте позже.'],
]);
let session;
let sessionCheckFailed = false;
let expired = false;
let previousPath;

function normalizePath(pathname) {
  return pathname.replace(/\/+$/, '') || '/';
}

function updatePage() {
  const path = normalizePath(window.location.pathname);
  const current = apps.find(app => app.path === path);
  const signedIn = Boolean(session?.user);
  appMenu.hidden = profile.hidden = !signedIn;
  profileName.textContent = session?.user?.name ?? '';
  signIn.hidden = signedIn;

  if (!signedIn) {
    home.hidden = routePanel.hidden = true;
    for (const app of apps) app.container.hidden = true;
    document.title = 'Вход — лабораторная №6';
    returnTo.value = current?.path ?? '/';
    signInSubmit.disabled = !session?.configured;
    sessionRetry.hidden = !sessionCheckFailed;
    const status = new URLSearchParams(window.location.search).get('auth');
    if (sessionCheckFailed) signInStatus.textContent = 'Не удалось проверить сессию.';
    else if (!session) signInStatus.textContent = 'Проверяем сессию…';
    else if (!session.configured) signInStatus.textContent = 'Вход через Google пока не настроен.';
    else if (expired) signInStatus.textContent = 'Сессия завершилась. Войдите снова.';
    else signInStatus.textContent = signInMessages.get(status) ?? '';
    return;
  }

  const status = current && getAppStatus(current.name);
  const isHome = path === '/';
  const isMounted = status === MOUNTED;
  const failed = status === LOAD_ERROR || status === SKIP_BECAUSE_BROKEN;

  for (const link of menuLinks) {
    if (link.pathname === path) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }

  for (const app of apps) app.container.hidden = app !== current || !isMounted;
  home.hidden = !isHome;
  routePanel.hidden = isHome || isMounted;

  if (current) {
    document.title = `${current.label} — лабораторная №6`;
    routeHeading.textContent = failed ? `Не удалось подключить ${current.label}` : `Подключаем ${current.label}…`;
    routeDescription.textContent = failed ? 'Попробуйте загрузить приложение ещё раз.' : 'Загружаем микрофронтенд.';
  } else {
    document.title = 'Микрофронтенды — лабораторная №6';
    routeHeading.textContent = 'Страница не найдена';
    routeDescription.textContent = 'Доступные приложения находятся в меню.';
  }
  routeHome.hidden = Boolean(current);
  routeRetry.hidden = !failed;

  if (previousPath !== undefined && previousPath !== path) window.scrollTo(0, 0);
  previousPath = path;
}

async function checkSession() {
  sessionCheckFailed = false;
  updatePage();
  try {
    const response = await fetch('/auth/session', { cache: 'no-store' });
    if (!response.ok) throw new Error('Session check failed');
    session = await response.json();
  } catch {
    sessionCheckFailed = true;
  }
  updatePage();
  await triggerAppChange();
}

document.addEventListener('click', event => {
  const link = event.target.closest('a[data-route]');
  if (link && !event.defaultPrevented && event.button === 0 &&
      !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
    event.preventDefault();
    if (link.href !== window.location.href) navigateToUrl(link.href);
  }
});

routeRetry.addEventListener('click', () => window.location.reload());
sessionRetry.addEventListener('click', checkSession);
window.addEventListener('lab6:unauthorized', () => {
  if (!session?.user) return;
  session = { ...session, user: null };
  expired = true;
  updatePage();
  void triggerAppChange();
});
window.addEventListener('single-spa:before-routing-event', updatePage);
window.addEventListener('single-spa:routing-event', updatePage);
addErrorHandler(error => {
  console.error(error);
  updatePage();
});

for (const app of apps) {
  registerApplication({
    name: app.name,
    app: app.load,
    activeWhen: location => Boolean(session?.user) && normalizePath(location.pathname) === app.path,
    customProps: { domElement: app.container },
  });
}

updatePage();
start({ urlRerouteOnly: true });
void checkSession();
