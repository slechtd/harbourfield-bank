// Checks shared by the transfer and payee forms.
const normaliseName = text => text.replace(/\s+/g, ' ').trim().toLowerCase();
export const normaliseIban = text => text.replace(/\s/g, '').toUpperCase();

export function checkRecipient(data, userId, nameText, ibanText) {
  const errors = {};
  const name = normaliseName(nameText);
  const iban = normaliseIban(ibanText);
  const account = data.accounts.find(a => normaliseIban(a.iban) === iban);
  const holder = account && data.users.find(u => u.id === account.userId);

  if (!name) errors.name = 'Enter the recipient name.';
  if (!iban) errors.iban = 'Enter the recipient IBAN.';
  else if (!account) errors.iban = 'No Harbourfield account has this IBAN.';
  else if (account.userId === userId) errors.iban = 'This is your own account. Choose Between my accounts.';
  else if (account.closed) errors.iban = 'This account is closed.';
  else if (name && name !== normaliseName(holder.fullName)) {
    errors.name = 'The name does not match the holder of this account.';
  }
  return { errors, account, holder };
}

export const cleanName = text => text.replace(/\s+/g, ' ').trim();

// Returns an error message, or an empty string. accountId is the account being renamed.
export function checkAccountName(data, userId, name, accountId) {
  if (!name) return 'Enter an account name.';
  if (name.length > 30) return 'Use 30 characters or fewer.';
  const taken = data.accounts.some(a => a.userId === userId && a.id !== accountId && !a.closed &&
    a.name.toLowerCase() === name.toLowerCase());
  return taken ? 'You already have an account with this name.' : '';
}

export function setError(id, message = '') {
  document.getElementById(id).setAttribute('aria-invalid', String(Boolean(message)));
  document.getElementById(`${id}-error`).textContent = message;
}
