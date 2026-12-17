(() => {
  const LANG_KEY = 'mpl-lang';
  const readLang = () => {
    const requested = new URLSearchParams(location.search).get('lang');
    if (requested === 'ko' || requested === 'en') return requested;
    try { return localStorage.getItem(LANG_KEY) === 'en' ? 'en' : 'ko'; } catch { return 'ko'; }
  };
  const saveLang = value => { try { localStorage.setItem(LANG_KEY, value); } catch { /* storage blocked: choice lasts for this tab only */ } };
  const icon = name => `<span class="material-symbols-rounded" aria-hidden="true">${name}</span>`;
  let lang = readLang();
  document.documentElement.lang = lang;

  function languageGroup() {
    const group = document.createElement('div');
    group.className = 'topbar-lang'; group.dataset.lang = '1';
    group.setAttribute('role', 'group'); group.setAttribute('aria-label', '언어 선택 (Language)');
    for (const [code, label] of [['ko', '한국어'], ['en', 'EN']]) {
      const button = document.createElement('button');
      button.type = 'button'; button.lang = code; button.textContent = label;
      button.addEventListener('click', () => {
        lang = code; saveLang(code); document.documentElement.lang = code; sync(group);
        window.dispatchEvent(new CustomEvent('language-change', { detail: { lang: code } }));
      });
      group.append(button);
    }
    sync(group);
    return group;
  }
  function sync(group) { for (const button of group.querySelectorAll('button')) button.setAttribute('aria-pressed', String(button.lang === lang)); }

  function accountSlot(user) {
    const slot = document.createElement('div');
    slot.className = 'topbar-account'; slot.dataset.accountSlot = user ? 'member' : 'guest';
    slot.innerHTML = user
      ? `<a class="topbar-mypage" href="#mypage" data-view="mypage" aria-label="마이페이지 열기">${icon('person')}<span>마이페이지</span></a>`
      : '<a class="topbar-login" href="/login.html">로그인</a><a class="topbar-signup" href="/login.html?mode=signup">가입하기</a>';
    return slot;
  }

  async function currentUser() {
    try {
      const response = await fetch('/api/auth/session', { cache: 'no-store' });
      return response.ok ? (await response.json()).user : null;
    } catch { return null; }
  }

  async function init() {
    const actions = document.querySelector('.topbar-account-actions');
    if (!actions) return;
    actions.querySelector('.profile')?.remove();
    const language = languageGroup();
    const theme = actions.querySelector('#themeToggle');
    const languagePlaceholder=actions.querySelector('[data-language-placeholder]');if(languagePlaceholder)languagePlaceholder.replaceWith(language);else actions.insertBefore(language, theme || actions.firstChild);
    window.addEventListener('language-rendered', event => { lang = event.detail?.lang === 'en' ? 'en' : 'ko'; sync(language); });
    let slot = accountSlot(null);
    const identity=document.querySelector('.topbar-identity')||actions;const accountPlaceholder=identity.querySelector('[data-account-placeholder]');if(accountPlaceholder)accountPlaceholder.replaceWith(slot);else identity.append(slot);
    // Operator-only links (e.g. 기업 리포트 in the sidebar) are hidden in the page and shown here for an operator session.
    const showAdminLinks = u => document.querySelectorAll('[data-admin-only]').forEach(el => { el.hidden = !(u && u.isAdmin === true); });
    const user = await currentUser();
    showAdminLinks(user);
    if (user) { const next = accountSlot(user); slot.replaceWith(next); slot = next; }
    window.addEventListener('account-state-change', async () => {
      const state = await currentUser();
      showAdminLinks(state);
      const next = accountSlot(state); slot.replaceWith(next); slot = next;
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
