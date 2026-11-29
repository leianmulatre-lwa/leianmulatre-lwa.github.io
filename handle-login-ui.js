/* Unified email or username sign-in. Email stays on the original Firebase
 * path; usernames use the existing trusted Worker and Firebase custom token. */
const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyAPUT8_pLNxdh5tbGpAmXBJiID3jVcA9DY',
  authDomain: 'biglwa.firebaseapp.com',
  projectId: 'biglwa',
  appId: '1:83232670555:web:e04927b20458390b3b507e'
};
const HANDLE_LOGIN_URL = 'https://api.biglwa.com/auth/handle-login';

export function normalizeHandle(value) {
  return String(value || '').trim().replace(/^@+/, '').toLowerCase();
}

export function isUsernameIdentifier(value) {
  const raw = String(value || '').trim();
  return !!raw && !raw.slice(1).includes('@');
}

export async function requestHandleCustomToken(handle, password, fetchImpl = globalThis.fetch) {
  const name = normalizeHandle(handle);
  if (!/^[a-z0-9._-]{5,24}$/.test(name)) throw new Error('Handles use 5–24 letters, numbers, periods, underscores or hyphens.');
  if (typeof password !== 'string' || !password) throw new Error('Enter your password.');
  let response;
  try {
    response = await fetchImpl(HANDLE_LOGIN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ handle: name, password }),
      cache: 'no-store'
    });
  } catch (_) {
    throw new Error('Handle sign-in is unavailable. Check your connection and try again.');
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 429) throw new Error('Too many sign-in attempts. Wait a little, then try again.');
    if (response.status === 503) throw new Error('Handle sign-in is unavailable. Try again in a moment.');
    throw new Error(body.error || 'That handle and password did not match.');
  }
  if (typeof body.customToken !== 'string' || !body.customToken)
    throw new Error('Handle sign-in did not return a session. Try again.');
  return body.customToken;
}

async function setup() {
  const form = document.getElementById('loginCard');
  const email = document.getElementById('loginEmail');
  const password = document.getElementById('loginPassword');
  const message = document.getElementById('loginMessage');
  const signInTab = document.getElementById('signInTab');
  if (!form || !email || !password || !message) return;

  const label = email.closest('label')?.querySelector('span');
  const isCreating = () => form.dataset.mode === 'create' ||
    (signInTab && !signInTab.classList.contains('active'));
  function syncIdentifierField() {
    const creating = isCreating();
    if (label) label.textContent = creating ? 'Email' : 'Email or username';
    email.type = creating ? 'email' : 'text';
    email.autocomplete = creating ? 'email' : 'username';
    email.placeholder = creating ? 'you@example.com' : 'Email or @username';
    email.setAttribute('autocapitalize', 'none');
    email.spellcheck = false;
  }
  document.getElementById('handleLoginToggle')?.remove();
  syncIdentifierField();
  new MutationObserver(syncIdentifierField).observe(form, {attributes: true, attributeFilter: ['data-mode']});

  // Password reset still requires the account email; never try to expose it
  // through the public username directory.
  document.addEventListener('click', event => {
    if (!event.target.closest?.('#forgotPassword') || isCreating() ||
        !isUsernameIdentifier(email.value)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    message.classList.remove('ok');
    message.textContent = 'Enter your account email to reset your password.';
    email.focus();
  }, true);

  // Capture at document level so this runs before the legacy form listener.
  document.addEventListener('submit', async (event) => {
    if (event.target !== form) return;
    if (isCreating()) return;
    const raw = email.value.trim();
    if (!isUsernameIdentifier(raw)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const submit = document.getElementById('loginSubmit');
    if (submit) submit.disabled = true;
    message.classList.remove('ok');
    message.textContent = '';
    try {
      const [{ getApps, initializeApp }, { getAuth, signInWithCustomToken, setPersistence, browserLocalPersistence }] = await Promise.all([
        import('https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js'),
        import('https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js')
      ]);
      const app = getApps()[0] || initializeApp(FIREBASE_CONFIG);
      const token = await requestHandleCustomToken(raw, password.value);
      await setPersistence(getAuth(app), browserLocalPersistence);
      await signInWithCustomToken(getAuth(app), token);
      message.textContent = '';
    } catch (error) {
      message.textContent = (error && error.message) || 'That handle and password did not match.';
    } finally {
      if (submit) submit.disabled = false;
    }
  }, true);
}

setup().catch(() => {});
