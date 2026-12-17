import { esc, number as amount, renderAdditionalSections, renderTrend, featureBars, dataBars } from './admin-model.js';
import { featureTitle } from './feature-catalog.js';
import { loadCompanyReports } from './admin-company-report.js';
const $ = selector => document.querySelector(selector);
const date = value => value && Number.isFinite(Date.parse(value)) ? new Date(value).toLocaleString('ko-KR', { timeZone:'Asia/Seoul',hour12:false }) : '—';
const names = {page_view:'화면 조회',login:'로그인',analysis:'종목 분석',pattern:'패턴 검색',backtest:'백테스트',preset_save:'프리셋 저장',account_save:'개인 자료 저장',feature_use:'기능 실행·저장'};
let offset=0, query='', summary=null, customerSequence=0, detailSequence=0, summarySequence=0, searchTimer;
let maintenanceCsrf='';
async function request(path) {
  const res=await fetch(path,{cache:'no-store'});
  const data=await res.json();
  if(!res.ok) throw Object.assign(new Error(data.error?.message || '현황을 불러오지 못했습니다.'),{status:res.status});
  return data;
}
function resetDetail() { detailSequence++; $('#detail').hidden=true; $('#detail').replaceChildren(); }
function error(err) {
  $('#status').textContent=err.message;
  if([401,403].includes(err.status)) {
    customerSequence++; resetDetail(); $('#content').hidden=true; summary=null;
    $('#metrics').replaceChildren(); $('#customers').replaceChildren();
    const link=document.createElement('a');link.href='/login.html?next=%2Fadmin.html';link.textContent=' 운영자 계정으로 로그인 →';$('#status').append(link);
  }
}
const TABS=['overview','members','reports'];
function showTab(name, focus=false) {
  for(const tab of TABS) {
    const selected=tab===name;
    $('#'+tab+'Panel').hidden=!selected; $('#'+tab+'Tab').setAttribute('aria-selected',String(selected)); $('#'+tab+'Tab').tabIndex=selected?0:-1;
  }
  if(name==='members' && focus) $('#customerQuery').focus();
  if(name==='reports') loadCompanyReports();
}
async function loadCustomers() {
  const sequence=++customerSequence, pageOffset=offset, term=query;
  $('#customerStatus').textContent='회원 목록을 불러오고 있습니다.';
  $('#searchButton').disabled=true; $('#previous').disabled=true; $('#next').disabled=true;
  try {
    const data=await request('/api/admin/customers?offset='+pageOffset+'&q='+encodeURIComponent(term));
    if(sequence!==customerSequence) return false;
    const customers=data.customers;
    $('#customers').innerHTML=customers.length ? customers.map(user=>'<tr><td>'+esc(user.email)+'<small>계정 ID '+esc(user.user_id)+'</small></td><td>'+esc(date(user.joined_at))+'</td><td>'+esc(date(user.last_login_at))+'</td><td><button data-user="'+esc(user.user_id)+'">자료 보기</button></td></tr>').join('') : '<tr><td colspan="4">'+(term?'검색 결과가 없습니다. 이메일 또는 계정 ID를 다시 확인해 주세요.':'아직 등록된 회원이 없습니다.')+'</td></tr>';
    $('#customerStatus').textContent=(term?'검색: '+term+' · ':'')+amount(customers.length)+'명 표시';
    $('#pageNumber').textContent=String(pageOffset/50+1)+' 페이지';
    $('#previous').disabled=pageOffset===0; $('#next').disabled=customers.length<50;
    for(const button of $('#customers').querySelectorAll('[data-user]')) button.onclick=()=>detail(button.dataset.user).catch(error);
    return true;
  } catch(err) {
    if(sequence!==customerSequence) return;
    $('#customers').replaceChildren(); $('#customerStatus').textContent=err.message;
    error(err);
    return false;
  } finally { if(sequence===customerSequence) $('#searchButton').disabled=false; }
}
async function detail(id) {
  const sequence=++detailSequence;
  $('#status').textContent='회원의 저장 자료를 불러오고 있습니다.';
  const {profile,account}=await request('/api/admin/customer?id='+encodeURIComponent(id));
  if(sequence!==detailSequence) return;
  const data=account?.data || {};
  const table=(headers,rows)=>rows.length?'<div class="table-scroll"><table><thead><tr>'+headers.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(cell=>'<td>'+esc(cell ?? '—')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':'<p class="empty">저장된 자료가 없습니다.</p>';
  const frame=t=>({'1d':'일봉','1w':'주봉','1m':'월봉'})[t] || '—';
  const stockRows=items=>(items || []).map(item=>[item.name,item.symbol,item.market]);
  const records=items=>(items || []).map(item=>[item.name || item.stock?.name || '분석',item.stock?.symbol,frame(item.timeframe || item.snapshot?.timeframe),item.type==='backtest'?'백테스트':item.type==='pattern'?'패턴 검색':'종목 분석',date(item.createdAt),item.memo || '—']);
  const portfolio=data.portfolio || {};
  const sections=[
    ['관심종목',table(['종목','코드','시장'],stockRows(data.watchlist))],
    ['저장한 분석',table(['이름','종목 코드','주기','분석 유형','저장 시각','메모'],records(data.analyses))],
    ['프리셋',table(['이름','종목 코드','주기','선택 봉 수','저장 시각'],(data.presets || []).map(item=>[item.name,item.stock?.symbol,frame(item.timeframe),item.selection?item.selection[1]-item.selection[0]+1:'—',date(item.createdAt)]))],
    ['분석 기록',table(['이름','종목 코드','주기','분석 유형','저장 시각','메모'],records(data.journals))],
    ['최근 분석',table(['이름','종목 코드','주기','분석 유형','실행 시각','메모','결과 보관'],records(data.recent).map((row,i)=>[...row,data.recent[i].accountResult?'계정 저장':data.recent[i].cacheState==='account-error'?'저장 실패':data.recent[i].cacheState==='device'||data.recent[i].cacheState==='tab'?'기기·탭 임시':'결과 없음']))],
    ['포트폴리오',table(['종목','코드','수량','평균 매수가','통화','최근 변경'],(portfolio.holdings || []).map(item=>[item.name,item.symbol,item.quantity,item.averageCost,item.currency,date(item.updatedAt)]))+table(['현금 통화','잔액'],Object.entries(portfolio.cash || {}).map(([currency,value])=>[currency,value?.amount ?? '미등록']))],
    ['포트폴리오 변화 기록',table(['이름','저장 시각','총 평가금액(원)','평가 상태','메모'],(data.portfolioHistory || []).map(item=>[item.name,date(item.createdAt),item.valuation?.total ?? '—',item.valuation?.complete?'완료':'부분 평가',item.memo || '—']))],
    ['분석 설정',table(['항목','설정 값'],Object.entries(data.settings || {}).map(([key,value])=>[({price:'가격 흐름',volume:'거래량',volatility:'변동성',indicator:'지표',fee:'수수료(%)',slippage:'슬리피지(%)'})[key] || key,value]))],
  ];
  const counts=[['관심종목',(data.watchlist || []).length],['저장한 분석',(data.analyses || []).length],['분석 기록',(data.journals || []).length],['보유 종목',(portfolio.holdings || []).length]];
  $('#detail').innerHTML='<div class="member-heading"><div><h2>'+esc(profile.email)+'</h2><p class="hint">계정 ID '+esc(profile.user_id)+'<br>최근 저장 '+esc(date(account?.updated_at))+'</p></div><button id="closeDetail" class="secondary">닫기</button></div><div class="member-summary">'+counts.map(([label,value])=>'<div><span>'+label+'</span><strong>'+amount(value)+'</strong></div>').join('')+'</div>'+sections.map(([name,body])=>'<details class="member-section"><summary>'+name+'</summary>'+body+'</details>').join('')+renderAdditionalSections(data);
  $('#closeDetail').onclick=resetDetail; $('#detail').hidden=false;
  $('#detail').scrollIntoView({behavior:'smooth',block:'start'});
  $('#status').textContent='회원 자료를 불러왔습니다.';
}
function renderSummary() {
  if(!summary) return;
  $('#trend').innerHTML=renderTrend(summary.daily || [],$('#trendMetric').value);
  $('#featureChart').innerHTML=featureBars((summary.featureUsage || []).filter(row=>Number(row[$('#featureMetric').value])>0),$('#featureMetric').value);
}
async function refresh() {
  const sequence=++summarySequence;
  $('#refresh').disabled=true; $('#status').textContent='전체 현황을 불러오고 있습니다.';
  try {
    const data=await request('/api/admin/summary?days='+$('#days').value+'&audience='+$('#audience').value);
    if(sequence!==summarySequence) return;
    summary=data;
    const audienceName={all:'전체',member:'회원',guest:'비회원'}[summary.audience || 'all'];
    $('#audienceComparison').innerHTML=(summary.audienceStats || []).map(row=>'<tr><td>'+({member:'회원',guest:'비회원'})[row.audience]+'</td>'+['visits','page_views','runs'].map(key=>'<td>'+amount(row[key])+'</td>').join('')+'</tr>').join('');
    $('#metrics').innerHTML=[['전체 회원',summary.members,'현재 등록'],['신규 회원',summary.newMembers,'선택한 기간'],['활동 회원',summary.activeMembers,'선택한 기간'],['방문',summary.visits,audienceName+' · 선택한 기간'],['화면 조회',summary.pageViews,audienceName+' · 선택한 기간'],['자료 보유 회원',summary.savedMembers,'현재 저장 상태']].map(([name,value,note])=>'<article class="metric"><span>'+name+'</span><strong>'+amount(value)+'</strong><small>'+note+'</small></article>').join('');
    renderSummary(); $('#dataChart').innerHTML=dataBars(summary.dataStats || []);
    $('#featureTable').innerHTML=(summary.featureUsage || []).length ? summary.featureUsage.map(row=>'<tr><td>'+esc(featureTitle(row.feature))+'</td>'+['views','runs','saves','members','guest_visits'].map(key=>'<td>'+amount(row[key])+'</td>').join('')+'</tr>').join('') : '<tr><td colspan="6">아직 이용 기록이 없습니다.</td></tr>';
    filterUsage();
    $('#events').innerHTML=(summary.events || []).length ? summary.events.map(row=>'<div class="row"><span>'+esc(names[row.event_name] || row.event_name)+'</span><strong>'+amount(row.count)+'회</strong></div>').join('') : '<p class="empty">아직 이용 기록이 없습니다.</p>';
    $('#stocks').innerHTML=(summary.popularStocks || []).length ? summary.popularStocks.map(row=>'<div class="row"><span>'+esc(row.symbol)+'</span><strong>'+amount(row.count)+'회</strong></div>').join('') : '<p class="empty">분석이 실행되면 표시됩니다.</p>';
    $('#daily').innerHTML=(summary.daily || []).length ? summary.daily.map(row=>'<tr><td>'+esc(row.day)+'</td><td>'+amount(row.visits)+'</td><td>'+amount(row.page_views)+'</td><td>'+amount(row.active_members)+'</td><td>'+amount(row.guest_visits)+'</td></tr>').join('') : '<tr><td colspan="5">아직 이용 기록이 없습니다.</td></tr>';
    $('#content').hidden=false;
    const loaded=await loadCustomers();
    if(loaded && sequence===summarySequence) $('#status').textContent='최근 갱신 '+date(new Date().toISOString());
  } catch(err) { if(sequence===summarySequence) error(err); } finally { if(sequence===summarySequence) $('#refresh').disabled=false; }
}
function search() {
  clearTimeout(searchTimer); query=$('#customerQuery').value.trim(); offset=0;
  resetDetail(); loadCustomers();
}
$('#customerSearch').onsubmit=event=>{event.preventDefault();search();};
$('#customerQuery').oninput=()=>{clearTimeout(searchTimer);searchTimer=setTimeout(search,300);};
$('#clearSearch').onclick=()=>{$('#customerQuery').value='';search();$('#customerQuery').focus();};
$('#refresh').onclick=refresh;
async function loadMaintenance() {
  const checkbox=$('#maintenanceEnabled');
  checkbox.disabled=true;
  try {
    const state=await request('/api/admin/maintenance');
    maintenanceCsrf=state.csrf;
    checkbox.checked=state.enabled;
    $('#maintenanceStatus').textContent=state.enabled?'점검 팝업이 홈페이지에 표시 중입니다.':'홈페이지에 점검 팝업을 표시하지 않습니다.';
    checkbox.disabled=false;
  } catch(err) {
    $('#maintenanceStatus').textContent=err.message;
    error(err);
  }
}
$('#maintenanceEnabled').onchange=async event=>{
  const checkbox=event.currentTarget, enabled=checkbox.checked;
  checkbox.disabled=true;
  $('#maintenanceStatus').textContent='점검 설정을 저장하고 있습니다.';
  try {
    const response=await fetch('/api/admin/maintenance',{method:'POST',headers:{'content-type':'application/json','x-csrf-token':maintenanceCsrf},body:JSON.stringify({enabled})});
    const data=await response.json();
    if(!response.ok) throw Object.assign(new Error(data.error?.message||'점검 설정을 저장하지 못했습니다.'),{status:response.status});
    checkbox.checked=data.enabled;
    $('#maintenanceStatus').textContent=data.enabled?'점검 팝업이 홈페이지에 표시 중입니다.':'홈페이지에 점검 팝업을 표시하지 않습니다.';
  } catch(err) {
    checkbox.checked=!enabled;
    $('#maintenanceStatus').textContent=err.message;
    error(err);
  } finally { checkbox.disabled=false; }
};
$('#audience').onchange=refresh;
$('#days').onchange=()=>{offset=0;refresh();};
function filterUsage(){
 const needle=$('#featureQuery').value.trim().toLowerCase();
 const rows=[...$('#featureTable').rows].filter(row=>row.cells.length>1);
 let n=0;
 for(const row of rows){
  row.hidden=!row.cells[0].textContent.toLowerCase().includes(needle);
  if(!row.hidden)n++;
 }
 $('#featureCount').textContent=n+' / '+rows.length+'개 기능';
}
$('#featureQuery').oninput=filterUsage;
$('#trendMetric').onchange=renderSummary; $('#featureMetric').onchange=renderSummary;
for(const tab of TABS) $('#'+tab+'Tab').onclick=()=>showTab(tab);
$('#openMembers').onclick=()=>showTab('members',true);
for(const tab of TABS) $('#'+tab+'Tab').onkeydown=event=>{
  if(['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) {
    event.preventDefault(); const at=TABS.indexOf(tab);
    const next=event.key==='Home'?TABS[0]:event.key==='End'?TABS.at(-1):TABS[(at+(event.key==='ArrowRight'?1:TABS.length-1))%TABS.length];
    showTab(next); $('#'+next+'Tab').focus();
  }
};
// ?tab=reports opens the company report tab directly.
if(TABS.includes(new URLSearchParams(location.search).get('tab'))) showTab(new URLSearchParams(location.search).get('tab'));
$('#previous').onclick=()=>{offset=Math.max(0,offset-50);resetDetail();loadCustomers();};
$('#next').onclick=()=>{offset+=50;resetDetail();loadCustomers();};
refresh();
loadMaintenance();

