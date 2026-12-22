// The only place that reads or writes application data.
const DATA_KEY = 'harbourfield.data';
const DATA_VERSION = 2; // Increase after editing the JSON files.
const TABLES = ['users', 'accounts', 'transactions', 'payees'];

// Returns null if nothing is saved, or if the saved copy is old or damaged.
function readSaved() {
  try {
    const data = JSON.parse(localStorage.getItem(DATA_KEY));
    return data?.version === DATA_VERSION && TABLES.every(t => Array.isArray(data[t])) ? data : null;
  } catch {
    return null;
  }
}

async function fetchSeed(name) {
  const response = await fetch(`data/${name}.json`, { cache: 'no-store' });
  if (!response.ok) throw new Error(`Could not load data/${name}.json`);
  return response.json();
}

export async function getData() {
  const saved = readSaved();
  if (saved) return saved;

  const tables = await Promise.all(TABLES.map(fetchSeed));
  const data = { version: DATA_VERSION };
  TABLES.forEach((name, i) => { data[name] = tables[i]; });
  saveData(data);
  return data;
}

// One write for all data, so both sides of a transfer are saved together.
export function saveData(data) {
  localStorage.setItem(DATA_KEY, JSON.stringify(data));
}

export async function resetData() {
  localStorage.removeItem(DATA_KEY);
  await getData();
}

const pad = (number, length = 2) => String(number).padStart(length, '0');

// The browser's local date, as YYYY-MM-DD.
export function today() {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export const nextNumber = (rows, prefix) =>
  Math.max(0, ...rows.map(row => Number(row.id.slice(prefix.length)))) + 1;

// Closed accounts stay in the data so their history remains readable.
export const openAccountsOf = (data, userId) =>
  data.accounts.filter(a => a.userId === userId && !a.closed);

export function paidToOthersToday(data, userId) {
  const own = data.accounts.filter(a => a.userId === userId).map(a => a.id);
  return data.transactions
    .filter(t => t.toPerson && t.date === today() && own.includes(t.accountId))
    .reduce((sum, t) => sum - t.amountCents, 0);
}

// Updates both balances and adds both history entries. The caller validates first.
export function addTransfer(data, { from, to, cents, description, sender, receiver, toPerson }) {
  const date = today();
  const next = nextNumber(data.transactions, 'txn-');
  const reference = `TRF-${pad(next, 6)}`;
  const entry = (number, account, text, amountCents) => ({
    id: `txn-${pad(number, 4)}`, accountId: account.id, date, description: text,
    type: 'transfer', amountCents, reference });

  const outgoing = entry(next, from, `To ${receiver}: ${description}`, -cents);
  if (toPerson) outgoing.toPerson = true; // Counts towards the daily limit.
  from.balanceCents -= cents;
  to.balanceCents += cents;
  data.transactions.push(outgoing, entry(next + 1, to, `From ${sender}: ${description}`, cents));
  saveData(data);
  return { reference, date, id: outgoing.id };
}

// Adds an empty account for the user. The caller validates the name and type first.
export function openAccount(data, userId, type, name) {
  const next = nextNumber(data.accounts, 'acc-');

  // One higher than the highest account number held by anyone.
  const highest = Math.max(0, ...data.accounts.map(a => Number(a.iban.replace(/\s/g, '').slice(8))));
  const digits = pad(highest + 1, 12).replace(/(\d{4})(?=\d)/g, '$1 ');

  const account = {
    id: `acc-${pad(next, 3)}`, userId, name, type,
    iban: `XX00 HARB ${digits}`, balanceCents: 0 };
  data.accounts.push(account);
  saveData(data);
  return account;
}
