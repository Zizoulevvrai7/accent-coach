// Progress is kept in this browser and, when a GitHub token is set, in progress.json
// inside your private data repository, so every device sees the same history.

const LS = 'accentcoach.v1';
const EMPTY = () => ({ v: 1, settings: { minutes: 10, voice: 'en-GB-SoniaNeural' }, azure: { key: '', region: '' }, sessions: [], updated: 0 });

let data = load();
let sha = null;
const listeners = new Set();

function load() {
  try { const d = JSON.parse(localStorage.getItem(LS)); if (d && d.v === 1) return { ...EMPTY(), ...d }; } catch {}
  return EMPTY();
}
function persist() { try { localStorage.setItem(LS, JSON.stringify(data)); } catch {} }

export const get = () => data;
export function onChange(f) { listeners.add(f); }
const emit = () => listeners.forEach(f => f(data));

export function local() {
  try { return JSON.parse(localStorage.getItem(LS + '.device')) || {}; } catch { return {}; }
}
export function setLocal(patch) {
  const l = { ...local(), ...patch };
  try { localStorage.setItem(LS + '.device', JSON.stringify(l)); } catch {}
  return l;
}

export async function update(fn, { sync = true } = {}) {
  fn(data); data.updated = Date.now(); persist(); emit();
  if (sync) return push().catch(e => { syncState = { ok: false, msg: e.message }; emit(); });
}

export let syncState = { ok: null, msg: 'Saved on this device only' };

const api = async (path, opts = {}) => {
  const { token } = local();
  const res = await fetch('https://api.github.com' + path, {
    ...opts, headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(opts.headers || {}) }
  });
  if (res.status === 404) return null;
  if (res.status === 401) throw new Error('GitHub token was refused. Create a new one in Settings.');
  if (res.status === 403) throw new Error('GitHub token cannot write to the data repository. Check its permissions.');
  if (!res.ok && res.status !== 409) throw new Error('GitHub sync failed (' + res.status + ')');
  return res;
};
const repoPath = () => { const l = local(); return `/repos/${l.owner}/${l.repo || 'accent-coach-data'}/contents/progress.json`; };
const b64 = s => { const b = new TextEncoder().encode(s); let x = ''; for (let i = 0; i < b.length; i += 0x8000) x += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(x); };
const unb64 = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\n/g, '')), c => c.charCodeAt(0)));

export async function connect(token, repo) {
  setLocal({ token, repo: repo || 'accent-coach-data' });
  const me = await api('/user');
  if (!me) throw new Error('Token not recognised.');
  const u = await me.json();
  setLocal({ owner: u.login });
  await pull();
  await push();
  return u.login;
}

function merge(remote) {
  const ids = new Set(data.sessions.map(s => s.id));
  for (const s of remote.sessions || []) if (!ids.has(s.id)) data.sessions.push(s);
  data.sessions.sort((a, b) => a.t - b.t);
  if ((remote.updated || 0) > (data.updated || 0)) {
    data.settings = { ...data.settings, ...(remote.settings || {}) };
    if (remote.azure && remote.azure.key) data.azure = remote.azure;
  } else if (!data.azure.key && remote.azure && remote.azure.key) data.azure = remote.azure;
  if (remote.deleted) { data.deleted = [...new Set([...(data.deleted || []), ...remote.deleted])]; }
  if (data.deleted) data.sessions = data.sessions.filter(s => !data.deleted.includes(s.id));
}

export async function pull() {
  if (!local().token) return;
  const res = await api(repoPath());
  if (res) { const j = await res.json(); sha = j.sha; merge(JSON.parse(unb64(j.content))); persist(); }
  syncState = { ok: true, msg: 'Synced with your private GitHub data' }; emit();
}

let pushing = null;
export async function push() {
  if (!local().token) return;
  if (pushing) { await pushing.catch(() => {}); }
  pushing = (async () => {
    for (let attempt = 0; attempt < 3; attempt++) {
      const res = await api(repoPath(), { method: 'PUT', body: JSON.stringify({ message: 'Update progress', content: b64(JSON.stringify(data, null, 1)), ...(sha ? { sha } : {}) }) });
      if (res && res.ok) { sha = (await res.json()).content.sha; syncState = { ok: true, msg: 'Synced with your private GitHub data' }; emit(); return; }
      // someone else (another device) wrote first: merge and retry
      const cur = await api(repoPath());
      if (cur) { const j = await cur.json(); sha = j.sha; merge(JSON.parse(unb64(j.content))); persist(); } else sha = null;
    }
    throw new Error('Could not save to GitHub after 3 tries.');
  })();
  try { await pushing; } finally { pushing = null; }
}

export function exportJson() { return JSON.stringify({ ...data, azure: undefined }, null, 1); }
