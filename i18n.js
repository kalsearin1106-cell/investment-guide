import {extraTranslations} from './locale-extra.js';
const translations = {
  '통합검색':'Unified search', '검색 범위':'Search scope',
  '통합검색으로 종목을 찾거나, 검색창 왼쪽에서 시장을 골라 범위를 좁힐 수 있습니다.':'Search across markets, or select a market on the left to narrow the results.',
  '종목명·코드·티커를 입력해 주세요.':'Enter a company name, code or ticker.',
  '일부 시장을 조회하지 못했습니다. 시장별 검색으로 다시 확인해 주세요.':'Some markets are unavailable. Select a market and try again.',

  '저장된 조회 당시 가격':'Price at the saved lookup',
  '저장된 실행 결과 · 다시 조회하지 않았습니다.':'Saved run · no new market lookup.',
  '공식 통계 조회값':'Reported official statistics',
  '공식 통계 안내 ↗':'Official statistics ↗',
  '통계 조회 중':'Loading statistics',
  '품목별 자료 확인 중':'Checking category data',
  '품목 통계를 조회하고 있습니다…':'Loading category statistics…',
  '미국·중국·베트남·일본':'United States · China · Vietnam · Japan',
  '조회 중 · 미국·중국·베트남·일본':'Loading · United States · China · Vietnam · Japan',
  '조회 전 · 미국·중국·베트남·일본':'Not loaded · United States · China · Vietnam · Japan',
  '투자 길잡이': '투자 길잡이',
  '해외 시장': 'International markets', '닛케이 · 일본 주식': 'Nikkei · Japan stocks', 'TOPIX · 일본 주식': 'TOPIX · Japan stocks', 'DAX · 독일 주식': 'DAX · Germany stocks',
  '일본 시장': 'Japan market', '독일 시장': 'Germany market', '닛케이 225': 'Nikkei 225', '지수': 'Index', '포인트': 'Points', '종가': 'Close', '조회 지연': 'Temporarily unavailable',
  'ETF 대체 · 1306.T': 'ETF proxy · 1306.T', '가격을 불러오고 있습니다.': 'Loading prices.',
  '일본 종목은 7203 또는 7203.T, 독일 종목은 SAP.DE처럼 검색하세요. 해외 주식 검색 범위는 해당 상장 시장이며 지수 편입 여부를 보장하지 않습니다.': 'Search Japanese stocks using codes such as 7203 or 7203.T, and German stocks using tickers such as SAP.DE. Searches cover the listing market and do not verify index membership.',
  '선택 구간 가격': 'Selected-period prices', '선택 구간 가격과 최신 가격': 'Selected-period and latest prices',
  '현재 가격 · 데모': 'Current price · demo', '최신 종가 · 데모': 'Latest close · demo',
  '시작 종가': 'Opening-date close', '종료 종가': 'Closing-date close', '현재 가격': 'Current price', '최신 가격': 'Latest price', '최신 종가': 'Latest close',
  '수정주가 기준': 'Adjusted prices', '차트 종가 기준': 'Chart closing prices', '시세 자료 없음': 'No quote available',
  '조회된 현재가 · 차트 구간을 바꿔도 유지': 'Quoted price · independent of the selected period',
  '현재가 미제공 · 가장 최근 일봉 종가': 'No current quote · latest daily close',
  '가격을 조회하지 못했습니다.': 'Could not retrieve a price.',
  '투자 길잡이 홈': '투자 길잡이 home',
  '내 투자를 이해하는 첫걸음': 'A clearer view of your investments',
  '주요 메뉴': 'Main menu', '메뉴 닫기': 'Close menu', '메뉴 열기': 'Open menu',
  '종목 검색': 'Search stocks', '시장별 메뉴': 'Markets', '주식시장 메뉴': 'Stock market menu',
  '시장': 'Market', '시장 선택': 'Select market', '시장 선택 후 검색': 'Select a market', '시장 선택 후 종목을 검색하세요.': 'Choose a market before searching.',
  '종목명, 코드 또는 티커를 입력하세요.': 'Enter a stock name, code, or ticker.', 'PC 보기': 'Desktop view', 'PC 화면으로 전환': 'Switch to desktop view',
  '대한민국': 'South Korea', '미국 거래소': 'U.S. exchanges', '미국 전체': 'All U.S. exchanges',
  'NYSE American': 'NYSE American', '미국 전체 (NASDAQ · NYSE · NYSE American)': 'All U.S. exchanges (NASDAQ · NYSE · NYSE American)',
  '주식시장': 'Stocks', '공통 메뉴': 'Main menu', '홈': 'Home', '분석': 'Analysis', '검색': 'Search', '저장': 'Saved',
  '종목 분석': 'Stock analysis', '재무 상태': 'Financial health', '대한민국 수출입': 'Korea trade',
  '패턴 검색': 'Pattern search', '백테스트': 'Backtest', '저장된 분석': 'Saved analyses',
  '설정': 'Settings', '마이페이지': 'My account', '기업 리포트': 'Company report', '마이페이지 세부 메뉴': 'Account shortcuts',
  '나의 포트폴리오': 'My portfolio', '관심 종목': 'Watchlist', '나의 패턴 분석': 'My pattern analyses',
  '사이드바 접기': 'Collapse sidebar', '사이드바 펼치기': 'Expand sidebar', '사이드바 열기': 'Open sidebar',
  '마이페이지 열기': 'Open my account', '다크 모드': 'Dark mode', '다크 모드로 전환': 'Switch to dark mode',
  '라이트 모드로 전환': 'Switch to light mode', '알림 열기': 'Open notifications', '작업 알림': 'Activity notifications',
  '알림 패널 닫기': 'Close notifications', '알림': 'Notifications', '패턴 검색과 백테스트 소식을 확인하세요.': 'Updates about pattern searches and backtests.',
  '새 알림이 없습니다': 'No new notifications', '모두 읽음': 'Mark all as read', '최근 20개 · 이 탭을 열어 둔 동안 보관': 'Latest 20 · kept while this tab is open',
  '글씨 크기 조절': 'Adjust text size', '글씨 크기': 'Text size', '화면 · 글씨': 'Display · text', '글씨 크기 선택': 'Choose text size',
  '닫기': 'Close', '보기 편한 크기를 선택해 주세요. 홈과 다른 화면에 함께 적용돼요.': 'Choose a comfortable size. It applies across the app.',
  '미리보기': 'Preview', '종목과 시장 정보를 편하게 읽어 보세요.': 'Make stock and market information easier to read.', '이 크기로 적용': 'Apply this size',
  '무엇을 분석해 볼까요?': 'What would you like to explore?',
  '종목을 고르면 차트와 쉬운 상태 설명부터 보여드립니다. 구간을 고르면 닮은 과거 사례도 찾을 수 있어요.': 'Choose a stock to see its chart and a plain-language summary. Select a period to find similar historical patterns.',
  '분석할 종목': 'Stock to analyze', '분석 시작': 'Start analysis', '기본 분석': 'Quick overview',
  '지금 이 종목은 어떤 상태인가요?': 'What is happening with this stock?',
  '차트·이동평균선·거래량을 한두 문장으로 풀어 드리고, 재무 건전성 점수도 함께 보여드립니다.': 'Get a plain-language chart summary with moving averages, volume, and a financial health score.',
  '심화 분석 · 쉬운 설명': 'Deep dive · plain-language insights', '비슷했던 과거, 그 뒤엔 어땠나요?': 'What happened after similar patterns in the past?',
  '구간을 고르면 닮은 과거 사례와 이후 흐름을 찾고, 결과의 뜻과 한계를 쉬운 말로 설명합니다.': 'Select a period to find similar historical patterns and explain what the results can—and cannot—tell you.',
  '예: 삼성전자, 005930, AAPL': 'e.g. Samsung Electronics, 005930, AAPL',
  '데이터 상태': 'Data status', '시장 데이터 연결 중': 'Connecting to market data', '시장 데이터 갱신 중': 'Refreshing market data',
  '시장 데이터 연결됨': 'Market data connected', '시장 데이터 연결 실패': 'Could not connect to market data',
  '한국 시장': 'Korean market', '미국 시장': 'U.S. market', '확인 중': 'Checking…', '새로고침': 'Refresh', '불러오는 중': 'Loading…',
  '고가': 'High', '저가': 'Low', '거래량': 'Volume', '상승 추세': 'Uptrend', '중간 변동성': 'Moderate volatility',
  '최근 추세 상승': 'Recent uptrend', '최근 추세 상승 후 횡보': 'Recent rise followed by consolidation',
  '시장 국면': 'Market overview', 'SPY 프록시': 'SPY proxy', '새 패턴 분석': 'New pattern analysis', '01 · 기준 설정': '01 · Set up',
  '종목': 'Stock', '종목명 또는 티커 검색': 'Search by name or ticker', '종목명, 코드 또는 티커 검색': 'Search by name, code, or ticker',
  '종목명·코드·티커 검색': 'Search by name, code, or ticker', '기준 시간': 'Timeframe', '일봉': 'Daily', '주봉': 'Weekly', '월봉': 'Monthly',
  '분석 구간': 'Analysis period', '차트에서 구간 선택': 'Select a range on the chart',
  '차트에서 시작점과 종료점을 드래그해 20–120봉을 지정하세요.': 'Drag on the chart to select a 20–120 bar period.',
  '종목을 선택해 주세요': 'Select a stock', '데이터 품질': 'Data quality', '상세 보기': 'View details',
  '시장 데이터 조회 중': 'Loading market data', 'KOSPI 지수와 SPY 시세를 조회합니다.': 'Fetching the KOSPI index and SPY quote.',
  '당일 거래정지 종목 · 조회 중': 'Today’s trading halts · checking', '국내 KOSPI·KOSDAQ · KRX/NXT 정지 상태를 조회합니다.': 'Checking KRX/NXT trading halts for KOSPI and KOSDAQ stocks.',
  '조회 기준': 'Data notes', '오늘 조회한 국내 거래정지 상태입니다. 조회 시각과 정지 거래소는 상세에서 확인합니다.': 'Today’s Korean trading halt status. See details for the check time and exchange.',
  '저장된 프리셋': 'Saved presets', '전체 보기': 'View all', '최근 분석': 'Recent analyses', '유형': 'Type', '주기·구간': 'Timeframe · period',
  '결과': 'Result', '상태': 'Status', '실행 시간': 'Run time', '최근 분석 기록이 없습니다. 종목 분석을 실행하면 여기에 표시됩니다.': 'No recent analyses. Run a stock analysis to see it here.',
  '연구 · 참고용': 'Research · informational only', '자동주문, 매매 신호 또는 목표가격을 제공하지 않습니다.': 'No automated orders, trading signals, or price targets are provided.',
  '서비스 점검 중입니다': 'Service maintenance', '더 안정적인 서비스를 위해 점검을 진행하고 있습니다. 점검이 끝난 뒤 다시 이용해 주세요.': 'We are performing maintenance to improve reliability. Please try again later.',
  '확인': 'OK', 'SEARCH STOCK': 'SEARCH STOCK', '분석할 종목 검색': 'Search for a stock to analyze',
  '시장 선택 후 검색': 'Select a market', '시장과 거래소를 먼저 선택한 뒤 종목명, 코드 또는 티커로 검색하세요.': 'Choose a market and exchange before searching by name, code, or ticker.',
  '이 로컬 소스는 위 거래소의 종목 목록을 검색합니다. S&P 500·Nikkei·TOPIX·DAX 구성 종목 전용 목록은 아직 연결되어 있지 않습니다.': 'This local source searches the exchanges listed above. Dedicated constituent lists for the S&P 500, Nikkei, TOPIX, and DAX are not connected yet.',
  '먼저 시장을 선택해 주세요.': 'Select a market first.', '선택한 시장의 종목명, 코드 또는 티커를 입력해 주세요.': 'Enter a name, code, or ticker for the selected market.',
  '먼저 검색할 시장을 선택해 주세요.': 'Select a market to search first.', '선택한 시장의 검색어를 입력해 주세요.': 'Enter a search term for the selected market.',
  '먼저 검색할 시장을 선택해 주세요.': 'Select a market to search first.',
  '먼저 시장을 고른 뒤 해당 시장 안에서 종목명, 코드 또는 티커로 검색합니다.': 'Choose a market first, then search for a name, code, or ticker within it.',
  '현재 종목 목록은 KOSPI·KOSDAQ·NASDAQ·NYSE·NYSE American 기준입니다. S&P 500·Nikkei·TOPIX·DAX 구성 종목 전용 목록은 연결되어 있지 않습니다.': 'The available stock lists cover KOSPI, KOSDAQ, NASDAQ, NYSE, and NYSE American. Dedicated constituent lists for the S&P 500, Nikkei, TOPIX, and DAX are not connected.',
  '시장 구분 없이 국내·미국 종목을 종목명, 코드 또는 티커로 검색하세요.': 'Search Korean and U.S. stocks by name, code, or ticker.',
  '검색': 'Search', '검색 결과': 'Search results', '가A': 'Aa',
  '로그인': 'Sign in', '로그인 · 투자 길잡이': 'Sign in · Investment Compass', '가입한 Google 계정으로 로그인하세요.': 'Sign in with your Google account.',
  '기존 회원 로그인': 'Existing member sign-in', '로그인하면 저장한 자료를 이어서 이용할 수 있습니다.': 'Sign in to continue with your saved data.',
  'Google 로그인 연결 준비 중입니다.': 'Preparing Google sign-in…',
  '가입·로그인으로': 'Back to sign in', '투자 길잡이 이용 안내': 'Investment Compass policies',
  '언어 선택 (Language)': 'Language', '한국어': '한국어', 'EN': 'EN',
  '쉬운 설명': 'Plain-language summary', '쉽게 말하면': 'In plain English',
  '이 설명은 화면의 숫자로 자동 작성됩니다. 투자 조언이 아닙니다.': 'This summary is generated from the values shown. It is not investment advice.',
  '필수 항목에 모두 동의합니다': 'I agree to all required items', '만 19세 이상입니다': 'I am at least 19 years old',
  '서비스 이용약관 동의': 'I agree to the Terms of Service', '개인정보 수집·이용 동의': 'I agree to the collection and use of personal information',
  '일본 서버의 국외 처리 동의': 'I agree to overseas processing on servers in Japan', '기능 이용 통계 수집 동의': 'I agree to usage analytics (optional)',
  '전문 보기': 'Read full policy', '자세히': 'Details', '동의하고 계속': 'Agree and continue',
  '필수 항목에 동의하면 Google 인증으로 진행합니다.': 'Agree to the required items to continue with Google.',
  '로그인으로 돌아가기': 'Back to sign in', '아직 계정이 없으신가요?': 'New here?', '이미 회원이신가요?': 'Already have an account?',
  '회원가입': 'Create account', '로그아웃': 'Sign out', '다시 시도': 'Try again', '분석 화면으로 이동 →': 'Go to analysis →',
  '가입한 계정으로 저장한 자료를 이어서 이용하세요.': 'Sign in to continue with your saved account data.',
  '이용약관': 'Terms of Service', '개인정보 처리방침': 'Privacy Policy', '개인정보 문의': 'Privacy questions',
  '서비스 이용약관': 'Terms of Service', '문서 선택': 'Choose a document', '국외 처리 안내': 'International data processing',
  '공식 정책 문서는 현재 한국어로 제공됩니다.': 'The official policy documents are currently available in Korean.',
  '← 가입·로그인으로': '← Back to sign-in',
  'PRD와 현재 구현을 기준으로 작성한 문서입니다. 과거 백업 사본의 처리와 제공업체 계약 범위, 공개용 책임자 정보의 최종 확인은 운영 배포 전 점검 항목입니다.': 'This document reflects the PRD and current implementation. Review of historical backup handling, provider contract scope, and public contact details remains a pre-launch task.',
  '검색': 'Search', '분석할 종목을 입력해 주세요.': 'Enter a stock to analyze.', '종목을 찾고 있습니다.': 'Searching for stocks…',
  '다시 검색해 주세요.': 'Try searching again.', '종목을 선택해 주세요.': 'Please select a stock.',
  '시장 데이터 연결 실패': 'Could not connect to market data', '조회 중…': 'Loading…', '조회 실패': 'Failed to load',
  '자료 없음': 'No data available', '자료 제공 안내': 'Data availability', '다시 조회': 'Try again', '국가별 조회': 'Load by country',
  '한국어': '한국어', '영어': 'English', '영문': 'English', '한글': 'Korean',
  '수출': 'Exports', '수입': 'Imports', '전체': 'All', '월': 'Month', '품목': 'Category', '국가': 'Country',
  '검색 결과가 없습니다.': 'No results found.', '필터 초기화': 'Clear filters', '상세': 'Details', '이전': 'Previous', '다음': 'Next',
  '페이지': 'Page', '종목 분석 ↗': 'Analyze stock ↗', '재무 상태 ↗': 'Financial health ↗', '사업 근거 ↗': 'Business source ↗',
  '관련 종목': 'Related stocks', '관련 기업 탐색': 'Explore related companies', '관련 국내 종목': 'Related Korean stocks',
  '시장 흐름': 'Market trends', '현재 위치': 'Breadcrumb', '통계 기준': 'Reporting period', '받아온 시각': 'Retrieved at',
  '월 단위 통계라 다음 달 자료가 공개되기 전까지 같은 값이 보입니다.': 'These monthly statistics remain unchanged until data for the next month is published.',
  '저장 재시도': 'Retry save', '다시 로그인': 'Sign in again', '다시 불러오기': 'Reload', '회원 탈퇴': 'Delete account',
  '탈퇴': 'Delete account', '취소': 'Cancel', '기록 저장': 'Save record', '저장': 'Save', '닫기': 'Close',
  '로그인 설정을 확인하고 있습니다.': 'Checking sign-in settings…', 'Google 계정 인증': 'Google account verification',
  '가입 약관 동의': 'Sign-up consent', '필수 수집 항목': 'Required information', '목적·기간': 'Purpose and retention',
  '동의 거부': 'Withdrawing consent', '해외 처리': 'International processing',
  '선택한 테마의 4개국 확인': 'Check four countries for this category', '전체 통계를 조회하고 있습니다…': 'Loading overall statistics…',
  '관세청 API 조회값': 'Korea Customs Service API data', '통계에서 종목으로': 'From trade data to stocks',
  '자료별로 관세청 통계를 조회하고 있습니다.': 'Loading Korea Customs Service statistics by data type.',
  '조회 중': 'Loading', '조회 전': 'Not loaded', '실제 값': 'Reported data', '회사': 'Company', '점수': 'Score',
  '안정성': 'Stability', '현금흐름': 'Cash flow', '수익성': 'Profitability', '성장성': 'Growth',
  '손실': 'Loss', '수익': 'Return', '기준일': 'As of', '기간': 'Period', '비교': 'Compare', '실행': 'Run', '초기화': 'Reset',
  '저장된 분석이 없습니다.': 'No saved analyses yet.', '저장된 항목이 없습니다.': 'No saved items yet.', '자료를 불러오는 중입니다.': 'Loading data…',
  '설명을 불러오는 중입니다.': 'Loading explanation…', '해당 자료가 없습니다.': 'No data is available.',
  '공식 사업 자료': 'Official company information', '직접 연관': 'Directly related', '공급망 연관': 'Supply-chain related',
  '제조·브랜드': 'Manufacturing · brand', '소재·부품': 'Materials · components',
  '모바일': 'Mobile', 'PC': 'Desktop', '가입하기': 'Create account', '비회원 이용 통계 선택': 'Guest analytics consent',
  '모든 알림을 확인했어요': 'You’re all caught up', '아직 도착한 알림이 없어요': 'No notifications yet',
  '패턴 검색이나 백테스트가 끝나면': 'When a pattern search or backtest is complete,', '여기에서 결과를 확인할 수 있어요.': 'you’ll see the results here.',
  '새 분석': 'New analysis', '최근 프리셋': 'Recent presets', '익명 이용 통계에 참여하시겠어요?': 'Would you like to contribute anonymous usage data?',
  '방문·화면 조회·기능 사용 횟수를 서비스 개선에 활용합니다. 이메일이나 브라우저에 저장한 개인 자료는 전송하지 않습니다. 참여하지 않아도 모든 비회원 기능을 이용할 수 있습니다.': 'We use visit, page-view, and feature-use counts to improve the service. We do not send your email or personal data saved in this browser. Guest features remain available if you decline.',
  '수집·보관 안내': 'What we collect and how long we keep it',
  '수집 항목: 무작위 방문 식별자, 기능·화면 이름, 종목 코드, 차트 주기, 기록 시각. 목적: 운영 현황 집계와 기능 개선. 방문 쿠키는 마지막 활동 후 30분, 기록은 90일 경과 후 매일 자동 삭제합니다. 일본 도쿄 Oracle 서버를 통해 한국 서울 Supabase DB에 저장합니다. 선택은 이 브라우저에 저장되며 아래 통계 설정에서 변경할 수 있습니다. 거절로 변경하면 현재 방문의 비회원 기록을 삭제합니다. 이전 방문 기록은 계정과 연결되지 않습니다. 문의: support@my-finance-supporter.kro.kr.': 'Collected: a random visit ID, feature and page names, stock codes, chart intervals, and event times. Purpose: service operations and improvement. The visit cookie expires after 30 minutes of inactivity; event records are deleted daily after 90 days. Data is routed through an Oracle server in Tokyo, Japan, to a Supabase database in Seoul, South Korea. Your choice is stored in this browser and can be changed in Usage settings. If you opt out, guest records from this visit are deleted. Earlier visits are not linked to your account. Contact: support@my-finance-supporter.kro.kr.',
  '통계 참여': 'Allow analytics', '참여하지 않음': 'Decline analytics', '비회원 통계 설정': 'Guest analytics settings',
  '서버의 TOSS_CLIENT_ID와 TOSS_CLIENT_SECRET 설정이 필요합니다.': 'Set TOSS_CLIENT_ID and TOSS_CLIENT_SECRET on the server.',
  '당일 거래정지 종목 · 일부 확인': 'Today’s trading halts · partial data', '확인 0건': '0 confirmed',
  '· 오늘 조회한 국내 거래정지 상태입니다. 조회 시각과 정지 거래소는 상세에서 확인합니다.': '· Today’s Korean trading halt status. See details for the check time and exchange.',
  '기본 패턴 · 일봉': 'Basic pattern · daily', '10주 상승 수렴': '10-week rising consolidation',
  '상승 흐름 속 가격 진폭이 좁아진 뒤 거래량과 함께 돌파하는 패턴': 'A breakout with higher volume after price swings narrow during an uptrend.',
  '50봉 · 예시 차트': '50 bars · sample chart', '패턴 사용': 'Use pattern',
  '거래량 동반 돌파': 'Volume-backed breakout', '횡보 구간의 저항선을 넘으며 거래량이 1.5배 이상 증가하는 패턴': 'A move above range resistance with volume rising by at least 1.5×.',
  '40봉 · 예시 차트': '40 bars · sample chart', '하락 쐐기 패턴': 'Falling wedge',
  '고점과 저점이 낮아지면서 가격 진폭이 좁아지는 패턴': 'A pattern where highs and lows move lower while price swings narrow.',
  '60봉 · 예시 차트': '60 bars · sample chart', '© 2026 투자 길잡이.': '© 2026 Investment Compass.',
  '분석할 종목을 직접 선택하세요': 'Choose a stock to analyze',
  '종목명, 코드 또는 티커로 검색하면 해당 종목의 자료를 확인할 수 있습니다.': 'Search by name, code, or ticker to view data for that stock.',
  '검색어를 입력해 주세요.': 'Enter a search term.',
  '이 앱은 사용자가 선택한 종목의 데이터를 분석하며 특정 종목의 매수·매도를 추천하지 않습니다.': 'This app analyzes data for stocks you select and does not recommend buying or selling any stock.',
  '연간 공시 자료와 동종 업계 대비 재무 상태를 확인합니다.': 'Review annual filings and financial health relative to industry peers.',
  '기술적 분석': 'Technical analysis', '핵심 요약': 'Key summary', '평가 근거': 'Scoring details', '자료 기준': 'Data basis',
  '종목·주기·선택 구간·기술 도구와 색상을 한 번에 다시 불러옵니다.': 'Restore your stock, interval, selected range, technical tools, and colors together.',
  '기본·저장 프리셋': 'Built-in and saved presets', '프리셋 3': '3 presets', '패턴 검색 결과 0': '0 pattern search results',
  '기본 패턴': 'Built-in patterns', '바로 사용할 수 있는 3가지 패턴': 'Three patterns ready to use',
  '패턴 모양을 설명하는 예시 차트입니다. 패턴을 선택하면 유사 종목 검색에 사용할 수 있습니다.': 'Sample charts illustrate each pattern. Select one to search for similar stocks.',
  '내가 저장한 프리셋': 'My saved presets', '0개': '0 items', '저장된 프리셋이 없습니다.': 'No saved presets yet.',
  '종목 분석 화면에서 현재 구성을 프리셋으로 저장해 보세요.': 'Save your current setup as a preset from Stock analysis.', '종목 분석 시작': 'Start stock analysis',
  '최근 분석 기록': 'Recent analyses', '최근 실행한 차트 분석, 패턴 검색, 백테스트를 다시 이어서 볼 수 있습니다.': 'Pick up where you left off with recent chart analyses, pattern searches, and backtests.',
  '차트 분석': 'Chart analysis', '표시할 최근 분석이 없습니다.': 'No recent analyses to show.',
  '종목 분석이나 패턴 검색을 실행하면 자동으로 기록됩니다.': 'Stock analyses and pattern searches are saved here automatically.',
  '화면의 읽기 편한 정도와 분석에 사용하는 기본값을 따로 관리하세요.': 'Manage display preferences separately from analysis defaults.',
  '화면·글씨': 'Display · text', '분석 기준': 'Analysis defaults', '백테스트 비용': 'Backtest costs', '화면 보기': 'Display settings',
  '매달 발표되는 무역 흐름을 살펴보고, 관련 테마와 종목을 찾아보세요.': 'Explore monthly trade trends, related themes, and stocks.',
  '조회 월': 'Reporting month', '수출입 요약': 'Trade summary', '품목·국가': 'Categories · countries',
  '월별·품목별·국가별 통계는 제공 시점이 달라 일부 자료가 아직 모두 나오지 않았을 수 있습니다. 자료 없음은 0이 아니며, 이전 월을 선택해 확인할 수 있습니다. 연결 오류는 조회 실패로 표시합니다.': 'Monthly, category, and country data may be published at different times. Missing data is not zero; select an earlier month to check. Connection errors are shown as failed requests.',
  '전체 수출입': 'Total trade', '연결·응답 오류': 'Connection or response error', '품목별 통계': 'By category',
  '국가별 통계 · 반도체': 'By country · semiconductors', '수출액': 'Exports', '억 달러': 'USD 100M', '전년 동월 대비': 'Year over year',
  '수입액': 'Imports', '무역수지': 'Trade balance', '수출 − 수입': 'Exports − imports', '자료 확인 중': 'Checking data',
  '교역 규모': 'Trade volume', '수출 + 수입': 'Exports + imports', '월간 전체 합계': 'Monthly total',
  '최근 6개월 수출입 흐름': 'Trade trends over the past six months', '수출입 API 인증 설정을 확인해 주세요.': 'Check the trade API credentials.',
  '단위: 억 달러 · 월간 전체 합계': 'Unit: USD 100M · monthly total', '품목별 통계를 확인하고': 'Review category statistics and',
  '관련 기업을 살펴보세요.': 'explore related companies.', '품목의 수출 증가와 기업의 실적은 다를 수 있어요.': 'Higher exports for a category do not necessarily mean stronger results for every related company.',
  '테마를 선택한 뒤, 각 기업의 사업과 매출 구성을 함께 확인해 보세요.': 'Select a theme, then review each company’s business and revenue mix.',
  '품목별 테마 탐색': 'Explore themes by category', '품목을 선택하면 관련 국내 상장 종목과 연결 이유를 보여드립니다.': 'Select a category to see related Korean-listed stocks and why they are connected.',
  '전체 수출 비중순': 'Sorted by share of total exports', '반도체': 'Semiconductors', '자동차': 'Automobiles', '화장품': 'Cosmetics',
  '조선': 'Shipbuilding', '이차전지': 'Batteries', '석유화학': 'Petrochemicals',
  '전자집적회로 · HS 8542': 'Electronic integrated circuits · HS 8542', '승용차 등 사람 수송용 자동차 · HS 8703': 'Passenger cars and other vehicles for transporting people · HS 8703',
  '미용·메이크업·피부관리 제품 · HS 3304': 'Beauty, makeup, and skincare products · HS 3304', '여객선·화물선 등 수송용 선박 · HS 8901': 'Passenger and cargo vessels · HS 8901',
  '리튬이온 축전지 · HS 850760': 'Lithium-ion accumulators · HS 850760', '에틸렌·프로필렌 중합체(일차제품) · HS 3901 + 3902': 'Polymers of ethylene and propylene (primary forms) · HS 3901 + 3902',
  '대한민국 전체 수출액 기준 · 표시된 6개 테마 외 품목도 포함': 'Based on total Korean exports · includes categories beyond these six themes',
  '2026년 9월 · 전자집적회로 · HS 8542 · 수출 기준': 'September 2026 · electronic integrated circuits · HS 8542 · exports',
  '품목 수출액': 'Category exports', '전체 수출에서 비중': 'Share of total exports', '통계 범위': 'Statistical scope',
  '선택한 HS코드 하위 품목을 합산합니다. 총계 행은 중복 합산하지 않습니다. 테마·기업 연결은 사업 연관성에 따라 분류합니다.': 'This sums subcategories under the selected HS code without double-counting total rows. Themes and companies are grouped by business relevance.',
  '주요 4개국 수출 비교': 'Exports to four key markets', '다시 확인': 'Check again', '미국': 'United States', '중국': 'China', '베트남': 'Vietnam', '일본': 'Japan',
  '선택한 4개국 비교입니다. 전체 국가 순위가 아니며, 자료가 없는 경우 0으로 처리하지 않습니다.': 'Compares the four selected markets; this is not a ranking of all countries. Missing data is not treated as zero.',
  '기업별 수출액 아님': 'Not company-level exports', '장비': 'Equipment', '관련 기업명·종목코드·사업 검색': 'Search related companies by name, ticker, or business',
  '연결 유형을 번갈아 표시 · 추천 순위 아님': 'Alternates connection types · not a recommendation ranking',
  '메모리·시스템 반도체 제조': 'Memory and system semiconductor manufacturing', '반도체 공정용 고순도 화학 소재': 'High-purity chemicals for semiconductor processes',
  '솔브레인': 'Soulbrain', '한미반도체': 'Hanmi Semiconductor', 'SK하이닉스': 'SK hynix', '주성엔지니어링': 'Jusung Engineering', 'DB하이텍': 'DB HiTek',
  '반도체 후공정 본딩 장비': 'Back-end semiconductor bonding equipment', 'DRAM·NAND 등 메모리 반도체 제조': 'DRAM, NAND, and other memory chips',
  '반도체 전공정 증착 장비': 'Front-end semiconductor deposition equipment', '시스템 반도체 파운드리 제조': 'System semiconductor foundry',
  '7개 중 1–6개': '1–6 of 7', '공식 사업 자료를 바탕으로 연결 유형을 분류했습니다. 공급망·인접 산업은 해당 HS 품목 자체와 구분하며, 이 목록은 전체 기업을 망라하지 않습니다.': 'Connection types are classified from official company information. Supply-chain and adjacent industries are distinct from the HS category itself; this list is not exhaustive.',
  '출처: 관세청 수출입총괄 / 품목별 수출입실적 · 금액 단위: 미화 달러': 'Source: Korea Customs Service trade totals and category statistics · amounts in U.S. dollars',
  '조회 시각: 조회 전 (한국 시간) · 서버 캐시 최대 6시간 · 월초 발표 잠정치와 다를 수 있습니다.': 'Checked: not yet loaded (Korea time) · server cache up to 6 hours · early-month figures may be preliminary.',
  '품목 범위는 HS코드 기준이며, 월간 발표의 산업 분류와 다를 수 있습니다.': 'Categories follow HS codes and may differ from industry classifications in monthly releases.',
  '공식 통계 API 안내 ↗': 'Official statistics API ↗', '품목별 테마': 'Themes by category',
  '처음에는 화면 크기에 맞춰 표시합니다. 모바일 또는 PC를 선택하면 이 브라우저에서 유지됩니다.': 'The layout initially follows your screen size. Your Mobile or Desktop choice is saved in this browser.',
  '크기를 선택하고 미리보기를 확인한 뒤 적용하세요.': 'Choose a size, check the preview, then apply it.',
  '작게': 'Small', '기본': 'Default', '기본값': 'Default', '크게': 'Large', '아주 크게': 'Extra large', '최대': 'Largest',
  '종목과 분석 결과를 편하게 읽어요.': 'Read stocks and analysis results more comfortably.',
  '작은 글씨가 불편하다면': 'If small text is hard to read,', '‘아주 크게’ 또는 ‘최대’': 'try Extra large or Largest', '를 선택해 보세요.': 'for larger text.',
  '기본 크기로 되돌리기': 'Restore default size', '현재 브라우저에 저장됩니다. 로그인 여부와 관계없이 이 브라우저에서 유지됩니다.': 'Saved in this browser, whether or not you are signed in.',
  '적용 미리보기': 'Preview', '기본 · 18px': 'Default · 18px', '삼성전자': 'Samsung Electronics',
  '005930 · KOSPI · 설명용 예시': '005930 · KOSPI · illustrative example', '━ 종가 · 09.01 – 09.29': '━ Close · Sep 1 – Sep 29',
  '선택 구간 해석': 'Selected period summary', '가격이 오르며 이동평균선 위에서 움직인 예시 구간입니다. 이후 수익을 보장하지 않습니다.': 'An example period where price rose above its moving average. This does not guarantee future returns.',
  '분석 메모': 'Analysis notes', '유사한 과거 패턴 찾기': 'Find similar historical patterns',
  '본문·표·메뉴·입력칸·버튼·도움말에 함께 적용됩니다. 넓어진 차트와 표는 좌우로 이동해 볼 수 있습니다.': 'Applies to text, tables, menus, fields, buttons, and help. Wider charts and tables can be scrolled horizontally.',
  '유사도 기본 중요도': 'Default similarity weights', '각 항목을 0~10으로 조절합니다. 합계와 관계없이 자동 환산하며, 0은 비교에서 제외합니다.': 'Set each item from 0 to 10. Values are normalized automatically; 0 excludes an item from comparison.',
  '가격 움직임': 'Price movement', '선택 기간의 상승·하락 흐름 비교': 'Compare rises and falls over the selected period',
  '거래량 흐름': 'Volume trend', '거래량이 늘고 줄어드는 모습 비교': 'Compare how volume rises and falls',
  '가격 변동 정도': 'Price volatility', '가격의 흔들림과 변동폭 비교': 'Compare price swings and ranges',
  '이동평균선 상태': 'Moving averages', '가격과 이동평균선의 관계 비교': 'Compare price with moving averages',
  '입력 합계 (자동 환산)': 'Input total (normalized automatically)', '분석 기준 기본값 불러오기': 'Load default analysis settings',
  '결과 계산에서 차감할 수수료와 체결 비용의 기본값입니다.': 'Default commission and execution costs deducted from results.',
  '수수료': 'Commission', '왕복 거래 비용': 'Round-trip cost', '슬리피지': 'Slippage',
  '체결 가격의 불확실성에 따른 비용': 'Cost from uncertainty in execution price', '비용 기본값 불러오기': 'Load default costs', '분석 설정 저장': 'Save analysis settings',
  '내 차트 연구를 한곳에서': 'Your chart research, all in one place',
  '로그인 후 관심 종목, 저장한 패턴과 분석 기록을 관리하세요.': 'Sign in to manage your watchlist, saved patterns, and analysis history.',
  '분석 홈으로': 'Back to analysis home',
  '홈으로': 'Home', '당일 거래정지 종목': 'Today’s trading halts', '국내 KOSPI·KOSDAQ · 제공되는 주식 목록 기준': 'Korean KOSPI and KOSDAQ · based on the stock list provided',
  '대한민국 수출입 ·': 'Korea Trade · ', '반도체 ↗': 'Semiconductors ↗', '자동차 ↗': 'Automobiles ↗', '화장품 ↗': 'Cosmetics ↗',
  '→ 관련 종목': '→ Related stocks', '출처 ↗': 'Source ↗', '← 이전': '← Previous', '다음 →': 'Next →',
  'KRX 또는 NXT에서 거래정지로 표시된 종목입니다. 오늘 새로 정지된 종목만을 뜻하지 않습니다.': 'Stocks marked as halted on KRX or NXT; this may include halts that began before today.',
  'KIND 공식 목록 ↗': 'Official KIND list ↗', '확인된 거래정지 종목이 없습니다. 미확인 자료가 있어 전체 0건으로 확정할 수 없습니다.': 'No confirmed trading halts. Some data is unverified, so a total of zero cannot be confirmed.',
  '미확인 자료': 'Unverified data', '시장 목록 실패': 'market list failed', '공식 사유 확인': 'Official reason confirmed',
  '전체': 'All', '최근': 'Recent', '이전': 'Previous', '다음': 'Next', '초': 'sec', '분': 'min', '시간': 'time',
  '로그인 후 이용할 수 있습니다.': 'Sign in to use this feature.', '회원 전용': 'Members only', '자료 없음': 'No data',
  '매수': 'Buy', '매도': 'Sell', '상승': 'Up', '하락': 'Down', '횡보': 'Sideways', '종목 수': 'Stocks',
  '보유 종목': 'Holdings', '현금': 'Cash', '총자산': 'Total assets', '관심 종목 목록': 'Watchlist',
  '이용 기록': 'Usage history', '계정 자료': 'Account data', '내 계정': 'My account',
  '회원 자료를 불러오고 있습니다.': 'Loading account data…', '로그인이 필요합니다.': 'Sign-in required.',
  '저장된 데이터가 없습니다.': 'No saved data yet.', '목록을 불러오는 중입니다.': 'Loading the list…',
  '아직 저장한 종목이 없습니다.': 'Your watchlist is empty.', '관심 종목을 추가해 보세요.': 'Add a stock to your watchlist.',
  '패턴 분석': 'Pattern analysis', '저장한 분석': 'Saved analyses', '저장 날짜': 'Saved on', '메모': 'Notes'
};

import workspaceEnglish from './workspace-en.js';
Object.assign(translations,extraTranslations,workspaceEnglish);
const attributes = ['aria-label', 'title', 'placeholder', 'alt'];
const koreanHeadings = {
  'FINANCIAL HEALTH':'재무 상태','PATTERN SEARCH':'패턴 검색','THEME PATTERN RESEARCH':'과거 패턴 검증',
  'SAVED LIBRARY':'저장한 분석','RECENT ACTIVITY':'최근 기록','PREFERENCES':'설정','STOCK SEARCH':'종목 검색',
  'KOREA TRADE EXPLORER':'대한민국 수출입','MY PORTFOLIO':'나의 포트폴리오','MY PAGE':'마이페이지',
  'Easy 모드':'쉬운 모드','In plain English':'쉽게 말하면',
  'STOCK ANALYSIS':'종목 분석','ANALYSIS DETAILS':'분석 상세','ANALYSIS JOURNAL':'분석 기록',
  'CHART TOOLS':'차트 도구','DATA HEALTH':'데이터 품질','MY PATTERNS':'나의 패턴','MY RESEARCH':'나의 분석',
  'PORTFOLIO HISTORY':'포트폴리오 변화','SAVED ANALYSIS':'저장한 분석','SAVED PRESETS':'저장한 프리셋',
  'SEARCH STOCK':'종목 검색','SERVICE NOTICE':'서비스 안내','START ANALYSIS':'분석 시작','WATCHLIST':'관심 종목',
};
export const localizedValue=(value,lang='ko')=>lang==='en'?translateValue(value):(koreanHeadings[String(value).trim()]||value);
const textOriginal = new WeakMap();
const attrOriginal = new WeakMap();
const getStored = () => {
  try {
    const requested = new URLSearchParams(location.search).get('lang');
    if (requested === 'ko' || requested === 'en') return requested;
    return localStorage.getItem('mpl-lang') === 'en' ? 'en' : 'ko';
  } catch { return 'ko'; }
};
let language = getStored();

function translateValue(value) {
  const key = String(value).replace(/\s+/g, ' ').trim();
  if (translations[key]) return translations[key];
  const templates=[
    [/^구간 (상승|하락|보합) ([+\-]?[\d,.]+%)$/,m=>({상승:'Up',하락:'Down',보합:'Flat'})[m[1]]+' '+m[2]],
    [/^(.+) 관심 종목 (등록|해제)$/,m=>m[2]==='등록'?'Add '+m[1]+' to watchlist':'Remove '+m[1]+' from watchlist'],
    [/^(.+) · (일봉|주봉|월봉) · (\d+)봉$/,m=>[translateValue(m[1]),translateValue(m[2]),m[3]+' bars'].join(' · ')],
    [/^(\d+)개 관찰$/,m=>m[1]+' observations'],
    [/^(.+) 중요도$/,m=>translateValue(m[1])+' weight'],
    [/^보관 자료 · 관세청 (\d+)년 (\d+)월$/,m=>'Customs archive · '+m[1]+'-'+m[2]],

    [/^기준일 ([\d.]+) · (지수 종가|ETF 가격)$/,m=>`As of ${m[1]} · ${m[2]==='지수 종가'?'index close':'ETF price'}`],
    [/^(\d{1,2})월$/,m=>new Intl.DateTimeFormat('en-US',{month:'short'}).format(new Date(2026,Number(m[1])-1,1))],
    [/^([\d,.]+)억 달러$/,m=>`USD ${(Number(m[1].replaceAll(',',''))/10).toFixed(2)}B`],
    [/^([\d,.]+)(만|억)$/,m=>new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:1}).format(Number(m[1].replaceAll(',',''))*(m[2]==='만'?10000:100000000))],
    [/^([+-]?[\d,.]+)\s*원$/,m=>`${m[1]} KRW`],
    [/^([\d.: ]+) 갱신$/,m=>`Updated ${m[1]}`],
    [/^시장 데이터 기준 ([\d.]+) · 수정주가$/,m=>`Market data as of ${m[1]} · adjusted prices`],
    [/^(\d+)봉 선택$/,m=>`${m[1]} bars selected`],
    [/^(\d+)봉$/,m=>`${m[1]} bars`],
    [/^최근 (\d+)봉$/,m=>`Last ${m[1]} bars`],
    [/^(\d+)점 이상$/,m=>`${m[1]} points or higher`],
    [/^구간 ([+-]?[\d.]+%)$/,m=>`Period ${m[1]}`],
    [/^연환산 변동성 ([\d.]+%)$/,m=>`Annualized volatility ${m[1]}`],
    [/^일봉 · (.+) · 전체 기간$/,m=>`Daily · ${m[1]} · full history`],
    [/^LATEST CHECK · 일봉 기준$/,()=>`LATEST CHECK · daily bars`],
    [/^([\d.]+) – ([\d.]+) · (\d+)봉$/,m=>`${m[1]} – ${m[2]} · ${m[3]} bars`],
    [/^(.+) · 일봉 · (\d+)봉$/,m=>`${translateValue(m[1])} · daily · ${m[2]} bars`],
    [/^(.+) · (\d+)봉 · (.+)$/,m=>`${translateValue(m[1])} · ${m[2]} bars · ${m[3]}`],
    [/^(\d+)일 평균 (.+) 원$/,m=>`${m[1]}-day average ${m[2]} KRW`],
    [/^MACD − 신호선 · 직전 (.+)$/,m=>`MACD − signal · previous ${m[1]}`],
    [/^(\d+)일 전보다 ([\d.]+)% (확대|축소)$/,m=>`${m[2]}% ${m[3]==='확대'?'wider':'narrower'} than ${m[1]} days earlier`],
    [/^전년 대비 ([+-]?[\d.]+%)$/,m=>`Year over year ${m[1]}`],
    [/^반도체 수출 ([+-]?[\d.]+%)$/,m=>`Semiconductor exports ${m[1]}`],
    [/^실제 값 · 관세청 (\d{4})년 (\d+)월$/,m=>`Reported trade data · ${m[1]}-${m[2].padStart(2,'0')}`],
    [/^선택 구간: (.+) ·$/,m=>`Selected period: ${m[1]} ·`],
    [/^일봉 · (\d+)봉 · (.+)$/,m=>`Daily · ${m[1]} bars · ${m[2]}`],
    [/^(\d+)번째 봉 · 가격·지표 값 확인$/,m=>`Bar ${m[1]} · inspect price and indicators`],
    [/^조회한 시세 · 조회 기준 (.+)$/,m=>`Retrieved prices · fetched ${m[1]}`],
    [/^(.+) · 일봉 (\d+)봉$/,m=>`${m[1]} · daily ${m[2]} bars`],
    [/^전체 · (\d+)종목$/,m=>`All · ${m[1]} stocks`],
    [/^당일 거래정지 종목 (\d+)개$/,m=>`Today's trading halts: ${m[1]}`],
    [/^당일 거래정지 종목 (\d+)$/,m=>`Today's trading halts: ${m[1]}`],
    [/^KOSPI·KOSDAQ · (.+) 조회$/,m=>`KOSPI · KOSDAQ · checked ${m[1]}`],
    [/^(\d{4}) 사업연도 · 연간 공시 기준$/,m=>`FY ${m[1]} · annual filing`],
    [/^(\d{4}) 사업연도$/,m=>`FY ${m[1]}`],
    [/^연간$/,()=>`Annual`],
    [/^내 수치 ([+-]?[\d.]+%) → ([\d.]+)점$/,m=>`This company ${m[1]} → ${m[2]} points`],
    [/^(?:[+-]?[\d.]+% → [\d.]+점)(?: \/ [+-]?[\d.]+% → [\d.]+점)*$/,m=>m[0].replaceAll('점',' points')],
    [/^모델: (.+)$/,m=>`Model: ${m[1]}`],
    [/^(\d+)개 표시 \/ (\d+)개 점수 미달 \/ (\d+)개 조회 실패·자료 부족 \/ (\d+)개 미조회$/,m=>`${m[1]} shown / ${m[2]} below threshold / ${m[3]} failed or insufficient / ${m[4]} not checked`],
    [/^(.+) · 검색 대상 (\d+)개 · 비교 완료 (\d+)개 · 기준 통과 (\d+)개 · 유사도 기준 미달 (\d+)개$/,m=>`${translateValue(m[1])} · ${m[2]} targets · ${m[3]} compared · ${m[4]} passed · ${m[5]} below threshold`],
    [/^조회 오류 (\d+)개 · 자료 부족·시세 오류 (\d+)개 · 미조회 (\d+)개$/,m=>`Request errors ${m[1]} · insufficient or invalid data ${m[2]} · not checked ${m[3]}`],
    [/^(.+) · 검색 대상 (\d+)종목 · 전체 목록 확인$/,m=>`${translateValue(m[1])} · ${m[2]} stocks · complete universe verified`],
    [/^최소 유사도 (\d+)점$/,m=>`Minimum similarity ${m[1]}`],
    [/^([\d.]+) \/ 100점$/,m=>`${m[1]} / 100`],
    [/^종합 유사도 ([\d.]+) \/ 100$/,m=>`Overall similarity ${m[1]} / 100`],
    [/^자료 마지막 봉 날짜 (.+) · 두 자료 동일$/,m=>`Last bar date ${m[1]} · matched across both datasets`],
    [/^(.+)의 닮은 정도가 ([\d.]+)점으로 가장 높아요\. (.+)는 ([\d.]+)점이에요\. 두 차트에서 차이도 함께 확인해 보세요\.$/,m=>`${translateValue(m[1])} has the highest similarity at ${m[2]} points. ${translateValue(m[3])} scores ${m[4]}. Review the differences between the two charts as well.`],
    [/^검색 당시 시가총액 상위 (\d+)개 · (.+) · 조회 (.+) · 공급자 기준일 미제공 · 시총 미확인 (\d+)개$/,m=>`Top ${m[1]} stocks by market cap at search time · retrieved ${m[3]} · source reference date unavailable · market cap unverified for ${m[4]} stocks`],
    [/^(.+) 추가됨$/,m=>`${translateValue(m[1])} added`],
    [/^(\d+)종목 확인 · (\d+)개 사례 · 조회 실패 (\d+)종목$/,m=>`${m[1]} ${m[1]==='1'?'stock':'stocks'} checked · ${m[2]} cases · ${m[3]} failed`],
    [/^실행 당시 대상 (\d+)종목 · 최소 닮은 정도 (\d+)점$/,m=>`${m[1]} stocks at execution · minimum similarity ${m[2]}`],
    [/^(.+)의 어느 과거 구간과 비교했나요\?$/,m=>`Which historical period of ${translateValue(m[1])} was compared?`],
    [/^(.+) ([\d.]+) ~ ([\d.]+)와 (.+) ([\d.]+) ~ ([\d.]+)의 동일 (\d+)봉을 비교했습니다\.$/,m=>`Compared ${m[7]} bars of ${translateValue(m[1])} (${m[2]}–${m[3]}) with ${translateValue(m[4])} (${m[5]}–${m[6]}).`],
    [/^과거 · (.+)$/,m=>`Historical · ${translateValue(m[1])}`],
    [/^(\d+)봉 뒤$/,m=>`After ${m[1]} bars`],
    [/^일봉 (\d+)개 뒤$/,m=>`After ${m[1]} daily bars`],
    [/^패턴 종료 종가 기준$/,()=>`From the pattern-ending close`],
    [/^왕복 비용 ([+-]?[\d.]+%) 차감 후$/,m=>`After round-trip costs of ${m[1]}`],
    [/^(\d+)개 종목 · 수익률 자료 부족 (\d+)건$/,m=>`${m[1]} stocks · ${m[2]} cases lack return data`],
    [/^(\d+) \/ (\d+)건 · 0% 미만$/,m=>`${m[1]} / ${m[2]} cases · below 0%`],
    [/^평균 수익률은 ([+-]?[\d.]+%)이고, (\d+)건 중 (\d+)건은 손실이었습니다\.$/,m=>`The average return was ${m[1]}; ${m[3]} of ${m[2]} cases ended in a loss.`],
    [/^([−+-]?[\d.]+%) (미만|이상)$/,m=>`${m[2]==='미만'?'Below':'At least'} ${m[1]}`],
    [/^(손실|보합|상승) (\d+)건$/,m=>`${{손실:'Loss',보합:'Flat',상승:'Gain'}[m[1]]}: ${m[2]} cases`],
    [/^(최저|최고) ([+-]?[\d.]+%)$/,m=>`${m[1]==='최저'?'Minimum':'Maximum'} ${m[2]}`],
    [/^비교 가능한 사례 (\d+) \/ (\d+)건 · (.+)$/,m=>`Comparable cases ${m[1]} / ${m[2]} · ${translateValue(m[3])}`],
    [/^비교에서 제외한 (\d+)건의 사유$/,m=>`Reasons for excluding ${m[1]} cases`],
    [/^(.+) · 이 패턴 뒤에 어떻게 됐을까\?$/,m=>`${translateValue(m[1])} · what followed this pattern?`],
    [/^(.+) · ([\d.]+)에 끝난 일봉 패턴 · 과거 사례$/,m=>`${translateValue(m[1])} · daily pattern ending ${m[2]} · historical case`],
    [/^([+-]?[\d.]+%) (하락|상승)$/,m=>`${m[1]} ${m[2]==='하락'?'decline':'gain'}`],
    [/^([\d.]+) 패턴 종료 종가 → ([\d.]+) 종가의 변화입니다\. (.+) · 왕복 비용 ([+-]?[\d.]+%)\.$/,m=>`Change from the pattern-ending close on ${m[1]} to the close on ${m[2]}. ${translateValue(m[3])} · round-trip costs ${m[4]}.`],
    [/^굵은 실선은 (.+)의 선택한 사례입니다\. 5봉·20봉은 일봉 5개·20개 뒤를 뜻합니다\.$/,m=>`The bold line is the selected case for ${translateValue(m[1])}. Five and twenty bars mean five and twenty daily trading bars later.`],
    [/^이 패턴이 끝난 뒤 (\d+)봉 수익률$/,m=>`${m[1]}-bar return after this pattern ends`],
    [/^왕복 비용 ([+-]?[\d.]+%)$/,m=>`Round-trip costs ${m[1]}`],
    [/^관측: (.+)$/,m=>`Observed: ${m[1]}`],
    [/^사례 더 보기 \((\d+) \/ (\d+)개\)$/,m=>`More cases (${m[1]} / ${m[2]})`],
    [/^비중 ([\d.]+%)$/,m=>`Weight ${m[1]}`],
    [/^종합점수에 ([\d.]+)점 기여$/,m=>`Contributes ${m[1]} points to the total`],
    [/^([\d.]+)점$/,m=>`${m[1]} points`],
    [/^고정 기준 평가 · 비중 ([\d.]+%)$/,m=>`Fixed criteria · weight ${m[1]}`],
    [/^([\d]+)개 기업\(대상 포함\)의 실제 자료로 계산한 시안 모델입니다\.$/,m=>`A model calculated from reported data for ${m[1]} companies, including this company.`],
    [/^(.+) · ([\d.]+)점$/,m=>`${translateValue(m[1])} · ${m[2]} points`],
    [/^내 수치 ([+-]?[\d.]+%) · 타 기업 중앙값 ([+-]?[\d.]+%)$/,m=>`This company ${m[1]} · peer median ${m[2]}`],
    [/^첫 종가에서 마지막 종가까지 ([\d.]+)% (내렸어요|올랐어요)\. 최근 (\d+)봉의 평균 거래량은 앞선 (\d+)봉보다 ([\d.]+)% (적어요|많아요)\.$/,m=>`Price ${m[2]==='내렸어요'?'fell':'rose'} ${m[1]}% from the first close to the last. Average volume over the last ${m[3]} bars was ${m[5]}% ${m[6]==='적어요'?'lower':'higher'} than in the preceding ${m[4]} bars.`],
    [/^가격 모양 ([\d.]+%) \/ 거래량 흐름 ([\d.]+%) \/ 변동폭 ([\d.]+%) \/ 이동평균선 상태 ([\d.]+%)$/,m=>`Price shape ${m[1]} / volume ${m[2]} / volatility ${m[3]} / moving averages ${m[4]}`],
    [/^왕복 비용: 수수료 ([\d.]+%) × 2 \+ 슬리피지 ([\d.]+%) × 2 = ([\d.]+%)$/,m=>`Round-trip cost: fee ${m[1]} × 2 + slippage ${m[2]} × 2 = ${m[3]}`],
    [/^조회 시각: (.+) \(한국 시간\) · 서버 캐시 최대 6시간 · 월초 발표 잠정치와 다를 수 있습니다\.$/,m=>`Retrieved ${translateValue(m[1])} KST · cached for up to six hours · may differ from preliminary figures released early in the month.`],
    [/^(\d{4})\. (\d+)\. (\d+)\. (오전|오후) (\d+):(\d+):(\d+)(?: KST| \(한국 시간\))?$/,m=>`${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')} ${String(Number(m[5])%12+(m[4]==='오후'?12:0)).padStart(2,'0')}:${m[6]}:${m[7]} KST`],
  ];
  for(const [pattern,format] of templates){const match=key.match(pattern);if(match)return format(match);}
  let match = key.match(/^(\d{4})년\s*(\d{1,2})월(?:\s*\(월 단위\))?$/);
  if (match) return `${new Intl.DateTimeFormat('en-US', { month: 'long' }).format(new Date(Number(match[1]), Number(match[2]) - 1, 1))} ${match[1]}${key.includes('월 단위') ? ' (monthly)' : ''}`;
  match = key.match(/^대한민국 수출입\s*·\s*(\d{4})년\s*(\d{1,2})월$/);
  if (match) return `Korea Trade · ${new Intl.DateTimeFormat('en-US', { month: 'long' }).format(new Date(Number(match[1]), Number(match[2]) - 1, 1))} ${match[1]}`;
  match = key.match(/^대한민국 수출입 · (January|February|March|April|May|June|July|August|September|October|November|December) (\d{4})$/);
  if (match) return `Korea Trade · ${match[1]} ${match[2]}`;
  match = key.match(/^(\d+)\s*\/\s*(\d+)개 테마 자료 있음$/);
  if (match) return `${match[1]} of ${match[2]} themes available`;
  match = key.match(/^(\d+)\s*\/\s*(\d+)개국 자료 있음$/);
  if (match) return `${match[1]} of ${match[2]} countries available`;
  match = key.match(/^(\d{4}-\d{2}-\d{2}) · (.+ 조회) · 상태 확인 (\d+) \/ (\d+)종목$/);
  if (match) return `${match[1]} · ${match[2].replace('조회', 'checked')} · ${match[3]} / ${match[4]} stocks confirmed`;
  match = key.match(/^(\d+)건$/);
  if (match) return `${match[1]} records`;
  match = key.match(/^(\d+)개$/);
  if (match) return `${match[1]} items`;
  match = key.match(/^(\d+)종목$/);
  if (match) return `${match[1]} stocks`;
  match = key.match(/^KOSPI·KOSDAQ · (.+ 조회) · 미확인 자료 있음$/);
  if (match) return `KOSPI · KOSDAQ · ${match[1].replace('조회', 'checked')} · some data unverified`;
  match = key.match(/^당일 거래정지 종목 (\d+)개 · (.+)$/);
  if (match) return `Today’s trading halts: ${match[1]} · ${match[2].replace('일부 확인', 'partially verified').replace('전체 확인', 'fully verified')}`;
  match = key.match(/^공식 사유 확인 (\d+) \/ (\d+)종목 ·?$/);
  if (match) return `Official reasons confirmed: ${match[1]} / ${match[2]} stocks`;
  match = key.match(/^미확인 자료 · (\d+)종목 \/ (\d+)시장 목록 실패$/);
  if (match) return `Unverified data · ${match[1]} stocks / ${match[2]} market lists failed`;
  match = key.match(/^· (\d{1,2})\. (\d{1,2})\. (\d{2}:\d{2}) 조회$/);
  if (match) return `· checked ${match[1]}/${match[2]} at ${match[3]} KST`;
  match = key.match(/^(KOSPI|KOSDAQ) · 서버의 TOSS_CLIENT_ID와 TOSS_CLIENT_SECRET 설정이 필요합니다\.$/);
  if (match) return `${match[1]} · Set TOSS_CLIENT_ID and TOSS_CLIENT_SECRET on the server.`;
  match = key.match(/^([+-]?[\d,]+)원(?:\s*\(([^)]+)\))?$/);
  if (match) return `${match[1]} KRW${match[2] ? ` (${match[2]})` : ''}`;
  match = key.match(/^버전 (\d{4}-\d{2}-\d{2}(?:\.\d+)?) · 작성·적용 기준일 (\d{4}-\d{2}-\d{2})$/);
  if (match) return `Version ${match[1]} · effective ${match[2]}`;
  if(key.includes(' · '))return key.split(' · ').map(part=>translateValue(part)).join(' · ');
  return value;
}

function translateNode(node) {
  if (node.nodeType === Node.TEXT_NODE) {
    if(node.parentElement?.closest('[data-locale]'))return;
    if (!textOriginal.has(node)) textOriginal.set(node, node.nodeValue);
    const original = textOriginal.get(node);
    const translated = localizedValue(original,language);
    if (node.nodeValue !== translated) node.nodeValue = translated;
    return;
  }
  if (node.nodeType !== Node.ELEMENT_NODE || ['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(node.tagName)) return;
  if(node.hasAttribute('data-locale')){
    node.hidden=node.getAttribute('data-locale')!==language;
    return;
  }
  for (const attr of attributes) if (node.hasAttribute(attr)) {
    let originalAttrs = attrOriginal.get(node);
    if (!originalAttrs) { originalAttrs = new Map(); attrOriginal.set(node, originalAttrs); }
    if (!originalAttrs.has(attr)) originalAttrs.set(attr, node.getAttribute(attr));
    const original = originalAttrs.get(attr);
    const translated = localizedValue(original,language);
    if (node.getAttribute(attr) !== translated) node.setAttribute(attr, translated);
  }
  for (const child of node.childNodes) translateNode(child);
}

export function setLanguage(value) {
  language = value === 'en' ? 'en' : 'ko';
  document.documentElement.lang = language;
  try { localStorage.setItem('mpl-lang', language); } catch { /* Keep this tab's selection. */ }
  const url=new URL(location.href);url.searchParams.set('lang',language);history.replaceState(history.state,'',`${url.pathname}${url.search}${url.hash}`);
  translateNode(document.documentElement);
  window.dispatchEvent(new CustomEvent('language-rendered', { detail: { lang: language } }));
}

export function getLanguage() { return language; }
export function t(value) { return localizedValue(value,language); }
export function coverage(root = document) {
  const missing = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const value = walker.currentNode.nodeValue.trim();
    if (value !== '한국어' && /[\uac00-\ud7a3]/.test(value) && !translations[value.replace(/\s+/g, ' ')]) missing.push(value);
  }
  return { translated: Object.keys(translations).length, missing: [...new Set(missing)] };
}

if (typeof document !== 'undefined') {
  const start = () => {
    // topbar.js resolves the persisted choice before this DOM-ready callback.
    if (document.documentElement.lang === 'en') language = 'en';
    setLanguage(language);
    const observer = new MutationObserver(records => {
      for (const record of records) {
        if (record.type === 'childList') for (const node of record.addedNodes) translateNode(node);
        else if (record.type === 'characterData') {
          const original = textOriginal.get(record.target);
          if (original !== undefined && record.target.nodeValue === localizedValue(original,language)) continue;
          if(record.target.parentElement?.closest('[data-locale]'))continue;
          textOriginal.set(record.target, record.target.nodeValue);
          translateNode(record.target);
        } else if (record.type === 'attributes') {
          const attr = record.attributeName;
          const previous = record.oldValue;
          if (!attributes.includes(attr)) continue;
          let originals = attrOriginal.get(record.target);
          if (!originals) { originals = new Map(); attrOriginal.set(record.target, originals); }
          const current = record.target.getAttribute(attr);
          if (originals.has(attr) && current === localizedValue(originals.get(attr),language)) continue;
          originals.set(attr, current ?? previous ?? '');
          const translated = localizedValue(originals.get(attr),language);
          if (current !== translated) record.target.setAttribute(attr, translated);
        }
      }
    });
    observer.observe(document.documentElement, { childList: true, subtree: true, characterData: true, characterDataOldValue: true, attributes: true, attributeOldValue: true, attributeFilter: attributes });
    window.addEventListener('language-change', event => setLanguage(event.detail?.lang));
    document.addEventListener('click', event => {
      const button = event.target.closest('[data-language-choice]');
      if (button) setLanguage(button.dataset.languageChoice);
    });
    window.MPLI18n = { setLanguage, getLanguage, t, coverage };
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true }); else start();
}
