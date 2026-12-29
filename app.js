const views = ['login', 'register', 'verify', 'forgot', 'reset', 'dashboard'];
const $ = id => document.getElementById(id);
let email = '';

function show(view) {
  views.forEach(v => { $(v).hidden = v !== view; });
}
function say(text, error = false) {
  $('msg').textContent = text;
  $('msg').className = error ? 'error' : '';
}
async function api(url, body) {
  const res = await fetch(url, body && {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message);
  return data;
}
async function dashboard() {
  const me = await api('/api/me');
  $('who').textContent = `Welcome, ${me.name} (${me.email}). Role: ${me.role}`;
  $('users').replaceChildren();
  if (me.role === 'admin') {
    for (const u of await api('/api/admin/users')) {
      const li = document.createElement('li');
      li.textContent = `${u.name} - ${u.email} (${u.role})`;
      $('users').append(li);
    }
  }
  show('dashboard');
}

const next = { register: 'login', login: 'verify', forgot: 'reset', reset: 'login' };
document.querySelectorAll('form').forEach(form => form.addEventListener('submit', async e => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  if (data.email) email = data.email;
  try {
    const result = await api(`/api/auth/${form.id}`, { email, ...data });
    form.reset();
    say(result.message);
    if (form.id === 'verify') await dashboard();
    else show(next[form.id]);
  } catch (err) { say(err.message, true); }
}));
document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
  e.preventDefault();
  say('');
  show(a.getAttribute('href').slice(1));
}));
$('logout').addEventListener('click', async () => {
  try { say((await api('/api/logout', {})).message); } catch (err) { say(err.message, true); }
  show('login');
});
dashboard().catch(() => show('login'));
