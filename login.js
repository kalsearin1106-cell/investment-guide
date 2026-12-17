const $ = selector => document.querySelector(selector);
const status = $('#loginStatus'), retry = $('#retryLogin');
let method='password';
let config, policies, mode = new URLSearchParams(location.search).get('mode') === 'signup' ? 'signup' : 'login', verified = false, busy = false, googleReady;
const requestedNext=new URLSearchParams(location.search).get('next');
const next=['/admin.html','/#recent','/#mypage'].includes(requestedNext)?requestedNext:'/#mypage';
$('#loginIdentifier').value=(new URLSearchParams(location.search).get('login')||'').slice(0,320);
async function request(path, data) {
  const res = await fetch(`/api/auth/${path}`, data === undefined ? { cache: 'no-store' } : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
  const payload = await res.json();
  if (!res.ok) throw Object.assign(new Error(payload.error?.message || '로그인 요청에 실패했습니다.'), { status: res.status, code: payload.error?.code });
  return payload;
}
function panel(id, title, description) {
  for (const name of ['consentPanel', 'authPanel']) $('#' + name).hidden = name !== id;
  $('#loginTitle').textContent = title; $('#loginDescription').textContent = description;
  document.title = `${mode === 'signup' ? '회원가입' : '로그인'} · 투자 길잡이`;
  for (const name of ['startSignup', 'signupPrompt']) $('#' + name).hidden = mode === 'signup';
  for (const name of ['startLogin', 'loginPrompt']) $('#' + name).hidden = mode !== 'signup';
  $('#backFromAuth').hidden = mode !== 'signup';
  $('#accountNote').textContent = mode === 'signup' ? '가입은 무료이며 필수 동의와 계정 인증을 완료하면 계정이 생성됩니다.' : '가입한 계정으로 저장한 자료를 이어서 이용하세요.';
  retry.hidden = true;
}
function consent() {
  return { version: policies.version, hash: policies.hash, terms: $('#termsConsent').checked, privacy: $('#privacyConsent').checked, transfer: $('#transferConsent').checked, adult: $('#adultConsent').checked, usage: $('#usageConsent').checked };
}
function agreed() { return [...document.querySelectorAll('.required-consent')].every(input => input.checked); }
function update() {
  $('#emailLoginSubmit').disabled=busy||!(mode==='signup'?config?.usernameSignupConfigured:config?.passwordConfigured);
  const inputs = [...document.querySelectorAll('.required-consent')];
  $('#allRequired').checked = agreed(); $('#allRequired').indeterminate = inputs.some(input => input.checked) && !agreed();
  $('#continueSignup').disabled = busy || !agreed();
}
function showTerms() {
  const renewal = mode === 'login';
  panel('consentPanel', renewal ? '서비스 이용 동의 확인' : '회원가입', renewal ? '계정 인증이 완료되었습니다. 현재 서비스 이용약관과 개인정보 처리 내용을 확인해 주세요.' : '서비스 이용과 개인정보 처리 내용을 확인하고 동의해 주세요.');
  $('#consentSteps').textContent = renewal ? '✓ 계정 인증 → 서비스 이용 동의 확인' : '01 약관 동의 → 02 계정 인증';
  $('#continueSignup').textContent = verified ? (renewal ? '동의하고 로그인' : '동의하고 가입 완료') : '동의하고 계속';
  $('#consentHint').textContent = renewal ? '동의 확인을 마치면 로그인됩니다. 기존 저장 자료는 유지됩니다.' : '필수 항목에 동의하면 계정 인증으로 진행합니다.';
  status.textContent = '선택 통계 동의는 필수가 아닙니다.'; update();
}
function showError(error) {
  status.textContent = error.message; retry.hidden = false;
  $('#googleLoginButton').inert = false;
}
function loadGoogle() {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (googleReady) return googleReady;
  googleReady = new Promise((resolve, reject) => {
    const script = document.createElement('script'); script.src = 'https://accounts.google.com/gsi/client'; script.async = true;
    const timer = setTimeout(() => { script.remove(); reject(new Error('Google 연결이 지연되고 있습니다. 다시 시도해 주세요.')); }, 15000);
    script.onload = () => { clearTimeout(timer); resolve(); };
    script.onerror = () => { clearTimeout(timer); script.remove(); reject(new Error('Google에 연결할 수 없습니다. 인터넷 연결을 확인해 주세요.')); };
    document.head.append(script);
  }).catch(error => { googleReady = null; throw error; });
  return googleReady;
}
async function finish(path, payload) {
  if (busy) return;
  busy = true; update(); $('#googleLoginButton').inert = true;
  status.textContent = '계정과 동의 내용을 확인하고 있습니다.';
  try {
    const result = await request(path, payload);
    if (result.requiresConsent) { verified = true; showTerms(); }
    else location.assign(next);
  } catch (error) {
    if ([401, 403].includes(error.status)) { verified = false; config = null; }
    showError(error);
  } finally { busy = false; $('#googleLoginButton').inert = false; update(); }
}
async function showAuth() {
  if (mode === 'signup' && !agreed()) return showTerms();
  if (!config) config = await request('config');
  panel('authPanel', mode === 'signup' ? '회원가입' : '로그인', mode === 'signup' ? '가입 방식을 선택하고 나의 자료를 저장할 계정을 만듭니다.' : '아이디·비밀번호 또는 Google 계정으로 로그인하세요.');
  $('#authSteps').textContent = mode === 'signup' ? '✓ 약관 동의 → 02 계정 인증' : '기존 회원 로그인';
  $('#authNote').textContent = mode === 'signup' ? '계정 인증에 성공하면 가입이 완료되고 마이페이지로 이동합니다.' : '로그인하면 저장한 자료를 이어서 이용할 수 있습니다.';
  $('#googleLoginButton').replaceChildren();
  $('#emailLoginForm').hidden=method!=='password';$('#emailLoginHint').hidden=method!=='password';$('#googleLoginButton').hidden=method!=='google';
  $('#choosePassword').setAttribute('aria-pressed',String(method==='password'));$('#chooseGoogle').setAttribute('aria-pressed',String(method==='google'));
  $('#passwordConfirmLabel').hidden=mode!=='signup';$('#signupPasswordConfirm').required=mode==='signup';
  $('#loginPassword').autocomplete=mode==='signup'?'new-password':'current-password';$('#loginPassword').minLength=mode==='signup'?8:1;$('#loginPassword').maxLength=128;
  $('#emailLoginSubmit').textContent=mode==='signup'?'아이디로 가입하기':'아이디로 로그인';
  $('#emailLoginSubmit').disabled=!(mode==='signup'?config.usernameSignupConfigured:config.passwordConfigured)||busy;
  $('#emailLoginHint').textContent=mode==='signup'?'이메일 인증 없이 아이디·비밀번호로 가입합니다. 아이디는 영문·숫자·밑줄 3~24자, 비밀번호는 8자 이상입니다. 비밀번호 찾기는 지원하지 않으므로 안전하게 보관해 주세요.':'Google 로그인과 별도의 계정입니다. 가입한 아이디와 비밀번호를 입력해 주세요.';
  if(method==='password'){status.textContent=config.passwordConfigured?'아이디와 비밀번호를 입력해 주세요.':'아이디 로그인 연결을 준비하고 있습니다.';update();return;}
  if(!config.configured){status.textContent='Google 로그인 연결을 준비하고 있습니다.';return;}
  await loadGoogle();
  if ($('#authPanel').hidden||method!=='google') return;
  const authMode = mode;
  window.google.accounts.id.initialize({ client_id: config.clientId, nonce: config.nonce, auto_select: false,
    callback: ({ credential }) => {
      if (busy || method!=='google' || mode !== authMode || $('#authPanel').hidden) return;
      if (mode === 'signup' && !agreed()) return showTerms();
      return finish('google', { credential, csrf: config.csrf, mode, ...(mode === 'signup' ? { consent: consent() } : {}) });
    },
  });
  window.google.accounts.id.renderButton($('#googleLoginButton'), { type: 'standard', theme: 'outline', size: 'large', text: mode === 'signup' ? 'signup_with' : 'signin_with', shape: 'rectangular', locale: 'ko', width: Math.min(320, $('#googleLoginButton').clientWidth) });
  status.textContent = 'Google 버튼에서 계정을 선택해 주세요.';
}
async function init() {
  const [session, cfg, docs] = await Promise.all([request('session'), request('config'), request('policies')]);
  config = cfg; policies = docs;
  renderTerms(docs);
  if (session.user) {
    for (const id of ['consentPanel', 'authPanel', 'authNavigation']) $('#' + id).hidden = true;
    $('#loginTitle').textContent = '로그인되어 있습니다'; $('#loginDescription').textContent = '저장한 자료를 이어서 확인하세요.';
    $('#accountInfo').hidden = false; $('#accountName').textContent = session.user.name || ''; $('#accountEmail').textContent = session.user.loginId||session.user.email;
    $('.login-continue').href = next; $('.login-continue').textContent = next === '/admin.html' ? '운영 현황으로 이동 →' : '마이페이지로 이동 →';
    status.textContent = '로그인된 계정입니다.'; return;
  }
  $('#startSignup').disabled = false; $('#startLogin').disabled = false;
  if (mode === 'signup') showTerms(); else await showAuth();
}
function renderTerms(docs) {
  const preview = $('#termsPreview'); preview.replaceChildren();
  for (const [heading, copy] of docs.documents.find(doc => doc.id === 'terms').sections) {
    const h = document.createElement('h3'), p = document.createElement('p'); h.textContent = heading; p.textContent = copy; preview.append(h, p);
  }
}
function changeMode(value) {
  if (busy) return;
  mode = value; verified = false;$('#loginPassword').value='';$('#signupPasswordConfirm').value='';$('#showLoginPassword').checked=false;$('#signupPasswordConfirm').type='password';confirmHint();$('#loginPassword').type='password';
  document.querySelectorAll('#consentPanel input').forEach(input => input.checked = false);
  const url = new URL(location.href);
  if (mode === 'signup') url.searchParams.set('mode', 'signup'); else url.searchParams.delete('mode');
  history.replaceState(null, '', url);
  if (mode === 'signup') showTerms(); else showAuth().catch(showError);
}
$('#startSignup').onclick = () => changeMode('signup');
function confirmHint(){
 const a=$('#loginPassword'),b=$('#signupPasswordConfirm'),hint=$('#passwordHint');
 const visible=mode==='signup'&&!!b.value;
 hint.textContent=!visible?'':a.value===b.value?'비밀번호가 일치합니다.':'두 비밀번호가 다릅니다. 다시 확인하세요.';
 b.setAttribute('aria-invalid',String(visible&&a.value!==b.value));
}
for(const elem of ['#loginPassword','#signupPasswordConfirm'])$(elem).addEventListener('input',confirmHint);
$('#showLoginPassword').onchange=()=>{$('#signupPasswordConfirm').type=$('#loginPassword').type=$('#showLoginPassword').checked?'text':'password';};
$('#choosePassword').onclick=()=>{if(busy)return;method='password';showAuth().catch(showError);};
$('#chooseGoogle').onclick=()=>{if(busy)return;method='google';showAuth().catch(showError);};
$('#emailLoginForm').onsubmit=async event=>{
 event.preventDefault();if(busy||!config)return;
 if(mode==='signup'&&$('#loginPassword').value!==$('#signupPasswordConfirm').value){status.textContent='비밀번호 확인이 일치하지 않습니다.';return;}
 const payload={csrf:config.csrf,identifier:$('#loginIdentifier').value,password:$('#loginPassword').value,...(mode==='signup'?{mode,consent:consent()}: {})};
 try{await finish(mode==='signup'?'register':'password',payload);}finally{$('#loginPassword').value='';$('#signupPasswordConfirm').value='';confirmHint();}
};
$('#startLogin').onclick = () => changeMode('login');
$('#allRequired').onchange = () => { document.querySelectorAll('.required-consent').forEach(input => input.checked = $('#allRequired').checked); update(); };
document.querySelectorAll('.required-consent').forEach(input => input.onchange = update);
$('#continueSignup').onclick = () => {
  if (!agreed() || busy) return;
  if (verified) return finish('complete', { csrf: config.csrf, consent: consent() });
  showAuth().catch(showError);
};
$('#cancelSignup').onclick = () => changeMode('login');
$('#backFromAuth').onclick = () => { if (busy) return; if (mode === 'signup') showTerms(); else $('#cancelSignup').click(); };
retry.onclick = async () => {
  if (!policies) return location.reload();
  try {
    const [cfg, docs] = await Promise.all([request('config'), request('policies')]);
    const changed = docs.hash !== policies.hash || docs.version !== policies.version;
    config = cfg; policies = docs; verified = false;
    if (changed) {
      renderTerms(docs); document.querySelectorAll('#consentPanel input').forEach(input => input.checked = false);
    }
    if (changed && mode === 'signup') {
      showTerms(); status.textContent = '약관 내용이 변경되었습니다. 새 내용을 확인하고 동의해 주세요.';
    } else if (mode === 'signup' && !agreed()) showTerms(); else await showAuth();
  }
  catch (error) { showError(error); }
};
$('#logoutButton').onclick = async () => {
  try { await request('logout', { csrf: config.csrf }); window.google?.accounts?.id.disableAutoSelect(); location.reload(); }
  catch (error) { showError(error); }
};
init().catch(showError);
