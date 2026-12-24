'use strict';
// Snapshot of a CC0 list; see docs/REGISTRATION-SECURITY.md for provenance and update procedure.
const { domainToASCII } = require('node:url');
const blocked = new Set(require('./disposable-email-domains.json'));
const TEMPORARY_EMAIL_MESSAGE = 'Temporary email addresses are not accepted. Please use an email address you can access long term.';

function registrationEmail(value) {
  if (typeof value !== 'string') return { error: 'invalid_email' };
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email))
    return { error: 'invalid_email' };
  const at = email.lastIndexOf('@');
  const local = email.slice(0, at);
  const domain = domainToASCII(email.slice(at + 1));
  if (!domain || domain.length > 253 || local.length > 64 ||
      !domain.includes('.') || !domain.split('.').every(label =>
        /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)) ||
      local.length + 1 + domain.length > 254)
    return { error: 'invalid_email' };
  // Match exact domains and their subdomains, not arbitrary name substrings.
  let suffix = domain;
  while (suffix.includes('.')) {
    if (blocked.has(suffix)) return { error: 'temporary_email' };
    suffix = suffix.slice(suffix.indexOf('.') + 1);
  }
  return { email: local + '@' + domain };
}

module.exports = { registrationEmail, TEMPORARY_EMAIL_MESSAGE };
