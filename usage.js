import { createRecordId } from './browser-id.js';
import { account } from './account.js';
import { hasFeature } from './feature-catalog.js';
import { ANONYMOUS_USAGE_VERSION, ANONYMOUS_USAGE_KEY } from './anonymous-usage-policy.js';
let queue = Promise.resolve();
let choice, choiceUI, settingsUI, lastView = 'home';
let guestUIBlocked = true;
function applyConsentLanguage() {
  if (!choiceUI) return;
  const en = document.documentElement.lang === 'en';
  const set = (selector, ko, english) => { const node = choiceUI.querySelector(selector); if (node) node.textContent = en ? english : ko; };
  choiceUI.setAttribute('aria-label', en ? 'Guest analytics consent' : '비회원 이용 통계 선택');
  set('h2', '익명 이용 통계에 참여하시겠어요?', 'Would you like to contribute anonymous usage data?');
  set(':scope > p:not(.usage-choice-actions):not(.usage-choice-status)', '방문·화면 조회·기능 사용 횟수를 서비스 개선에 활용합니다. 이메일이나 브라우저에 저장한 개인 자료는 전송하지 않습니다. 참여하지 않아도 모든 비회원 기능을 이용할 수 있습니다.', 'We use visit, page-view, and feature-use counts to improve the service. We do not send your email or personal data saved in this browser. Guest features remain available if you decline.');
  set('summary', '수집·보관 안내', 'What we collect and how long we keep it');
  set('details > p', '수집 항목: 무작위 방문 식별자, 기능·화면 이름, 종목 코드, 차트 주기, 기록 시각. 목적: 운영 현황 집계와 기능 개선. 방문 쿠키는 마지막 활동 후 30분, 기록은 90일 경과 후 매일 자동 삭제합니다. 일본 도쿄 Oracle 서버를 통해 한국 서울 Supabase DB에 저장합니다. 선택은 이 브라우저에 저장되며 아래 통계 설정에서 변경할 수 있습니다. 거절로 변경하면 현재 방문의 비회원 기록을 삭제합니다. 이전 방문 기록은 계정과 연결되지 않습니다. 문의: support@my-finance-supporter.kro.kr.', 'Collected: a random visit ID, feature and page names, stock codes, chart intervals, and event times. Purpose: service operations and improvement. The visit cookie expires after 30 minutes of inactivity; event records are deleted daily after 90 days. Data is routed through an Oracle server in Tokyo, Japan, to a Supabase database in Seoul, South Korea. Your choice is stored in this browser and can be changed in Usage settings. If you opt out, guest records from this visit are deleted. Earlier visits are not linked to your account. Contact: support@my-finance-supporter.kro.kr.');
  set('details > a', '개인정보 처리방침', 'Privacy Policy');
  set('[data-choice="yes"]', '통계 참여', 'Allow analytics');
  set('[data-choice="no"]', '참여하지 않음', 'Decline analytics');
  if (settingsUI) settingsUI.textContent = en ? 'Guest analytics settings' : '비회원 통계 설정';
}
function guestChoice() {
  try { const saved = JSON.parse(localStorage.getItem(ANONYMOUS_USAGE_KEY)); return saved?.version === ANONYMOUS_USAGE_VERSION ? saved.allowed : undefined; }
  catch { return choice; }
}
function setChoice(allowed) {
  choice = allowed;
  try { localStorage.setItem(ANONYMOUS_USAGE_KEY, JSON.stringify({version:ANONYMOUS_USAGE_VERSION,allowed})); } catch {}
}
function consentUI() {
  if (typeof document === 'undefined') return;
  if (!account.sessionChecked || account.user || account.error || account.withdrawalPending) {
    if (choiceUI) choiceUI.hidden = true;
    if (settingsUI) settingsUI.hidden = true;
    guestUIBlocked = true;
    return;
  }
  if (choiceUI) {
    settingsUI.hidden = false;
    if (guestUIBlocked) choiceUI.hidden = guestChoice() !== undefined;
    guestUIBlocked = false;
    return;
  }
  const main = document.querySelector('main'); if (!main) return;
  const css = document.createElement('link'); css.rel='stylesheet'; css.href='/usage-consent.css'; document.head.append(css);
  choiceUI = document.createElement('div'); choiceUI.className='usage-choice'; choiceUI.id='anonymousUsageChoice';
  choiceUI.setAttribute('role','region'); choiceUI.setAttribute('aria-label','비회원 이용 통계 선택');
  choiceUI.innerHTML='<h2>익명 이용 통계에 참여하시겠어요?</h2><p>방문·화면 조회·기능 사용 횟수를 서비스 개선에 활용합니다. 이메일이나 브라우저에 저장한 개인 자료는 전송하지 않습니다. 참여하지 않아도 모든 비회원 기능을 이용할 수 있습니다.</p><details><summary>수집·보관 안내</summary><p>수집 항목: 무작위 방문 식별자, 기능·화면 이름, 종목 코드, 차트 주기, 기록 시각. 목적: 운영 현황 집계와 기능 개선. 방문 쿠키는 마지막 활동 후 30분, 기록은 90일 경과 후 매일 자동 삭제합니다. 일본 도쿄 Oracle 서버를 통해 한국 서울 Supabase DB에 저장합니다. 선택은 이 브라우저에 저장되며 아래 통계 설정에서 변경할 수 있습니다. 거절로 변경하면 현재 방문의 비회원 기록을 삭제합니다. 이전 방문 기록은 계정과 연결되지 않습니다. 문의: support@my-finance-supporter.kro.kr.</p><a href="/policies.html#privacy" target="_blank" rel="noopener">개인정보 처리방침</a></details><p class="usage-choice-actions"><button type="button" data-choice="yes">통계 참여</button><button type="button" data-choice="no">참여하지 않음</button></p><p class="usage-choice-status" role="status"></p>';
  main.prepend(choiceUI);
  choiceUI.hidden = guestChoice() !== undefined;
  guestUIBlocked = false;
  // This prompt is inserted after the initial page translation pass.
  applyConsentLanguage();
  const settings = document.createElement('button'); settings.type='button'; settings.className='usage-settings'; settings.textContent='비회원 통계 설정';
  settingsUI = settings;
  (document.querySelector('.site-footer') || main).append(settings);
  applyConsentLanguage();
  window.addEventListener('language-rendered', applyConsentLanguage);
  window.addEventListener('language-change', applyConsentLanguage);
  new MutationObserver(applyConsentLanguage).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  setTimeout(applyConsentLanguage, 0);
  settings.onclick=()=>{if(account.user || account.error || !account.sessionChecked)return consentUI();choiceUI.hidden=false;choiceUI.scrollIntoView({behavior:'smooth',block:'center'});choiceUI.querySelector('button').focus();};
  choiceUI.querySelector('[data-choice=yes]').onclick=()=>{setChoice(true);choiceUI.hidden=true;trackUsage('page_view',{view:lastView});};
  choiceUI.querySelector('[data-choice=no]').onclick=async()=>{
    setChoice(false);
    // Drain existing sends before clearing this visit so a late send cannot restore it.
    queue = queue.catch(()=>{}).then(async()=>{
      const response=await fetch('/api/usage',{method:'DELETE',headers:{'Content-Type':'application/json'},body:'{}'});
      if(!response.ok) throw new Error('현재 방문 기록을 삭제하지 못했습니다. 다시 눌러 주세요. 수집은 중지되었습니다.');
    });
    try { await queue; choiceUI.hidden=true; } catch(error) { choiceUI.querySelector('.usage-choice-status').textContent=error.message; }
  };
}
if (typeof window !== 'undefined') window.addEventListener('account-state-change', consentUI);
export function trackUsage(event, properties = {}) {
  if (event === 'page_view' && hasFeature(properties.view)) lastView = properties.view;
  consentUI();
  const allowed = () => account.sessionChecked && !account.error && !account.withdrawalPending && (account.user ? account.user.usageConsent === true : guestChoice() === true);
  if (!allowed()) return Promise.resolve();
  const body = JSON.stringify({ id: createRecordId(), event, properties });
  // Serialize the first requests so the server's visit cookie is established once.
  queue = queue.catch(() => {}).then(async () => {
    if (!allowed()) return;
    await fetch('/api/usage', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(!account.user ? {'X-Anonymous-Usage-Consent':ANONYMOUS_USAGE_VERSION} : {}) }, body, keepalive: true });
  }).catch(() => {});
  return queue;
}

export function trackFeatureUsage(feature, action = 'run', properties = {}) {
  if (!hasFeature(feature) || !['view', 'run', 'save'].includes(action)) throw new Error('등록된 기능과 이용 유형을 확인해 주세요.');
  return action === 'view' ? trackUsage('page_view', { ...properties, view: feature })
    : trackUsage('feature_use', { ...properties, feature, action });
}
