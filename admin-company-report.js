// Operator tab: company reports. Operator only until member access is opened.
// Shows every saved report (all owners), this month's count and the release state.
// Amounts stay as placeholders until the real cost figures are connected.
import { esc } from './admin-model.js';
const $ = selector => document.querySelector(selector);
const date = value => value && Number.isFinite(Date.parse(value)) ? new Date(value).toLocaleString('ko-KR', { timeZone:'Asia/Seoul',hour12:false }) : '—';
const fileUrl = (m, kind) => '/api/company-report/file?symbol='+encodeURIComponent(m.symbol)+'&receipt='+encodeURIComponent(m.receipt)+'&version='+m.version+'&kind='+kind;
const openUrl = m => '/company-report?open='+encodeURIComponent(m.symbol+'|'+m.receipt+'|'+m.version);
const won = n => Math.round(n).toLocaleString('ko-KR')+'원';
let sequence=0;

async function request(path) {
  const res=await fetch(path,{cache:'no-store',credentials:'same-origin'});
  const data=await res.json().catch(()=>({}));
  if(!res.ok) throw Object.assign(new Error(data.error?.message || '기업 리포트 현황을 불러오지 못했습니다.'),{status:res.status});
  return data;
}

export async function loadCompanyReports() {
  const current=++sequence;
  $('#reportsStatus').textContent='기업 리포트 현황을 불러오고 있습니다.';
  try {
    const [config,{reports}]=await Promise.all([request('/api/company-report/config'),request('/api/company-report/library?all=1')]);
    if(current!==sequence) return;
    const month=new Date().toISOString().slice(0,7);
    const thisMonth=reports.filter(r=>String(r.savedAt).startsWith(month));
    const owners=new Set(reports.map(r=>r.owner));
    const flagged=reports.filter(r=>Object.values(r.chapters||{}).some(c=>c.flags));
    $('#reportMetrics').innerHTML=[
      ['이번 달 생성',thisMonth.length+'건','사이트 제공 · 저장된 버전 기준'],
      ['전체 보관',reports.length+'건',owners.size+'명 · 버전별'],
      ['남은 확인 포함',flagged.length+'건','확인 필요·충돌 표시가 남은 리포트'],
      // Spend is the estimate per saved run (COMPANY_REPORT_RUN_COST) against the monthly cap.
      ['이번 달 비용',config.usage?.spend==null?'[금액]':won(config.usage.spend),config.usage?.budget?'한도 '+won(config.usage.budget)+' · '+Math.round(config.usage.ratio*100)+'%'+(config.usage.capReached?' · 회원 생성 중지':config.usage.warn?' · 80% 넘음':''):'한도 미설정'],
      ['회원 공개',config.memberAccessOpen?'공개':'운영자만',config.memberAccessOpen?'회원 공개 스위치 켜짐':'회원 공개 스위치 꺼짐'],
      ['자료 연결',config.ready?(config.badge?'예시 모드':'연결됨'):'준비 중',config.skill],
    ].map(([name,value,note])=>'<article class="metric"><span>'+esc(name)+'</span><strong>'+esc(value)+'</strong><small>'+esc(note)+'</small></article>').join('');
    $('#reportRows').innerHTML=reports.length ? reports.map(r=>{
      const flags=Object.values(r.chapters||{}).reduce((s,c)=>s+(c.flags||0),0);
      return '<tr><td><strong>'+esc(r.name)+'</strong><small>'+esc(r.symbol)+' · '+esc(r.receipt)+'</small></td><td>v'+esc(r.version)+'</td><td>'+esc(r.review==='direct'?'바로 초안':'단계 검토')+'<small>'+esc(r.purposeLabel)+' · '+esc(r.length)+'쪽</small></td><td>'+(flags?'확인 '+flags+'건':'—')+'</td><td>'+esc(r.owner)+'</td><td>'+esc(date(r.savedAt))+'</td><td><a href="'+openUrl(r)+'">열기</a> · <a href="'+fileUrl(r,'pdf')+'" download>PDF</a></td></tr>';
    }).join('') : '<tr><td colspan="7">아직 저장된 기업 리포트가 없습니다.</td></tr>';
    $('#reportsStatus').textContent=(config.badge?config.badge+' · ':'')+'저장된 리포트 '+reports.length+'건';
  } catch(err) {
    if(current!==sequence) return;
    $('#reportsStatus').textContent=err.message;
  }
}
