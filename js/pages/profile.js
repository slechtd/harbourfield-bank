import { requireUser, currentSession, redirectToLogin } from '../auth.js';
import { saveData } from '../store.js';
import { renderLayout } from '../ui.js';
import { setError } from '../validate.js';

// Each rule returns an error message, or an empty string if the value is valid.
const RULES = {
  email: value => !value ? 'Enter your email address.'
    : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? 'Enter a valid email address, such as name@example.com.' : '',
  phone: value => {
    const digits = value.replace(/\D/g, '').length;
    if (!value) return 'Enter your phone number.';
    return /^\+?[\d ]+$/.test(value) && digits >= 7 && digits <= 15 ? '' : 'Enter a valid phone number.';
  },
  address: value => !value ? 'Enter your address.'
    : value.length > 100 ? 'Use 100 characters or fewer.' : '',
};

const MAX_BYTES = 2 * 1024 * 1024;

function checkFile(file) {
  if (!file) return 'Choose a file to upload.';
  if (!/\.(pdf|jpe?g|png)$/i.test(file.name)) return 'Upload a PDF, JPG or PNG file.';
  if (file.size === 0) return 'The file is empty.';
  return file.size > MAX_BYTES ? 'The file must be 2 MB or smaller.' : '';
}

// Only the file name is saved. The file itself is never read or stored.
function setUpUpload(user) {
  const form = document.querySelector('#upload-form');
  const input = document.querySelector('#document-file');
  const status = document.querySelector('#upload-status');
  const show = name => {
    document.querySelector('[data-field="document"]').textContent =
      name ? `Current document: ${name}` : 'No document uploaded.';
  };
  show(user.documentName);

  input.addEventListener('change', () => {
    status.textContent = '';
    setError('document-file');
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    status.textContent = '';
    const file = input.files[0];
    const error = checkFile(file);
    setError('document-file', error);
    if (error) return input.focus();
    const current = await currentSession();
    if (!current) return redirectToLogin();
    current.user.documentName = file.name;
    saveData(current.data);
    show(file.name);
    form.reset();
    status.textContent = 'Document uploaded.';
  });
}

const session = await requireUser();
if (session) {
  renderLayout();
  const form = document.querySelector('#profile-form');
  const status = document.querySelector('#status');
  for (const name of ['fullName', 'username']) {
    document.querySelector(`[data-field="${name}"]`).textContent = session.user[name];
  }
  for (const name of Object.keys(RULES)) form.elements[name].value = session.user[name];

  form.addEventListener('input', () => { status.textContent = ''; });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    status.textContent = '';
    const values = {};
    for (const [name, rule] of Object.entries(RULES)) {
      values[name] = form.elements[name].value.trim();
      setError(name, rule(values[name]));
    }
    const invalid = form.querySelector('[aria-invalid="true"]');
    if (invalid) {
      invalid.focus();
      return;
    }
    const current = await currentSession();
    if (!current) return redirectToLogin();
    Object.assign(current.user, values);
    saveData(current.data);
    for (const [name, value] of Object.entries(values)) form.elements[name].value = value;
    status.textContent = 'Your contact details have been updated.';
  });

  setUpUpload(session.user);
  document.body.hidden = false;
}
