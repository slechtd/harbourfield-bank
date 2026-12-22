import { login, currentSession, clearSession, safeNext, MAX_ATTEMPTS } from '../auth.js';
import { resetData } from '../store.js';
import { setError } from '../validate.js';

const MESSAGES = {
  invalid: 'Username or password is incorrect.',
  locked: `This account is locked after ${MAX_ATTEMPTS} failed login attempts.`,
};
const form = document.querySelector('#login-form');
const formError = document.querySelector('#form-error');
const status = document.querySelector('#status');
const params = new URLSearchParams(location.search);
const destination = safeNext(params.get('next'));

function showError(message) {
  formError.textContent = message;
  formError.hidden = !message;
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  showError('');
  status.textContent = '';
  const { username, password } = form.elements;
  setError('username', username.value.trim() ? '' : 'Enter your username.');
  setError('password', password.value ? '' : 'Enter your password.');
  const invalid = form.querySelector('[aria-invalid="true"]');
  if (invalid) {
    invalid.focus();
    return;
  }
  try {
    const result = await login(username.value.trim(), password.value);
    if (result === 'ok') location.assign(destination);
    else showError(MESSAGES[result]);
  } catch {
    showError('Demo data could not be loaded. Refresh the page and try again.');
  }
});

document.querySelector('#reset').addEventListener('click', async () => {
  status.textContent = '';
  clearSession();
  await resetData();
  form.reset();
  showError('');
  status.textContent = 'Demo data has been reset.';
});

if (params.has('expired')) status.textContent = 'You were logged out after 10 minutes of inactivity.';
if (await currentSession()) location.replace(destination);
