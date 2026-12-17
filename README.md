# 투자 길잡이

**[투자 길잡이 열기](https://my-finance-supporter.kro.kr/)** · [종목 분석](https://my-finance-supporter.kro.kr/?reading=flow#stock-analysis) · [일·주·월봉 비교](https://my-finance-supporter.kro.kr/?reading=frames#stock-analysis)

종목의 가격 변화를 차트에서 살펴보고, 지표가 서로 다른 신호를 보낼 때 그 근거를 비교하는 웹앱입니다.

| 궁금한 점 | 살펴볼 화면 |
| --- | --- |
| 선택한 구간에서 가격이 얼마나 움직였나요? | 종합 해석에서 구간 등락률과 거래량을 확인하고 [최대 낙폭과 기준선](https://my-finance-supporter.kro.kr/?reading=risk#stock-analysis)을 비교합니다. |
| 추세와 매매 강도는 같은 방향인가요? | 이동평균선 4종, 볼린저밴드, 일목균형표, 거래량, [MACD](https://my-finance-supporter.kro.kr/?reading=macd#stock-analysis), [RSI](https://my-finance-supporter.kro.kr/?reading=rsi#stock-analysis)의 현재 값과 해석 근거를 확인합니다. |
| 과거에도 비슷한 움직임이 있었나요? | 차트 구간을 선택해 유사 패턴을 찾고 백테스트에서 결과를 비교합니다. |

종목별 재무 상태와 대한민국 수출입 통계도 살펴볼 수 있습니다. 분석 결과는 과거 자료를 바탕으로 하며 미래 수익을 보장하지 않습니다.

## 화면 미리보기

[![PC 화면에서 차트와 기술적 분석을 나란히 확인하는 모습](docs/screens/analysis.png)](https://my-finance-supporter.kro.kr/?reading=flow#stock-analysis)

[주기별 비교 화면](docs/screens/frames.png) · [모바일 RSI 해석 화면](docs/screens/mobile-rsi.png)

화면은 2026년 12월 17일 비회원으로 확인한 예시입니다. 가격과 지표 수치는 조회 시점 및 선택 구간에 따라 달라집니다.

## 로컬에서 살펴보기

Node.js 24 환경에서 저장소의 최상위 폴더를 연 뒤 다음 명령을 실행합니다.

```sh
npm run dev:live
```

브라우저에서 [로컬 종목 분석](http://127.0.0.1:4292/?reading=flow#stock-analysis)을 엽니다. 이 모드는 공개 시세와 재무 자료를 운영 서비스에서 조회합니다. 인터넷 연결이 필요하며 로그인과 저장을 포함한 쓰기 요청은 지원하지 않습니다. 종료할 때는 터미널에서 Ctrl+C를 누릅니다.

## 코드와 검증

| 파일 | 역할 |
| --- | --- |
| `signal-model.js`, `signal-panel.js` | 선택 구간의 지표 계산, 주기별 비교, 해석 문구 |
| `workspace.js`, `workspace-actions.js` | PC·모바일 분석 패널과 빠른 이동 |
| `pattern-model.js`, `backtest-model.js` | 유사 패턴 탐색과 과거 조건 검증 |
| `server.js`, `financial-provider.js` | HTTP API와 외부 재무 자료 조회 |
| `tests/` | Node.js 테스트와 별도 브라우저 검사 도구 |

`npm test`로 Node.js 테스트를 실행합니다. 운영 서버와 독립적으로 실행하는 경우 서버 프로세스에 필요한 환경 변수를 설정합니다. 항목은 `.env.example`을 참고하세요. 미국 SEC 조회에는 본인의 연락처를 포함한 `SEC_USER_AGENT`가 필요합니다. 키와 개인 연락처를 소스나 커밋에 넣지 마세요.

공개용 소스에는 운영 환경 설정, 회원 자료, 내부 백업과 운영자 전용 선물·옵션 보관 시세 및 해당 화면이 포함되지 않습니다. Pretendard의 이용 조건은 [폰트 라이선스](assets/fonts/Pretendard-LICENSE.txt)에서 확인할 수 있습니다.
