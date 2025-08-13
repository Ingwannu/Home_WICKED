document.querySelectorAll('.btn').forEach(btn => {
  btn.addEventListener('click', (e) => {
    const rect = btn.getBoundingClientRect();
    btn.style.setProperty('--x', `${e.clientX - rect.left}px`);
    btn.style.setProperty('--y', `${e.clientY - rect.top}px`);
  });
});

function toggleMenu() {
  const nav = document.querySelector('.nav');
  if (nav) nav.style.display = (nav.style.display === 'flex') ? 'none' : 'flex';
}

function openAuthModal(tab) {
  document.getElementById('auth-modal').classList.remove('hidden');
  switchTab(tab || 'login');
}
function closeAuthModal() {
  document.getElementById('auth-modal').classList.add('hidden');
}
function switchTab(tab) {
  document.getElementById('view-login').classList.toggle('hidden', tab !== 'login');
  document.getElementById('view-register').classList.toggle('hidden', tab !== 'register');
}

async function doLogin(e) {
  e.preventDefault();
  const form = e.target;
  const body = { identifier: form.identifier.value, password: form.password.value };
  const res = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json();
  if (res.ok) {
    location.reload();
  } else {
    alert(data.error || '로그인 실패');
  }
  return false;
}

async function doRegister(e) {
  e.preventDefault();
  const form = e.target;
  const body = { email: form.email.value, username: form.username.value, password: form.password.value, phone: form.phone.value };
  const res = await fetch('/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json();
  if (res.ok) {
    alert('회원가입 성공. 로그인해주세요.');
    switchTab('login');
  } else {
    alert(data.error || '회원가입 실패');
  }
  return false;
}

async function logout() {
  await fetch('/api/auth/logout', { method: 'POST' });
  location.href = '/';
}

async function changePassword(e) {
  e.preventDefault();
  const form = e.target;
  const body = { currentPassword: form.currentPassword.value, newPassword: form.newPassword.value };
  const res = await fetch('/api/auth/change-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json();
  if (res.ok) {
    alert('비밀번호가 변경되었습니다. 다시 로그인해주세요.');
    location.href = '/';
  } else {
    alert(data.error || '변경 실패');
  }
  return false;
}

window.openAuthModal = openAuthModal;
window.closeAuthModal = closeAuthModal;
window.switchTab = switchTab;
window.doLogin = doLogin;
window.doRegister = doRegister;
window.logout = logout;
window.changePassword = changePassword;

async function updatePhone(e){
  e.preventDefault();
  const form=e.target; const body={ phone: form.phone.value };
  const res=await fetch('/profile/update',{method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(body)});
  if(res.ok){ alert('저장되었습니다'); location.reload(); } else { alert('실패'); }
  return false;
}
window.updatePhone = updatePhone;