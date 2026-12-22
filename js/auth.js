import { getData, saveData } from './store.js';

const SESSION_KEY = 'harbourfield.session';
const TIMEOUT_MS = 10 * 60 * 1000;
export const MAX_ATTEMPTS = 3;

function readSession() {
  try {
    const session = JSON.parse(localStorage.getItem(SESSION_KEY));
    return session?.userId ? session : null;
  } catch {
    return null;
  }
}

const writeSession = userId =>
  localStorage.setItem(SESSION_KEY, JSON.stringify({ userId, lastActive: Date.now() }));
const isExpired = session => Date.now() - session.lastActive >= TIMEOUT_MS;

// Returns 'ok', 'invalid' or 'locked'.
export async function login(username, password) {
  const data = await getData();
  const user = data.users.find(u => u.username === username);
  if (!user) return 'invalid';
  if (user.failedLogins >= MAX_ATTEMPTS) return 'locked';

  const correct = user.password === password;
  user.failedLogins = correct ? 0 : (user.failedLogins ?? 0) + 1;
  saveData(data);
  if (!correct) return user.failedLogins >= MAX_ATTEMPTS ? 'locked' : 'invalid';
  writeSession(user.id);
  return 'ok';
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}

export async function currentSession() {
  const session = readSession();
  if (!session || isExpired(session)) return null;
  const data = await getData();
  const user = data.users.find(u => u.id === session.userId);
  return user ? { user, data } : null;
}

// Only pages of this site, so "next" cannot send the user elsewhere.
export function safeNext(next) {
  const allowed = /^(dashboard|accounts|account|transactions|transaction|transfer|payees|profile|open-account|rates|receipt)\.html(\?[\w=&%+.*-]*)?$/;
  return allowed.test(next ?? '') ? next : 'dashboard.html';
}

let leaving = false;

export function redirectToLogin() {
  if (leaving) return; // The first redirect decides what the login page says.
  leaving = true;
  const stored = readSession();
  const expired = Boolean(stored && isExpired(stored));
  if (expired) clearSession();
  const params = new URLSearchParams();
  if (expired) params.set('expired', '1');
  const page = location.pathname.split('/').pop();
  if (page) params.set('next', page + location.search);
  location.replace(`index.html?${params}`);
}

// Logs out after inactivity, and follows a logout made in another tab.
function watchSession() {
  const expired = () => {
    const session = readSession();
    return Boolean(session && isExpired(session));
  };
  const activity = event => {
    if (leaving || expired()) {
      // Stop the click or key press, so it cannot submit or navigate.
      event.preventDefault();
      event.stopImmediatePropagation();
      redirectToLogin();
      return;
    }
    const session = readSession();
    if (session) writeSession(session.userId);
  };
  for (const type of ['click', 'keydown', 'input']) document.addEventListener(type, activity, true);
  setInterval(() => { if (expired()) redirectToLogin(); }, 1000);
  window.addEventListener('storage', event => {
    if (event.key === SESSION_KEY && !event.newValue) redirectToLogin();
  });
}

// Call at the top of every protected page.
export async function requireUser() {
  // Re-check when the Back button restores a cached page.
  window.addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
  const stored = readSession();
  if (stored && isExpired(stored)) {
    redirectToLogin();
    return null;
  }
  let session;
  try {
    session = await currentSession();
  } catch {
    const message = document.createElement('p');
    message.setAttribute('role', 'alert');
    message.textContent = 'Demo data could not be loaded. Refresh the page and try again.';
    document.querySelector('main').replaceChildren(message);
    document.body.hidden = false;
    return null;
  }
  if (!session) {
    redirectToLogin();
    return null;
  }
  writeSession(session.user.id); // Opening a page counts as activity.
  watchSession();
  return session;
}
