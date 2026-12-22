import { requireUser, currentSession, redirectToLogin } from '../auth.js';
import { openAccount } from '../store.js';
import { el, formatMoney, renderLayout, detailRows, confirmDialog } from '../ui.js';
import { setError, checkAccountName, cleanName } from '../validate.js';

const session = await requireUser();
if (session) {
  renderLayout();
  const field = id => document.getElementById(id);
  const form = field('open-account-form');
  let busy = false; // Blocks a second submission while one is in progress.

  // Checks the form against the latest data. Returns null if anything is wrong.
  async function check() {
    const current = await currentSession();
    if (!current) {
      redirectToLogin();
      return null;
    }
    const type = field('account-type').value;
    const name = cleanName(field('account-name').value);
    setError('account-type', type ? '' : 'Choose an account type.');
    setError('account-name', checkAccountName(current.data, current.user.id, name));
    const invalid = form.querySelector('[aria-invalid="true"]');
    if (invalid) {
      invalid.focus();
      return null;
    }
    return { ...current, type, name };
  }

  async function submit() {
    const entry = await check();
    if (!entry) return;
    const confirmed = await confirmDialog({
      title: 'Open this account?',
      confirmLabel: 'Confirm and open',
      content: el('dl', {}, ...detailRows([
        ['Account name', entry.name, 'name'],
        ['Account type', entry.type, 'type']])),
    });
    if (!confirmed) return;
    const latest = await check(); // Another tab may have taken the name meanwhile.
    if (!latest) return;
    const account = openAccount(latest.data, latest.user.id, latest.type, latest.name);

    field('summary').replaceChildren(...detailRows([
      ['Account name', account.name, 'name'],
      ['Account type', account.type, 'type'],
      ['IBAN', account.iban, 'iban'],
      ['Balance', formatMoney(account.balanceCents), 'balance']]));
    field('view').href = `account.html?id=${account.id}`;
    form.hidden = true;
    field('confirmation').hidden = false;
    field('confirmation-heading').focus();
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy) return;
    busy = true;
    await submit();
    busy = false;
  });

  document.body.hidden = false;
}
