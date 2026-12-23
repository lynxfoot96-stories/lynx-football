(function () {
  'use strict';
  const social = document.getElementById('social-auth');
  const notice = document.getElementById('social-note');
  const submit = document.getElementById('go');
  if (!social || !notice || !submit) return;
  const buttons = Array.from(social.querySelectorAll('[data-provider]'));
  const params = new URLSearchParams(location.search);
  const errors = {
    cancelled: 'Sign-in was cancelled. You can try again or use your email.',
    restart: 'We could not finish sign-in. Please try again.',
    unavailable: 'Sign-in is temporarily unavailable. Please try again later.'
  };
  function show(message) {
    notice.hidden = false;
    notice.className = 'notice err';
    notice.textContent = message;
  }
  if (errors[params.get('oauth_error')]) {
    show(errors[params.get('oauth_error')]);
    params.delete('oauth_error');
    history.replaceState(null, '', location.pathname + (params.size ? '?' + params : '') + location.hash);
  }

  // The server exposes only configured, explicitly enabled providers; email login always works.
  fetch('/api/scores?action=oauth-providers', { credentials: 'same-origin', cache: 'no-store' })
    .then(r => r.ok ? r.json() : null)
    .then(data => {
      if (!data || !Array.isArray(data.providers)) return;
      buttons.forEach(b => { b.hidden = !data.providers.includes(b.dataset.provider); });
      social.hidden = buttons.every(b => b.hidden);
    }).catch(() => {});

  let pending = false;
  function reset() {
    pending = false;
    buttons.forEach(b => { b.disabled = false; });
    submit.disabled = false;
    social.removeAttribute('aria-busy');
  }
  buttons.forEach(button => button.addEventListener('click', async () => {
    if (pending || submit.disabled) return;
    pending = true;
    buttons.forEach(b => { b.disabled = true; });
    submit.disabled = true;
    notice.hidden = true;
    social.setAttribute('aria-busy', 'true');
    try {
      const result = await fetch('/api/scores?action=oauth-start', {
        method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: button.dataset.provider, page: social.dataset.page, next: params.get('next') })
      });
      const data = await result.json();
      if (!result.ok || typeof data.url !== 'string' || !data.url.startsWith('https://')) throw Error('oauth_start');
      location.assign(data.url);
    } catch (_) {
      reset();
      show('We could not connect to that sign-in provider. Try again or use your email.');
    }
  }));
  // Restore controls when returning from a provider with the browser Back button.
  window.addEventListener('pageshow', event => { if (event.persisted && pending) reset(); });
}());
