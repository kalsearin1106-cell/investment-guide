// "My own API" report run, entirely in this browser tab. Same stage order as the
// site-provided run; the result is never sent to our server or stored — only downloaded.
//   자료 수집 → 근거 장부 → [확인 1] → 장별 초안 → 숫자 대조 → 조립 → [확인 2]
import { CHAPTERS, STAGES, ledgerSummary, reviewItems } from './report-ledger.js';
import { ADAPTERS, generate } from './report-adapters.js';
import { SYSTEM_PROMPT, chapterPrompt } from './report-prompt.js';
import { checkChapter } from './report-number-check.js';

export function createOwnJob({ ledger, include, review = 'staged', purposeLabel, length, skill, model, keyStore, transport, check = checkChapter, onUpdate = () => {} }) {
  const { company, facts } = ledger;
  const chapters = Object.fromEntries(include.map(n => [n, { title: CHAPTERS[n - 1], status: 'pending', text: '', flags: [], error: null }]));
  const total = STAGES.filter(s => !s.human && s.id !== 'draft').length + include.length;
  const state = { stage: null, status: 'idle', done: 0, markdown: '', error: null, cancelled: false, result: null };
  let resume = null;

  const view = () => {
    const v = { id: 'own', own: true, symbol: company.symbol, name: company.name, stage: state.stage, status: state.status, progress: Math.min(100, Math.round(state.done / total * 100)), stages: STAGES, review,
      chapters: Object.fromEntries(Object.entries(chapters).map(([n, c]) => [n, { title: c.title, status: c.status, flags: c.flags.length, issues: c.flags, error: c.error }])), saved: null, error: state.error };
    if (state.status === 'waiting:confirm1') { v.reviewItems = reviewItems(facts).map(f => ({ ...f, sourceTitle: ledger.sources.find(s => s.source_id === f.source_id)?.title || f.source_id })); v.summary = ledgerSummary(facts); }
    if (['waiting:confirm2', 'partial', 'complete'].includes(state.status)) v.markdown = state.markdown;
    if (state.status === 'complete') v.progress = 100;
    return v;
  };
  const tick = () => { if (!state.cancelled) onUpdate(view()); };
  const guard = () => { if (state.cancelled) throw Object.assign(new Error('취소했습니다.'), { code: 'cancelled' }); };
  const enter = stage => { guard(); state.stage = stage; state.status = 'running'; tick(); };
  const pause = stage => new Promise(r => { state.stage = stage; state.status = 'waiting:' + stage; resume = r; tick(); });

  // A chapter with no facts is not written (no AI call, no empty heading); the source list is made from the source register.
  const factsOf = n => facts.filter(f => Number(f.chapter) === n && f.status !== '제외');
  const sourceList = n => `# ${n}. ${CHAPTERS[n - 1]}\n\n` + ledger.sources.map(s => `${s.title} · ${s.publisher}${s.receipt && !/^\(/.test(s.receipt) ? ' · 접수번호 ' + s.receipt : ''}${s.url ? ' · ' + s.url : ''}`).join('\n\n');
  async function draftOne(n) {
    chapters[n].status = 'running'; chapters[n].error = null; tick();
    if (!factsOf(n).length) { chapters[n].text = n === CHAPTERS.length && ledger.sources?.length ? sourceList(n) : ''; chapters[n].status = 'drafted'; return; }
    try {
      // use() fails if the key was erased (30 minutes idle or "지금 지우기").
      const { service, key } = keyStore.use();
      chapters[n].text = await generate({ service, key, model, system: SYSTEM_PROMPT, prompt: chapterPrompt({ company, chapter: n, facts }), transport });
      guard();
      chapters[n].status = 'drafted';
    } catch (error) {
      if (error.code === 'cancelled') throw error;
      chapters[n].status = 'failed'; chapters[n].error = `${n}장 초안을 만들지 못했어요. ${error.message}`;
    }
  }
  function checkAll() {
    for (const n of include) if (['drafted', 'done'].includes(chapters[n].status)) {
      const r = check(chapters[n].text, facts);
      chapters[n].text = r.text; chapters[n].flags = r.flags; chapters[n].status = 'done';
    }
  }
  function assemble() {
    state.markdown = `# ${company.name} 기업 리포트\n\n` + include.filter(n => chapters[n].status !== 'failed' && chapters[n].text.trim()).map(n => chapters[n].text.trim()).join('\n\n') + '\n';
  }
  async function finish() {
    if (include.some(n => chapters[n].status === 'failed')) { state.status = 'partial'; tick(); return; }
    if (review === 'staged') await pause('confirm2');
    guard();
    state.result = {
      meta: { own: true, name: company.name, symbol: company.symbol, market: company.market, basisReport: company.basisReport, receipt: company.receipt, review, purposeLabel, length, skill,
        service: ADAPTERS[keyStore.service()]?.label || '', model, createdAt: new Date().toISOString(),
        chapters: Object.fromEntries(include.filter(n => chapters[n].text.trim()).map(n => [n, { title: chapters[n].title, status: chapters[n].status, flags: chapters[n].flags.length, issues: chapters[n].flags }])), ledger: ledgerSummary(facts), flags: company.flags },
      markdown: state.markdown, facts, sources: ledger.sources, factsCsv: ledger.factsCsv, sourcesCsv: ledger.sourcesCsv,
    };
    state.status = 'complete'; tick();
  }
  const settle = promise => promise.catch(error => { if (error.code !== 'cancelled') { state.error = '리포트를 만들지 못했어요. ' + error.message; tick(); } });

  return {
    view,
    result: () => state.result,
    run: () => settle((async () => {
      enter('collect'); state.done++;
      enter('ledger'); state.done++;
      if (review === 'staged') await pause('confirm1');
      enter('draft');
      for (const n of include) { await draftOne(n); state.done++; tick(); }
      enter('check'); checkAll(); state.done++;
      enter('pdf'); assemble(); state.done++;
      await finish();
    })()),
    approve() { if (!resume) throw new Error('지금은 확인할 단계가 아닙니다.'); const r = resume; resume = null; r(); },
    regenerate(n) {
      if (state.status !== 'partial' || chapters[n]?.status !== 'failed') throw new Error('다시 만들 장이 없습니다.');
      return settle((async () => {
        enter('draft'); await draftOne(n); enter('check'); checkAll(); enter('pdf'); assemble();
        await finish();
      })());
    },
    cancel() { state.cancelled = true; if (resume) { const r = resume; resume = null; r(); } },
  };
}
