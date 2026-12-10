'use strict';

const project = 'https://smvxnidkbspdvrqbsnid.supabase.co';
const key = document.querySelector('main').dataset.publishableKey;
const form = document.querySelector('form');
const status = document.querySelector('#status');
const button = form.querySelector('button');

async function send(path, body, headers = {}) {
  return fetch(project + path, {
    method: 'POST',
    cache: 'no-store',
    credentials: 'omit',
    redirect: 'error',
    headers: { 'Content-Type': 'application/json', apikey: key, ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(12000),
  });
}

if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) button.disabled = false;

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (button.disabled || !form.reportValidity()) return;
  button.disabled = true;
  status.textContent = '';
  let accessToken;
  try {
    const auth = await send('/auth/v1/token?grant_type=password', {
      email: form.elements.email.value.trim(),
      password: form.elements.password.value,
    });
    if (!auth.ok) {
      status.textContent = 'Oturum açılamadı. Bilgilerinizi kontrol edin veya gizlilik iletişimine yazın.';
      return;
    }
    const session = await auth.json();
    accessToken = session.access_token;
    if (typeof accessToken !== 'string' || typeof session.user?.id !== 'string') {
      throw new Error('Invalid session');
    }
    const request = await send('/rest/v1/account_deletion_requests?on_conflict=user_id',
      { user_id: session.user.id },
      { Authorization: 'Bearer ' + accessToken, Prefer: 'resolution=ignore-duplicates,return=minimal' });
    if (!request.ok) throw new Error('Request failed');
    form.reset();
    status.textContent = 'Hesap silme talebiniz alındı.';
  } catch {
    status.textContent = 'Talep gönderilemedi. Tekrar deneyin veya gizlilik iletişimine yazın.';
  } finally {
    form.elements.password.value = '';
    if (accessToken) {
      try {
        await send('/auth/v1/logout?scope=local', {}, { Authorization: 'Bearer ' + accessToken });
      } catch {
        // The in-memory token is discarded when the request finishes.
      }
    }
    button.disabled = false;
  }
});
