import { clearSession } from './auth.js';

const NAV = [
  ['dashboard.html', 'Dashboard'], ['accounts.html', 'Accounts'], ['transactions.html', 'Transactions'],
  ['transfer.html', 'Transfer'], ['payees.html', 'Payees'], ['rates.html', 'Rates'], ['profile.html', 'Profile'],
];
export const TYPES = { card_payment: 'Card payment', direct_debit: 'Direct debit', deposit: 'Deposit', transfer: 'Transfer' };

const euro = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' });
const signedEuro = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR', signDisplay: 'exceptZero' });
// UTC keeps the date the same in every time zone.
const dateFormat = new Intl.DateTimeFormat('en-IE', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });

export const formatMoney = cents => euro.format(cents / 100);
export const formatSigned = cents => signedEuro.format(cents / 100);
export const formatDate = isoDate => dateFormat.format(new Date(isoDate));
export const newestFirst = (a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id);

export function el(tag, attributes = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}

export function renderLayout() {
  const current = location.pathname.split('/').pop();
  const links = NAV.map(([href, label]) =>
    el('a', current === href ? { href, 'aria-current': 'page' } : { href }, label));
  const nav = el('nav', { id: 'main-nav', 'aria-label': 'Main' }, ...links);

  // The menu button is only visible on narrow screens.
  const menu = el('button', { type: 'button', class: 'secondary menu-toggle',
    'aria-expanded': 'false', 'aria-controls': 'main-nav' }, 'Menu');
  menu.addEventListener('click', () => {
    menu.setAttribute('aria-expanded', String(nav.classList.toggle('open')));
  });

  const logout = el('button', { type: 'button', class: 'secondary logout' }, 'Log out');
  logout.addEventListener('click', () => {
    clearSession();
    location.assign('index.html');
  });

  document.querySelector('header').append(
    el('span', { class: 'brand' },
      el('img', { src: 'logo.svg', alt: '', width: '40', height: '40' }), 'Harbourfield Bank'), menu, nav, logout);
  document.body.append(el('footer', {},
    'Harbourfield Bank is a fictional bank built for software testing. Do not enter real details.'));
}

// Resolves to true if confirmed. The dialog is removed once it has been answered.
export function confirmDialog({ title, content, confirmLabel }) {
  return new Promise(resolve => {
    const confirm = el('button', { type: 'button' }, confirmLabel);
    const cancel = el('button', { type: 'button', class: 'secondary', autofocus: '' }, 'Cancel');
    const dialog = el('dialog', { 'aria-labelledby': 'dialog-title' },
      el('h2', { id: 'dialog-title' }, title), content, el('div', { class: 'actions' }, confirm, cancel));
    let answered = false;
    const answer = value => {
      if (answered) return;
      answered = true;
      dialog.close();
      dialog.remove();
      resolve(value);
    };
    confirm.addEventListener('click', () => answer(true));
    cancel.addEventListener('click', () => answer(false));
    dialog.addEventListener('close', () => answer(false)); // The Escape key.
    document.body.append(dialog);
    dialog.showModal();
  });
}

// Rows are [label, content, data-field name].
export const detailRows = rows => rows.flatMap(([label, value, field]) =>
  [el('dt', {}, label), el('dd', { 'data-field': field }, value)]);

export function accountCard(account, heading) {
  return el('article', { class: `card account-card ${account.type.toLowerCase()}`, 'aria-labelledby': account.id, 'data-account-id': account.id },
    el(heading, { id: account.id }, el('a', { href: `account.html?id=${account.id}` }, account.name)),
    el('p', {}, `${account.type} account`),
    el('p', { class: 'iban' }, account.iban),
    ...(account.card?.frozen ? [el('p', { class: 'badge' }, 'Card frozen')] : []),
    el('p', { class: 'balance', 'data-field': 'balance' }, formatMoney(account.balanceCents)));
}

// Pass accounts to show which account each transaction belongs to.
export function transactionTable(transactions, caption, accounts) {
  if (!transactions.length) return el('p', {}, 'No transactions yet.');
  const headings = ['Date', 'Description', ...(accounts ? ['Account'] : []), 'Type', 'Amount'];
  const rows = transactions.map(t => el('tr', { 'data-transaction-id': t.id },
    el('td', { class: 'date' }, formatDate(t.date)),
    el('td', { class: 'description' }, el('a', { href: `transaction.html?id=${t.id}` }, t.description)),
    ...(accounts ? [el('td', { class: 'account' }, accounts.find(a => a.id === t.accountId).name)] : []),
    el('td', { class: 'type' }, TYPES[t.type]),
    el('td', { class: 'amount' }, formatSigned(t.amountCents))));
  return el('div', { class: 'table-wrap' },
    el('table', { class: 'transactions' },
      el('caption', { class: 'visually-hidden' }, caption),
      el('thead', {}, el('tr', {}, ...headings.map(h =>
        el('th', h === 'Amount' ? { scope: 'col', class: 'amount' } : { scope: 'col' }, h)))),
      el('tbody', {}, ...rows)));
}
