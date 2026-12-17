import { createRecordId } from './browser-id.js';
const keyMap = { 'mpl-presets': 'presets', 'mpl-analyses': 'analyses', 'mpl-recent': 'recent', 'mpl-settings': 'settings', 'mpl-chart-colors': 'colors' };
export const account = { user: null, data: null, revision: 0, csrf: '', error: null, withdrawalPending: false, sessionChecked: false };
let queue = Promise.resolve();
let pending = 0;
let initialization = null;
let withdrawing = false;
export const html = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

async function request(options = {}) {
  const response = await fetch('/api/account', { cache: 'no-store', ...options });
  const payload = await response.json();
  if (!response.ok) throw Object.assign(new Error(payload.error?.message || '자료 저장에 실패했습니다.'), { status: response.status });
  return payload;
}

function status() {
  let banner = document.querySelector('#accountSaveStatus');
  if (!banner) {
    banner = document.createElement('div');
    banner.id = 'accountSaveStatus'; banner.className = 'account-save-status'; banner.setAttribute('role', 'status');
    document.querySelector('main').prepend(banner);
  }
  banner.hidden = !account.error && !pending;
  banner.replaceChildren();
  if (banner.hidden) return;
  const copy = document.createElement('span');
  copy.textContent = account.error ? `${account.error.message} 변경 내용은 이 탭에 유지되어 있습니다.` : '계정 자료 저장 중…';
  banner.append(copy);
  if (account.error && account.data && ![401, 409].includes(account.error.status)) {
    const button = document.createElement('button'); button.className = 'link-button'; button.textContent = '저장 재시도';
    button.onclick = () => persist().catch(() => {}); banner.append(button);
  }
  if (account.error?.status === 401) {
    const link = document.createElement('a'); link.href = '/login.html'; link.textContent = '다시 로그인'; banner.append(link);
  }
  if (account.error && !account.data) {
    const button = document.createElement('button'); button.className = 'link-button'; button.textContent = '다시 불러오기'; button.onclick = () => location.reload(); banner.append(button);
  }
}

export function initializeAccount() {
  if (initialization) return initialization;
  initialization = (async () => {
    try {
      const response = await fetch('/api/auth/session', { cache: 'no-store' });
      if (!response.ok) throw new Error('로그인 상태를 확인하지 못했습니다.');
      account.user = (await response.json()).user;
      if (account.user) {
        const payload = await request();
        account.data = payload.data; account.revision = payload.revision; account.csrf = payload.csrf;
        account.withdrawalPending = payload.withdrawalPending === true;
      }
      if (account.error) { account.error = null; status(); }
    } catch (error) { account.error = error; status(); }
    return account;
  })().finally(() => {
    initialization = null;
    account.sessionChecked = true;
    window.dispatchEvent(new Event('account-state-change'));
  });
  return initialization;
}

export function persist() {
  if (withdrawing || account.withdrawalPending) return Promise.reject(new Error('탈퇴 처리 중에는 자료를 저장할 수 없습니다.'));
  if (!account.user || !account.data) return Promise.reject(new Error('계정 자료를 먼저 불러와 주세요.'));
  const snapshot = structuredClone(account.data);
  const snapshotOwner=account.user.id;
  pending++; status();
  const job = queue.catch(() => {}).then(async () => {
    // A conflict requires a reload; sending a later draft could overwrite another tab.
    if ([401, 409].includes(account.error?.status)) throw account.error;
    try {
      const result = await request({ method: 'PUT', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': account.csrf }, body: JSON.stringify({ revision: account.revision, data: snapshot }) });
      account.revision = result.revision; account.error = null;
      window.dispatchEvent(new CustomEvent('account-save-complete',{detail:{owner:snapshotOwner,results:(snapshot.recent||[]).filter(r=>r.accountResult).map(r=>({id:r.id,stamp:r.accountResult.stamp}))}}));
    } catch (error) { account.error = error; throw error; }
  }).finally(() => { pending--; status(); });
  queue = job;
  return job;
}

export const storage = {
  getItem(key) {
    if (!account.user) return localStorage.getItem(key);
    if (!account.data) return JSON.stringify(['settings', 'colors'].includes(keyMap[key]) ? {} : []);
    return JSON.stringify(account.data[keyMap[key]]);
  },
  setItem(key, value) {
    if (!account.user) return localStorage.setItem(key, value);
    if (!account.data) throw new Error('계정 자료를 불러오지 못했습니다.');
    account.data[keyMap[key]] = JSON.parse(value);
    persist().catch(() => {});
  },
  removeItem(key) { this.setItem(key, JSON.stringify(['settings', 'colors'].includes(keyMap[key]) ? {} : [])); },
};

export function rememberChart(state) {
  if (!account.data) return;
  const next = { timeframe: state.timeframe, chartType: state.chartType || 'candlestick', indicators: { ...state.indicators }, colors: { ...state.colors } };
  const previous=account.data.preferences[state.stock.symbol];
  const sameFields=(a,b)=>a&&Object.keys(a).length===Object.keys(b).length&&Object.entries(b).every(([key,value])=>a[key]===value);
  if(previous&&previous.timeframe===next.timeframe&&previous.chartType===next.chartType&&sameFields(previous.indicators,next.indicators)&&sameFields(previous.colors,next.colors))return;
  account.data.preferences[state.stock.symbol] = next;
  persist().catch(() => {});
}

export function restoreChart(state) {
  const pref = account.data?.preferences[state.stock.symbol];
  if (!pref) return;
  state.timeframe = pref.timeframe;
  state.chartType = pref.chartType === 'line' ? 'line' : 'candlestick';
  state.indicators = { ...state.indicators, ...pref.indicators };
  state.colors = { ...state.colors, ...pref.colors };
  if (['#182a4a','#3568ff'].includes(state.colors.priceLine?.toLowerCase())) state.colors.priceLine = '#007f86';
}

export async function importLegacy() {
  if (account.data.imported) return;
  const draft = structuredClone(account.data);
  for (const [key, field] of Object.entries(keyMap)) {
    const raw = localStorage.getItem(key);
    if (!raw) continue;
    const values = JSON.parse(raw);
    if (Array.isArray(draft[field])) {
      if (!Array.isArray(values)) throw new Error('기존 자료 형식을 확인해 주세요.');
      const ids = new Set(draft[field].map(item => item.id));
      for (const value of values) if (!ids.has(value.id)) { draft[field].push(value); ids.add(value.id); }
    } else if (!Object.keys(draft[field]).length) draft[field] = values;
  }
  draft.imported = true;
  account.data = draft;
  await persist();
}

export async function logout() {
  await queue.catch(() => {});
  if (account.error) throw new Error('저장되지 않은 변경이 있습니다. 먼저 저장 문제를 해결해 주세요.');
  const configResponse = await fetch('/api/auth/config', { cache: 'no-store' });
  const config = await configResponse.json();
  const response = await fetch('/api/auth/logout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ csrf: config.csrf }) });
  if (!response.ok) throw new Error('로그아웃에 실패했습니다. 다시 시도해 주세요.');
  location.assign('/');
}

export async function withdrawAccount(confirmation) {
  if (withdrawing) throw new Error('탈퇴 처리 중입니다. 잠시 기다려 주세요.');
  withdrawing = true;
  try {
    await queue.catch(() => {});
    await request({ method: 'DELETE', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': account.csrf }, body: JSON.stringify({ confirmation }) });
    window.dispatchEvent(new CustomEvent('account-data-deleted',{detail:{owner:account.user?.id}}));
    Object.assign(account, { user: null, data: null, revision: 0, csrf: '', error: null, withdrawalPending: false });
    window.google?.accounts?.id.disableAutoSelect();
    location.assign('/?withdrawn=1');
  } finally { withdrawing = false; }
}

export function showWithdrawalDialog() {
  if (document.querySelector('#withdrawalDialog')) return;
  const opener = document.activeElement;
  const dialog = document.createElement('dialog');
  dialog.id = 'withdrawalDialog'; dialog.className = 'withdrawal-dialog';
  dialog.setAttribute('aria-labelledby', 'withdrawalTitle');
  dialog.setAttribute('aria-describedby', 'withdrawalDescription');
  dialog.innerHTML = `<form><h2 id="withdrawalTitle">회원 탈퇴</h2><p id="withdrawalDescription">탈퇴하면 이 계정의 다음 자료가 삭제되며 복구할 수 없습니다.</p><ul><li>회원 이메일과 가입·최근 로그인 정보</li><li>관심종목, 저장한 패턴·분석·메모·설정</li><li>포트폴리오와 포트폴리오 변화 기록</li><li>회원에 연결된 기능 이용 기록과 약관 동의 기록</li></ul><p class="withdrawal-note">모든 로그인 세션이 종료됩니다. 다시 가입해도 삭제된 자료는 복원되지 않습니다. Google 계정 자체와 가입 전 브라우저에 저장한 자료는 삭제되지 않습니다.</p><label class="withdrawal-ack"><input type="checkbox" name="ack">삭제 내용을 확인했습니다.</label><label class="withdrawal-input">확인을 위해 <strong>탈퇴</strong>를 입력해 주세요.<input name="confirmation" autocomplete="off" spellcheck="false" maxlength="10" placeholder="탈퇴" aria-label="탈퇴 확인 문구"></label><p class="withdrawal-status" role="status" aria-live="polite"></p><div class="mypage-actions"><button class="secondary-button" type="button" id="cancelWithdrawal">취소</button><button class="danger-button" type="submit" disabled>회원 탈퇴 및 자료 삭제</button></div></form>`;
  document.body.append(dialog);
  const form = dialog.querySelector('form'), submit = form.querySelector('[type="submit"]'), cancel = form.querySelector('#cancelWithdrawal'), message = form.querySelector('[role="status"]');
  let busy = false;
  const update = () => { submit.disabled = busy || !form.elements.ack.checked || form.elements.confirmation.value !== '탈퇴'; };
  form.addEventListener('input', update); form.addEventListener('change', update);
  cancel.onclick = () => dialog.close();
  dialog.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
  dialog.addEventListener('close', () => { dialog.remove(); if (opener?.isConnected) opener.focus(); });
  form.onsubmit = async event => {
    event.preventDefault(); if (submit.disabled || busy) return;
    busy = true; cancel.disabled = true; update();
    message.textContent = '탈퇴와 자료 삭제를 처리하고 있습니다. 잠시 기다려 주세요.';
    try { await withdrawAccount(form.elements.confirmation.value); }
    catch (error) { message.textContent = error.message; submit.textContent = '탈퇴 다시 시도'; }
    finally { busy = false; cancel.disabled = false; update(); }
  };
  dialog.showModal(); cancel.focus();
}

export function showJournalForm(host, snapshot, stock, onSaved) {
  if (!account.data) { location.assign('/login.html'); return; }
  const existing = host.querySelector('#journalForm');
  if (existing) { existing.querySelector('input').focus(); return; }
  const form = document.createElement('form'); form.id = 'journalForm'; form.className = 'card journal-form';
  form.innerHTML = `<h3>나의 패턴 분석에 저장</h3><label>분석 이름<input name="name" required maxlength="100" value="${html(stock.name)} ${snapshot.type === 'pattern' ? '패턴 검색' : '백테스트'}"></label><label>내 메모<textarea name="memo" maxlength="4000" rows="3" placeholder="분석의 근거와 확인할 사항을 남겨 주세요."></textarea></label><p role="status"></p><div class="mypage-actions"><button class="primary-button" type="submit">기록 저장</button><button class="secondary-button" type="button">닫기</button></div>`;
  form.querySelector('[type="button"]').onclick = () => form.remove();
  const entry = { id: createRecordId(), type: snapshot.type, stock: structuredClone(stock), snapshot: structuredClone(snapshot), createdAt: new Date().toISOString() };
  form.onsubmit = async event => {
    event.preventDefault();
    const button = form.querySelector('[type="submit"]'); button.disabled = true;
    entry.name = form.elements.name.value.trim(); entry.memo = form.elements.memo.value;
    if (!entry.name) { button.disabled = false; return; }
    const index = account.data.journals.findIndex(item => item.id === entry.id);
    if (index < 0) account.data.journals.unshift(entry); else account.data.journals[index] = entry;
    try { await persist(); form.remove(); onSaved(); }
    catch (error) { form.querySelector('[role="status"]').textContent = error.message; button.textContent = '저장 재시도'; }
    finally { button.disabled = false; }
  };
  host.prepend(form); form.elements.name.focus();
}
