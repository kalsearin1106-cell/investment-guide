import { patternScore, weightKeys } from './pattern-model.js';

// Dated ETF equity snapshots; cash, funds and derivatives are excluded.
// These are disclosed candidate universes, not an exhaustive historical theme classification.
export const themePresets = [
  {
    "id": "semiconductor-kr",
    "name": "반도체 · 국내",
    "sourceName": "Kodex 반도체 ETF 구성 주식",
    "sourceUrl": "https://www.samsungfund.com/etf/product/view.do?id=2ETF07",
    "sourceDate": "2026-09-30",
    "stocks": [
      {
        "symbol": "005930",
        "name": "삼성전자",
        "market": "KOSPI"
      },
      {
        "symbol": "000660",
        "name": "SK하이닉스",
        "market": "KOSPI"
      },
      {
        "symbol": "042700",
        "name": "한미반도체",
        "market": "KOSPI"
      },
      {
        "symbol": "036930",
        "name": "주성엔지니어링",
        "market": "KOSDAQ"
      },
      {
        "symbol": "240810",
        "name": "원익IPS",
        "market": "KOSDAQ"
      },
      {
        "symbol": "000990",
        "name": "DB하이텍",
        "market": "KOSPI"
      },
      {
        "symbol": "039030",
        "name": "이오테크닉스",
        "market": "KOSDAQ"
      },
      {
        "symbol": "403870",
        "name": "HPSP",
        "market": "KOSDAQ"
      },
      {
        "symbol": "222800",
        "name": "심텍",
        "market": "KOSDAQ"
      },
      {
        "symbol": "058470",
        "name": "리노공업",
        "market": "KOSDAQ"
      },
      {
        "symbol": "440110",
        "name": "파두",
        "market": "KOSDAQ"
      },
      {
        "symbol": "319660",
        "name": "피에스케이",
        "market": "KOSDAQ"
      },
      {
        "symbol": "080220",
        "name": "제주반도체",
        "market": "KOSDAQ"
      },
      {
        "symbol": "084370",
        "name": "유진테크",
        "market": "KOSDAQ"
      },
      {
        "symbol": "067310",
        "name": "하나마이크론",
        "market": "KOSDAQ"
      },
      {
        "symbol": "095340",
        "name": "ISC",
        "market": "KOSDAQ"
      },
      {
        "symbol": "095610",
        "name": "테스",
        "market": "KOSDAQ"
      },
      {
        "symbol": "064760",
        "name": "티씨케이",
        "market": "KOSDAQ"
      },
      {
        "symbol": "131290",
        "name": "티에스이",
        "market": "KOSDAQ"
      },
      {
        "symbol": "031980",
        "name": "피에스케이홀딩스",
        "market": "KOSDAQ"
      },
      {
        "symbol": "131970",
        "name": "두산테스나",
        "market": "KOSDAQ"
      }
    ],
    "region": "kr",
    "category": "theme",
    "description": "반도체 제조·장비·소재 구성 주식",
    "sources": [
      {
        "name": "Kodex 반도체 ETF 구성 주식",
        "url": "https://www.samsungfund.com/etf/product/view.do?id=2ETF07",
        "date": "2026-09-30"
      }
    ],
    "filterNote": "공개 구성 주식 · 현금·ETF·파생상품 제외"
  },
  {
    "id": "semiconductor-us",
    "name": "반도체 · 미국 상장",
    "sourceName": "iShares SOXX 구성 주식",
    "sourceUrl": "https://www.ishares.com/us/products/239705/ishares-phlx-semiconductor-etf",
    "sourceDate": "2026-09-28",
    "stocks": [
      {
        "symbol": "INTC",
        "name": "INTEL CORPORATION",
        "market": "NASDAQ"
      },
      {
        "symbol": "AMD",
        "name": "ADVANCED MICRO DEVICES",
        "market": "NASDAQ"
      },
      {
        "symbol": "MU",
        "name": "MICRON TECHNOLOGY",
        "market": "NASDAQ"
      },
      {
        "symbol": "NVDA",
        "name": "NVIDIA",
        "market": "NASDAQ"
      },
      {
        "symbol": "AVGO",
        "name": "BROADCOM INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "MRVL",
        "name": "MARVELL TECHNOLOGY",
        "market": "NASDAQ"
      },
      {
        "symbol": "QCOM",
        "name": "QUALCOMM",
        "market": "NASDAQ"
      },
      {
        "symbol": "ADI",
        "name": "ANALOG DEVICES",
        "market": "NASDAQ"
      },
      {
        "symbol": "KLAC",
        "name": "KLA",
        "market": "NASDAQ"
      },
      {
        "symbol": "TXN",
        "name": "TEXAS INSTRUMENT INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "AMAT",
        "name": "APPLIED MATERIAL INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "LRCX",
        "name": "LAM RESEARCH",
        "market": "NASDAQ"
      },
      {
        "symbol": "MPWR",
        "name": "MONOLITHIC POWER SYSTEMS INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "TER",
        "name": "TERADYNE",
        "market": "NASDAQ"
      },
      {
        "symbol": "SKHY",
        "name": "SK HYNIX AMERICAN DEPOSITARY SHARE",
        "market": "NASDAQ"
      },
      {
        "symbol": "TSM",
        "name": "TAIWAN SEMICONDUCTOR MANUFACTURING",
        "market": "NYSE"
      },
      {
        "symbol": "NXPI",
        "name": "NXP SEMICONDUCTORS NV",
        "market": "NASDAQ"
      },
      {
        "symbol": "ALAB",
        "name": "ASTERA LABS",
        "market": "NASDAQ"
      },
      {
        "symbol": "MCHP",
        "name": "MICROCHIP TECHNOLOGY INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "CRDO",
        "name": "CREDO TECHNOLOGY GROUP HOLDING LTD",
        "market": "NASDAQ"
      },
      {
        "symbol": "ON",
        "name": "ON SEMICONDUCTOR CORP",
        "market": "NASDAQ"
      },
      {
        "symbol": "ASML",
        "name": "ASML HOLDING ADR REPRESENTING",
        "market": "NASDAQ"
      },
      {
        "symbol": "TSEM",
        "name": "TOWER SEMICONDUCTOR",
        "market": "NASDAQ"
      },
      {
        "symbol": "ENTG",
        "name": "ENTEGRIS INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "MTSI",
        "name": "MACOM TECHNOLOGY SOLUTIONS",
        "market": "NASDAQ"
      },
      {
        "symbol": "CBRS",
        "name": "CEREBRAS SYSTEMS INC CLASS A",
        "market": "NASDAQ"
      },
      {
        "symbol": "ASX",
        "name": "ASE TECHNOLOGY HOLDING ADR REPRESE",
        "market": "NYSE"
      },
      {
        "symbol": "UMC",
        "name": "UNITED MICRO ELECTRONICS ADR REP",
        "market": "NYSE"
      },
      {
        "symbol": "ARM",
        "name": "ARM HOLDINGS AMERICAN DEPOSITARY S",
        "market": "NASDAQ"
      },
      {
        "symbol": "STM",
        "name": "STMICROELECTRONICS ADR",
        "market": "NYSE"
      }
    ],
    "region": "us",
    "category": "theme",
    "description": "반도체 제조·장비·소재 구성 주식",
    "sources": [
      {
        "name": "iShares SOXX 구성 주식",
        "url": "https://www.ishares.com/us/products/239705/ishares-phlx-semiconductor-etf",
        "date": "2026-09-28"
      }
    ],
    "filterNote": "공개 구성 주식 · 현금·ETF·파생상품 제외"
  },
  {
    "id": "ai-kr",
    "name": "AI·데이터센터 · 국내",
    "region": "kr",
    "category": "theme",
    "description": "AI 서비스와 인프라 · 코리아소버린AI 구성 기준",
    "sourceName": "KODEX 코리아소버린AI 구성 주식",
    "sourceUrl": "https://www.samsungfund.com/etf/product/view.do?id=2ETFS6",
    "sourceDate": "2026-09-30",
    "sources": [
      {
        "name": "KODEX 코리아소버린AI 구성 주식",
        "url": "https://www.samsungfund.com/etf/product/view.do?id=2ETFS6",
        "date": "2026-09-30"
      }
    ],
    "filterNote": "KRX 상장 회사와 대조한 국내 보통주만 포함 · 현금·ETF·파생상품 제외",
    "stocks": [
      {
        "symbol": "035420",
        "name": "NAVER",
        "market": "KOSPI"
      },
      {
        "symbol": "064400",
        "name": "LG씨엔에스",
        "market": "KOSPI"
      },
      {
        "symbol": "017670",
        "name": "SK텔레콤",
        "market": "KOSPI"
      },
      {
        "symbol": "000660",
        "name": "SK하이닉스",
        "market": "KOSPI"
      },
      {
        "symbol": "005930",
        "name": "삼성전자",
        "market": "KOSPI"
      },
      {
        "symbol": "010120",
        "name": "LS ELECTRIC",
        "market": "KOSPI"
      },
      {
        "symbol": "181710",
        "name": "NHN",
        "market": "KOSPI"
      },
      {
        "symbol": "034020",
        "name": "두산에너빌리티",
        "market": "KOSPI"
      },
      {
        "symbol": "353200",
        "name": "대덕전자",
        "market": "KOSPI"
      },
      {
        "symbol": "477850",
        "name": "마키나락스",
        "market": "KOSDAQ"
      },
      {
        "symbol": "018260",
        "name": "삼성에스디에스",
        "market": "KOSPI"
      },
      {
        "symbol": "030520",
        "name": "한컴",
        "market": "KOSDAQ"
      },
      {
        "symbol": "051600",
        "name": "한전KPS",
        "market": "KOSPI"
      },
      {
        "symbol": "042700",
        "name": "한미반도체",
        "market": "KOSPI"
      },
      {
        "symbol": "032640",
        "name": "LG유플러스",
        "market": "KOSPI"
      },
      {
        "symbol": "022100",
        "name": "포스코DX",
        "market": "KOSPI"
      },
      {
        "symbol": "009150",
        "name": "삼성전기",
        "market": "KOSPI"
      },
      {
        "symbol": "267260",
        "name": "HD현대일렉트릭",
        "market": "KOSPI"
      },
      {
        "symbol": "031980",
        "name": "피에스케이홀딩스",
        "market": "KOSDAQ"
      },
      {
        "symbol": "298040",
        "name": "효성중공업",
        "market": "KOSPI"
      },
      {
        "symbol": "036570",
        "name": "NC",
        "market": "KOSPI"
      },
      {
        "symbol": "009830",
        "name": "한화솔루션",
        "market": "KOSPI"
      },
      {
        "symbol": "030200",
        "name": "KT",
        "market": "KOSPI"
      },
      {
        "symbol": "007660",
        "name": "이수페타시스",
        "market": "KOSPI"
      },
      {
        "symbol": "259960",
        "name": "크래프톤",
        "market": "KOSPI"
      },
      {
        "symbol": "083650",
        "name": "비에이치아이",
        "market": "KOSDAQ"
      },
      {
        "symbol": "011070",
        "name": "LG이노텍",
        "market": "KOSPI"
      },
      {
        "symbol": "475150",
        "name": "SK이터닉스",
        "market": "KOSPI"
      }
    ]
  },
  {
    "id": "power-kr",
    "name": "전력·전력설비 · 국내",
    "region": "kr",
    "category": "theme",
    "description": "변압기·전선·전력망 등 전력 인프라",
    "sourceName": "KODEX AI전력핵심설비 구성 주식",
    "sourceUrl": "https://www.samsungfund.com/etf/product/view.do?id=2ETFN7",
    "sourceDate": "2026-09-30",
    "sources": [
      {
        "name": "KODEX AI전력핵심설비 구성 주식",
        "url": "https://www.samsungfund.com/etf/product/view.do?id=2ETFN7",
        "date": "2026-09-30"
      }
    ],
    "filterNote": "KRX 상장 회사와 대조한 국내 보통주만 포함 · 현금·ETF·파생상품 제외",
    "stocks": [
      {
        "symbol": "010120",
        "name": "LS ELECTRIC",
        "market": "KOSPI"
      },
      {
        "symbol": "298040",
        "name": "효성중공업",
        "market": "KOSPI"
      },
      {
        "symbol": "267260",
        "name": "HD현대일렉트릭",
        "market": "KOSPI"
      },
      {
        "symbol": "006260",
        "name": "LS",
        "market": "KOSPI"
      },
      {
        "symbol": "001440",
        "name": "대한전선",
        "market": "KOSPI"
      },
      {
        "symbol": "062040",
        "name": "산일전기",
        "market": "KOSPI"
      },
      {
        "symbol": "103590",
        "name": "일진전기",
        "market": "KOSPI"
      },
      {
        "symbol": "000500",
        "name": "가온전선",
        "market": "KOSPI"
      },
      {
        "symbol": "006340",
        "name": "대원전선",
        "market": "KOSPI"
      },
      {
        "symbol": "229640",
        "name": "LS에코에너지",
        "market": "KOSPI"
      },
      {
        "symbol": "033100",
        "name": "제룡전기",
        "market": "KOSDAQ"
      },
      {
        "symbol": "060370",
        "name": "LS마린솔루션",
        "market": "KOSDAQ"
      }
    ]
  },
  {
    "id": "robotics-kr",
    "name": "로봇·자동화 · 국내",
    "region": "kr",
    "category": "theme",
    "description": "로봇 제조·부품·공장 자동화",
    "sourceName": "KODEX 로봇액티브 구성 주식",
    "sourceUrl": "https://www.samsungfund.com/etf/product/view.do?id=2ETFH5",
    "sourceDate": "2026-09-30",
    "sources": [
      {
        "name": "KODEX 로봇액티브 구성 주식",
        "url": "https://www.samsungfund.com/etf/product/view.do?id=2ETFH5",
        "date": "2026-09-30"
      }
    ],
    "filterNote": "KRX 상장 회사와 대조한 국내 보통주만 포함 · 현금·ETF·파생상품 제외",
    "stocks": [
      {
        "symbol": "005930",
        "name": "삼성전자",
        "market": "KOSPI"
      },
      {
        "symbol": "108490",
        "name": "로보티즈",
        "market": "KOSDAQ"
      },
      {
        "symbol": "066570",
        "name": "LG전자",
        "market": "KOSPI"
      },
      {
        "symbol": "277810",
        "name": "레인보우로보틱스",
        "market": "KOSDAQ"
      },
      {
        "symbol": "035420",
        "name": "NAVER",
        "market": "KOSPI"
      },
      {
        "symbol": "012330",
        "name": "현대모비스",
        "market": "KOSPI"
      },
      {
        "symbol": "307950",
        "name": "현대오토에버",
        "market": "KOSPI"
      },
      {
        "symbol": "058610",
        "name": "에스피지",
        "market": "KOSDAQ"
      },
      {
        "symbol": "454910",
        "name": "두산로보틱스",
        "market": "KOSPI"
      },
      {
        "symbol": "000660",
        "name": "SK하이닉스",
        "market": "KOSPI"
      },
      {
        "symbol": "018260",
        "name": "삼성에스디에스",
        "market": "KOSPI"
      },
      {
        "symbol": "005380",
        "name": "현대차",
        "market": "KOSPI"
      },
      {
        "symbol": "011070",
        "name": "LG이노텍",
        "market": "KOSPI"
      },
      {
        "symbol": "267250",
        "name": "HD현대",
        "market": "KOSPI"
      },
      {
        "symbol": "348340",
        "name": "뉴로메카",
        "market": "KOSDAQ"
      },
      {
        "symbol": "030530",
        "name": "원익홀딩스",
        "market": "KOSDAQ"
      },
      {
        "symbol": "437730",
        "name": "삼현",
        "market": "KOSDAQ"
      },
      {
        "symbol": "030200",
        "name": "KT",
        "market": "KOSPI"
      },
      {
        "symbol": "388720",
        "name": "유일로보틱스",
        "market": "KOSDAQ"
      },
      {
        "symbol": "056080",
        "name": "유진로봇",
        "market": "KOSDAQ"
      },
      {
        "symbol": "466100",
        "name": "클로봇",
        "market": "KOSDAQ"
      },
      {
        "symbol": "098460",
        "name": "고영",
        "market": "KOSDAQ"
      },
      {
        "symbol": "060280",
        "name": "큐렉소",
        "market": "KOSDAQ"
      },
      {
        "symbol": "389500",
        "name": "에스비비테크",
        "market": "KOSDAQ"
      },
      {
        "symbol": "054950",
        "name": "제이브이엠",
        "market": "KOSDAQ"
      },
      {
        "symbol": "035720",
        "name": "카카오",
        "market": "KOSPI"
      },
      {
        "symbol": "160190",
        "name": "하이젠알앤엠",
        "market": "KOSDAQ"
      },
      {
        "symbol": "064350",
        "name": "현대로템",
        "market": "KOSPI"
      },
      {
        "symbol": "455900",
        "name": "엔젤로보틱스",
        "market": "KOSDAQ"
      },
      {
        "symbol": "090460",
        "name": "비에이치",
        "market": "KOSPI"
      },
      {
        "symbol": "464080",
        "name": "에스오에스랩",
        "market": "KOSDAQ"
      },
      {
        "symbol": "459510",
        "name": "나우로보틱스",
        "market": "KOSDAQ"
      }
    ]
  },
  {
    "id": "battery-kr",
    "name": "2차전지·배터리 · 국내",
    "region": "kr",
    "category": "theme",
    "description": "배터리·소재·장비",
    "sourceName": "KODEX 2차전지산업 구성 주식",
    "sourceUrl": "https://www.samsungfund.com/etf/product/view.do?id=2ETFB1",
    "sourceDate": "2026-09-30",
    "sources": [
      {
        "name": "KODEX 2차전지산업 구성 주식",
        "url": "https://www.samsungfund.com/etf/product/view.do?id=2ETFB1",
        "date": "2026-09-30"
      }
    ],
    "filterNote": "KRX 상장 회사와 대조한 국내 보통주만 포함 · 현금·ETF·파생상품 제외",
    "stocks": [
      {
        "symbol": "373220",
        "name": "LG에너지솔루션",
        "market": "KOSPI"
      },
      {
        "symbol": "006400",
        "name": "삼성SDI",
        "market": "KOSPI"
      },
      {
        "symbol": "005490",
        "name": "POSCO홀딩스",
        "market": "KOSPI"
      },
      {
        "symbol": "051910",
        "name": "LG화학",
        "market": "KOSPI"
      },
      {
        "symbol": "086520",
        "name": "에코프로",
        "market": "KOSDAQ"
      },
      {
        "symbol": "096770",
        "name": "SK이노베이션",
        "market": "KOSPI"
      },
      {
        "symbol": "247540",
        "name": "에코프로비엠",
        "market": "KOSDAQ"
      },
      {
        "symbol": "003670",
        "name": "포스코퓨처엠",
        "market": "KOSPI"
      },
      {
        "symbol": "066970",
        "name": "엘앤에프",
        "market": "KOSPI"
      },
      {
        "symbol": "011790",
        "name": "SKC",
        "market": "KOSPI"
      },
      {
        "symbol": "178320",
        "name": "서진시스템",
        "market": "KOSDAQ"
      },
      {
        "symbol": "020150",
        "name": "롯데에너지머티리얼즈",
        "market": "KOSPI"
      },
      {
        "symbol": "121600",
        "name": "나노신소재",
        "market": "KOSDAQ"
      },
      {
        "symbol": "450080",
        "name": "에코프로머티",
        "market": "KOSPI"
      },
      {
        "symbol": "005070",
        "name": "코스모신소재",
        "market": "KOSPI"
      },
      {
        "symbol": "078600",
        "name": "대주전자재료",
        "market": "KOSDAQ"
      },
      {
        "symbol": "093370",
        "name": "후성",
        "market": "KOSPI"
      },
      {
        "symbol": "348370",
        "name": "엔켐",
        "market": "KOSDAQ"
      },
      {
        "symbol": "361610",
        "name": "SK아이이테크놀로지",
        "market": "KOSPI"
      },
      {
        "symbol": "137400",
        "name": "피엔티",
        "market": "KOSDAQ"
      },
      {
        "symbol": "222080",
        "name": "SFA넥셀",
        "market": "KOSDAQ"
      },
      {
        "symbol": "005420",
        "name": "코스모화학",
        "market": "KOSPI"
      },
      {
        "symbol": "336370",
        "name": "솔루스첨단소재",
        "market": "KOSPI"
      },
      {
        "symbol": "107640",
        "name": "한중엔시에스",
        "market": "KOSDAQ"
      },
      {
        "symbol": "036830",
        "name": "솔브레인홀딩스",
        "market": "KOSDAQ"
      }
    ]
  },
  {
    "id": "defense-kr",
    "name": "방산·항공우주 · 국내",
    "region": "kr",
    "category": "theme",
    "description": "방위산업·항공우주 밸류체인",
    "sourceName": "KODEX 방산TOP10 구성 주식",
    "sourceUrl": "https://www.samsungfund.com/etf/product/view.do?id=2ETFR8",
    "sourceDate": "2026-09-30",
    "sources": [
      {
        "name": "KODEX 방산TOP10 구성 주식",
        "url": "https://www.samsungfund.com/etf/product/view.do?id=2ETFR8",
        "date": "2026-09-30"
      }
    ],
    "filterNote": "KRX 상장 회사와 대조한 국내 보통주만 포함 · 현금·ETF·파생상품 제외",
    "stocks": [
      {
        "symbol": "012450",
        "name": "한화에어로스페이스",
        "market": "KOSPI"
      },
      {
        "symbol": "047810",
        "name": "한국항공우주",
        "market": "KOSPI"
      },
      {
        "symbol": "079550",
        "name": "LIG디펜스앤에어로스페이스",
        "market": "KOSPI"
      },
      {
        "symbol": "064350",
        "name": "현대로템",
        "market": "KOSPI"
      },
      {
        "symbol": "272210",
        "name": "한화시스템",
        "market": "KOSPI"
      },
      {
        "symbol": "103140",
        "name": "풍산",
        "market": "KOSPI"
      },
      {
        "symbol": "189300",
        "name": "인텔리안테크",
        "market": "KOSDAQ"
      },
      {
        "symbol": "214430",
        "name": "아이쓰리시스템",
        "market": "KOSDAQ"
      },
      {
        "symbol": "484870",
        "name": "엠앤씨솔루션",
        "market": "KOSPI"
      },
      {
        "symbol": "347700",
        "name": "스피어",
        "market": "KOSDAQ"
      }
    ]
  },
  {
    "id": "biotech-kr",
    "name": "바이오·제약 · 국내",
    "region": "kr",
    "category": "theme",
    "description": "바이오·제약 관련 기업",
    "sourceName": "KODEX 바이오 구성 주식",
    "sourceUrl": "https://www.samsungfund.com/etf/product/view.do?id=2ETF63",
    "sourceDate": "2026-09-30",
    "sources": [
      {
        "name": "KODEX 바이오 구성 주식",
        "url": "https://www.samsungfund.com/etf/product/view.do?id=2ETF63",
        "date": "2026-09-30"
      }
    ],
    "filterNote": "KRX 상장 회사와 대조한 국내 보통주만 포함 · 현금·ETF·파생상품 제외",
    "stocks": [
      {
        "symbol": "468530",
        "name": "프로티나",
        "market": "KOSDAQ"
      },
      {
        "symbol": "328130",
        "name": "루닛",
        "market": "KOSDAQ"
      },
      {
        "symbol": "028300",
        "name": "HLB",
        "market": "KOSDAQ"
      },
      {
        "symbol": "005690",
        "name": "파미셀",
        "market": "KOSPI"
      },
      {
        "symbol": "445680",
        "name": "큐리옥스바이오시스템즈",
        "market": "KOSDAQ"
      },
      {
        "symbol": "458870",
        "name": "씨어스",
        "market": "KOSDAQ"
      },
      {
        "symbol": "086450",
        "name": "동국제약",
        "market": "KOSDAQ"
      },
      {
        "symbol": "397030",
        "name": "에이프릴바이오",
        "market": "KOSDAQ"
      },
      {
        "symbol": "128940",
        "name": "한미약품",
        "market": "KOSPI"
      },
      {
        "symbol": "096530",
        "name": "씨젠",
        "market": "KOSDAQ"
      },
      {
        "symbol": "174900",
        "name": "앱클론",
        "market": "KOSDAQ"
      },
      {
        "symbol": "389650",
        "name": "넥스트바이오메디컬",
        "market": "KOSDAQ"
      },
      {
        "symbol": "226950",
        "name": "올릭스",
        "market": "KOSDAQ"
      },
      {
        "symbol": "237690",
        "name": "에스티팜",
        "market": "KOSDAQ"
      },
      {
        "symbol": "039200",
        "name": "오스코텍",
        "market": "KOSDAQ"
      },
      {
        "symbol": "085660",
        "name": "차바이오텍",
        "market": "KOSDAQ"
      },
      {
        "symbol": "068270",
        "name": "셀트리온",
        "market": "KOSPI"
      },
      {
        "symbol": "214150",
        "name": "클래시스",
        "market": "KOSDAQ"
      },
      {
        "symbol": "456160",
        "name": "지투지바이오",
        "market": "KOSDAQ"
      },
      {
        "symbol": "336570",
        "name": "원텍",
        "market": "KOSDAQ"
      },
      {
        "symbol": "000250",
        "name": "삼천당제약",
        "market": "KOSDAQ"
      },
      {
        "symbol": "195940",
        "name": "HK이노엔",
        "market": "KOSDAQ"
      },
      {
        "symbol": "476060",
        "name": "온코닉테라퓨틱스",
        "market": "KOSDAQ"
      },
      {
        "symbol": "376900",
        "name": "로킷헬스케어",
        "market": "KOSDAQ"
      },
      {
        "symbol": "207940",
        "name": "삼성바이오로직스",
        "market": "KOSPI"
      },
      {
        "symbol": "358570",
        "name": "지아이이노베이션",
        "market": "KOSDAQ"
      },
      {
        "symbol": "068760",
        "name": "셀트리온제약",
        "market": "KOSDAQ"
      },
      {
        "symbol": "290650",
        "name": "엘앤씨바이오",
        "market": "KOSDAQ"
      },
      {
        "symbol": "108860",
        "name": "셀바스AI",
        "market": "KOSDAQ"
      },
      {
        "symbol": "007390",
        "name": "네이처셀",
        "market": "KOSDAQ"
      },
      {
        "symbol": "008930",
        "name": "한미사이언스",
        "market": "KOSPI"
      },
      {
        "symbol": "302440",
        "name": "SK바이오사이언스",
        "market": "KOSPI"
      },
      {
        "symbol": "389470",
        "name": "인벤티지랩",
        "market": "KOSDAQ"
      },
      {
        "symbol": "000100",
        "name": "유한양행",
        "market": "KOSPI"
      },
      {
        "symbol": "214450",
        "name": "파마리서치",
        "market": "KOSDAQ"
      },
      {
        "symbol": "196170",
        "name": "알테오젠",
        "market": "KOSDAQ"
      },
      {
        "symbol": "141080",
        "name": "리가켐바이오",
        "market": "KOSDAQ"
      },
      {
        "symbol": "310210",
        "name": "보로노이",
        "market": "KOSDAQ"
      },
      {
        "symbol": "491000",
        "name": "리브스메드",
        "market": "KOSDAQ"
      },
      {
        "symbol": "326030",
        "name": "SK바이오팜",
        "market": "KOSPI"
      },
      {
        "symbol": "249420",
        "name": "일동제약",
        "market": "KOSPI"
      },
      {
        "symbol": "087010",
        "name": "펩트론",
        "market": "KOSDAQ"
      },
      {
        "symbol": "476830",
        "name": "알지노믹스",
        "market": "KOSDAQ"
      },
      {
        "symbol": "347850",
        "name": "디앤디파마텍",
        "market": "KOSDAQ"
      },
      {
        "symbol": "009420",
        "name": "한올바이오파마",
        "market": "KOSPI"
      },
      {
        "symbol": "145020",
        "name": "휴젤",
        "market": "KOSDAQ"
      },
      {
        "symbol": "298380",
        "name": "에이비엘바이오",
        "market": "KOSDAQ"
      },
      {
        "symbol": "475830",
        "name": "오름테라퓨틱",
        "market": "KOSDAQ"
      }
    ]
  },
  {
    "id": "automotive-kr",
    "name": "자동차·전기차 · 국내",
    "region": "kr",
    "category": "theme",
    "description": "완성차·부품 등 자동차 산업",
    "sourceName": "KODEX 자동차 구성 주식",
    "sourceUrl": "https://www.samsungfund.com/etf/product/view.do?id=2ETF06",
    "sourceDate": "2026-09-30",
    "sources": [
      {
        "name": "KODEX 자동차 구성 주식",
        "url": "https://www.samsungfund.com/etf/product/view.do?id=2ETF06",
        "date": "2026-09-30"
      }
    ],
    "filterNote": "KRX 상장 회사와 대조한 국내 보통주만 포함 · 현금·ETF·파생상품 제외",
    "stocks": [
      {
        "symbol": "000270",
        "name": "기아",
        "market": "KOSPI"
      },
      {
        "symbol": "005380",
        "name": "현대차",
        "market": "KOSPI"
      },
      {
        "symbol": "012330",
        "name": "현대모비스",
        "market": "KOSPI"
      },
      {
        "symbol": "161390",
        "name": "한국타이어앤테크놀로지",
        "market": "KOSPI"
      },
      {
        "symbol": "204320",
        "name": "HL만도",
        "market": "KOSPI"
      },
      {
        "symbol": "018880",
        "name": "한온시스템",
        "market": "KOSPI"
      },
      {
        "symbol": "007340",
        "name": "DN오토모티브",
        "market": "KOSPI"
      },
      {
        "symbol": "011210",
        "name": "현대위아",
        "market": "KOSPI"
      },
      {
        "symbol": "005850",
        "name": "에스엘",
        "market": "KOSPI"
      },
      {
        "symbol": "073240",
        "name": "금호타이어",
        "market": "KOSPI"
      },
      {
        "symbol": "000240",
        "name": "한국앤컴퍼니",
        "market": "KOSPI"
      },
      {
        "symbol": "437730",
        "name": "삼현",
        "market": "KOSDAQ"
      },
      {
        "symbol": "004490",
        "name": "세방전지",
        "market": "KOSPI"
      },
      {
        "symbol": "064960",
        "name": "SNT모티브",
        "market": "KOSPI"
      },
      {
        "symbol": "015750",
        "name": "성우하이텍",
        "market": "KOSDAQ"
      },
      {
        "symbol": "003620",
        "name": "KG모빌리티",
        "market": "KOSPI"
      },
      {
        "symbol": "009900",
        "name": "명신산업",
        "market": "KOSPI"
      },
      {
        "symbol": "036530",
        "name": "SNT홀딩스",
        "market": "KOSPI"
      }
    ]
  },
  {
    "id": "nuclear-kr",
    "name": "원자력 · 국내",
    "region": "kr",
    "category": "theme",
    "description": "원전·SMR 설비와 부품",
    "sourceName": "KODEX 원자력SMR 구성 주식",
    "sourceUrl": "https://www.samsungfund.com/etf/product/view.do?id=2ETFS5",
    "sourceDate": "2026-09-30",
    "sources": [
      {
        "name": "KODEX 원자력SMR 구성 주식",
        "url": "https://www.samsungfund.com/etf/product/view.do?id=2ETFS5",
        "date": "2026-09-30"
      }
    ],
    "filterNote": "KRX 상장 회사와 대조한 국내 보통주만 포함 · 현금·ETF·파생상품 제외",
    "stocks": [
      {
        "symbol": "000720",
        "name": "현대건설",
        "market": "KOSPI"
      },
      {
        "symbol": "034020",
        "name": "두산에너빌리티",
        "market": "KOSPI"
      },
      {
        "symbol": "052690",
        "name": "한전기술",
        "market": "KOSPI"
      },
      {
        "symbol": "047040",
        "name": "대우건설",
        "market": "KOSPI"
      },
      {
        "symbol": "375500",
        "name": "DL이앤씨",
        "market": "KOSPI"
      },
      {
        "symbol": "028260",
        "name": "삼성물산",
        "market": "KOSPI"
      },
      {
        "symbol": "032820",
        "name": "우리기술",
        "market": "KOSDAQ"
      },
      {
        "symbol": "083650",
        "name": "비에이치아이",
        "market": "KOSDAQ"
      },
      {
        "symbol": "051600",
        "name": "한전KPS",
        "market": "KOSPI"
      },
      {
        "symbol": "014620",
        "name": "성광벤드",
        "market": "KOSDAQ"
      },
      {
        "symbol": "044490",
        "name": "태웅",
        "market": "KOSDAQ"
      },
      {
        "symbol": "130660",
        "name": "한전산업",
        "market": "KOSPI"
      },
      {
        "symbol": "105840",
        "name": "우진",
        "market": "KOSPI"
      },
      {
        "symbol": "094820",
        "name": "일진파워",
        "market": "KOSDAQ"
      }
    ]
  },
  {
    "id": "renewables-kr",
    "name": "신재생에너지 · 국내",
    "region": "kr",
    "category": "theme",
    "description": "태양광·풍력 등 신재생에너지",
    "sourceName": "KODEX 신재생에너지액티브 구성 주식",
    "sourceUrl": "https://www.samsungfund.com/etf/product/view.do?id=2ETFE5",
    "sourceDate": "2026-09-30",
    "sources": [
      {
        "name": "KODEX 신재생에너지액티브 구성 주식",
        "url": "https://www.samsungfund.com/etf/product/view.do?id=2ETFE5",
        "date": "2026-09-30"
      }
    ],
    "filterNote": "KRX 상장 회사와 대조한 국내 보통주만 포함 · 현금·ETF·파생상품 제외",
    "stocks": [
      {
        "symbol": "006400",
        "name": "삼성SDI",
        "market": "KOSPI"
      },
      {
        "symbol": "009830",
        "name": "한화솔루션",
        "market": "KOSPI"
      },
      {
        "symbol": "475150",
        "name": "SK이터닉스",
        "market": "KOSPI"
      },
      {
        "symbol": "010060",
        "name": "OCI홀딩스",
        "market": "KOSPI"
      },
      {
        "symbol": "112610",
        "name": "씨에스윈드",
        "market": "KOSPI"
      },
      {
        "symbol": "373220",
        "name": "LG에너지솔루션",
        "market": "KOSPI"
      },
      {
        "symbol": "322000",
        "name": "HD현대에너지솔루션",
        "market": "KOSPI"
      },
      {
        "symbol": "126340",
        "name": "비나텍",
        "market": "KOSDAQ"
      },
      {
        "symbol": "062040",
        "name": "산일전기",
        "market": "KOSPI"
      },
      {
        "symbol": "178320",
        "name": "서진시스템",
        "market": "KOSDAQ"
      },
      {
        "symbol": "100090",
        "name": "SK오션플랜트",
        "market": "KOSPI"
      },
      {
        "symbol": "298040",
        "name": "효성중공업",
        "market": "KOSPI"
      },
      {
        "symbol": "010120",
        "name": "LS ELECTRIC",
        "market": "KOSPI"
      },
      {
        "symbol": "003670",
        "name": "포스코퓨처엠",
        "market": "KOSPI"
      },
      {
        "symbol": "336260",
        "name": "두산퓨얼셀",
        "market": "KOSPI"
      },
      {
        "symbol": "006260",
        "name": "LS",
        "market": "KOSPI"
      },
      {
        "symbol": "103590",
        "name": "일진전기",
        "market": "KOSPI"
      },
      {
        "symbol": "267260",
        "name": "HD현대일렉트릭",
        "market": "KOSPI"
      },
      {
        "symbol": "044490",
        "name": "태웅",
        "market": "KOSDAQ"
      },
      {
        "symbol": "107640",
        "name": "한중엔시에스",
        "market": "KOSDAQ"
      },
      {
        "symbol": "066970",
        "name": "엘앤에프",
        "market": "KOSPI"
      },
      {
        "symbol": "000500",
        "name": "가온전선",
        "market": "KOSPI"
      },
      {
        "symbol": "059090",
        "name": "미코",
        "market": "KOSDAQ"
      },
      {
        "symbol": "006110",
        "name": "삼아알미늄",
        "market": "KOSPI"
      },
      {
        "symbol": "006340",
        "name": "대원전선",
        "market": "KOSPI"
      },
      {
        "symbol": "119850",
        "name": "지엔씨에너지",
        "market": "KOSDAQ"
      },
      {
        "symbol": "089890",
        "name": "코세스",
        "market": "KOSDAQ"
      },
      {
        "symbol": "082920",
        "name": "비츠로셀",
        "market": "KOSDAQ"
      },
      {
        "symbol": "247540",
        "name": "에코프로비엠",
        "market": "KOSDAQ"
      },
      {
        "symbol": "091580",
        "name": "상신이디피",
        "market": "KOSDAQ"
      },
      {
        "symbol": "001430",
        "name": "세아베스틸지주",
        "market": "KOSPI"
      },
      {
        "symbol": "093370",
        "name": "후성",
        "market": "KOSPI"
      },
      {
        "symbol": "098070",
        "name": "한텍",
        "market": "KOSDAQ"
      },
      {
        "symbol": "452280",
        "name": "한선엔지니어링",
        "market": "KOSDAQ"
      },
      {
        "symbol": "389260",
        "name": "대명에너지",
        "market": "KOSDAQ"
      },
      {
        "symbol": "281740",
        "name": "레이크머티리얼즈",
        "market": "KOSDAQ"
      },
      {
        "symbol": "001440",
        "name": "대한전선",
        "market": "KOSPI"
      },
      {
        "symbol": "114190",
        "name": "강원에너지",
        "market": "KOSDAQ"
      },
      {
        "symbol": "171090",
        "name": "선익시스템",
        "market": "KOSDAQ"
      },
      {
        "symbol": "365340",
        "name": "성일하이텍",
        "market": "KOSDAQ"
      },
      {
        "symbol": "010130",
        "name": "고려아연",
        "market": "KOSPI"
      },
      {
        "symbol": "396300",
        "name": "HT로보틱스",
        "market": "KOSDAQ"
      },
      {
        "symbol": "018000",
        "name": "유니슨",
        "market": "KOSDAQ"
      },
      {
        "symbol": "450080",
        "name": "에코프로머티",
        "market": "KOSPI"
      },
      {
        "symbol": "416180",
        "name": "신성에스티",
        "market": "KOSDAQ"
      },
      {
        "symbol": "278280",
        "name": "천보",
        "market": "KOSDAQ"
      },
      {
        "symbol": "001530",
        "name": "DI동일",
        "market": "KOSPI"
      },
      {
        "symbol": "297090",
        "name": "씨에스베어링",
        "market": "KOSDAQ"
      },
      {
        "symbol": "100840",
        "name": "SNT에너지",
        "market": "KOSPI"
      },
      {
        "symbol": "213420",
        "name": "덕산네오룩스",
        "market": "KOSDAQ"
      },
      {
        "symbol": "187790",
        "name": "나노",
        "market": "KOSDAQ"
      },
      {
        "symbol": "047040",
        "name": "대우건설",
        "market": "KOSPI"
      },
      {
        "symbol": "417200",
        "name": "LS머트리얼즈",
        "market": "KOSDAQ"
      },
      {
        "symbol": "060370",
        "name": "LS마린솔루션",
        "market": "KOSDAQ"
      },
      {
        "symbol": "357580",
        "name": "아모센스",
        "market": "KOSDAQ"
      },
      {
        "symbol": "036930",
        "name": "주성엔지니어링",
        "market": "KOSDAQ"
      },
      {
        "symbol": "101970",
        "name": "우양에이치씨",
        "market": "KOSDAQ"
      },
      {
        "symbol": "096770",
        "name": "SK이노베이션",
        "market": "KOSPI"
      },
      {
        "symbol": "034020",
        "name": "두산에너빌리티",
        "market": "KOSPI"
      },
      {
        "symbol": "010950",
        "name": "S-Oil",
        "market": "KOSPI"
      },
      {
        "symbol": "066570",
        "name": "LG전자",
        "market": "KOSPI"
      },
      {
        "symbol": "229640",
        "name": "LS에코에너지",
        "market": "KOSPI"
      },
      {
        "symbol": "005490",
        "name": "POSCO홀딩스",
        "market": "KOSPI"
      },
      {
        "symbol": "005380",
        "name": "현대차",
        "market": "KOSPI"
      },
      {
        "symbol": "028050",
        "name": "삼성E&A",
        "market": "KOSPI"
      },
      {
        "symbol": "083650",
        "name": "비에이치아이",
        "market": "KOSDAQ"
      },
      {
        "symbol": "163280",
        "name": "에어레인",
        "market": "KOSDAQ"
      },
      {
        "symbol": "014680",
        "name": "한솔케미칼",
        "market": "KOSPI"
      },
      {
        "symbol": "012330",
        "name": "현대모비스",
        "market": "KOSPI"
      },
      {
        "symbol": "000270",
        "name": "기아",
        "market": "KOSPI"
      },
      {
        "symbol": "199820",
        "name": "제일일렉트릭",
        "market": "KOSDAQ"
      },
      {
        "symbol": "306200",
        "name": "세아제강",
        "market": "KOSPI"
      },
      {
        "symbol": "003030",
        "name": "세아제강지주",
        "market": "KOSPI"
      },
      {
        "symbol": "051910",
        "name": "LG화학",
        "market": "KOSPI"
      },
      {
        "symbol": "052690",
        "name": "한전기술",
        "market": "KOSPI"
      },
      {
        "symbol": "000720",
        "name": "현대건설",
        "market": "KOSPI"
      },
      {
        "symbol": "051600",
        "name": "한전KPS",
        "market": "KOSPI"
      },
      {
        "symbol": "005010",
        "name": "휴스틸",
        "market": "KOSPI"
      },
      {
        "symbol": "075580",
        "name": "세진중공업",
        "market": "KOSPI"
      },
      {
        "symbol": "018880",
        "name": "한온시스템",
        "market": "KOSPI"
      },
      {
        "symbol": "092790",
        "name": "넥스틸",
        "market": "KOSPI"
      },
      {
        "symbol": "005070",
        "name": "코스모신소재",
        "market": "KOSPI"
      },
      {
        "symbol": "015760",
        "name": "한국전력",
        "market": "KOSPI"
      }
    ]
  },
  {
    "id": "gaming-kr",
    "name": "게임·콘텐츠 · 국내",
    "region": "kr",
    "category": "theme",
    "description": "게임 개발·서비스 기업",
    "sourceName": "KODEX 게임산업 구성 주식",
    "sourceUrl": "https://www.samsungfund.com/etf/product/view.do?id=2ETFA8",
    "sourceDate": "2026-09-30",
    "sources": [
      {
        "name": "KODEX 게임산업 구성 주식",
        "url": "https://www.samsungfund.com/etf/product/view.do?id=2ETFA8",
        "date": "2026-09-30"
      }
    ],
    "filterNote": "KRX 상장 회사와 대조한 국내 보통주만 포함 · 현금·ETF·파생상품 제외",
    "stocks": [
      {
        "symbol": "259960",
        "name": "크래프톤",
        "market": "KOSPI"
      },
      {
        "symbol": "036570",
        "name": "NC",
        "market": "KOSPI"
      },
      {
        "symbol": "263750",
        "name": "펄어비스",
        "market": "KOSDAQ"
      },
      {
        "symbol": "251270",
        "name": "넷마블",
        "market": "KOSPI"
      },
      {
        "symbol": "462870",
        "name": "시프트업",
        "market": "KOSPI"
      },
      {
        "symbol": "192080",
        "name": "더블유게임즈",
        "market": "KOSPI"
      },
      {
        "symbol": "293490",
        "name": "카카오게임즈",
        "market": "KOSDAQ"
      },
      {
        "symbol": "112040",
        "name": "위메이드",
        "market": "KOSDAQ"
      },
      {
        "symbol": "078340",
        "name": "컴투스",
        "market": "KOSDAQ"
      },
      {
        "symbol": "225570",
        "name": "넥슨게임즈",
        "market": "KOSDAQ"
      },
      {
        "symbol": "069080",
        "name": "웹젠",
        "market": "KOSDAQ"
      },
      {
        "symbol": "095660",
        "name": "네오위즈",
        "market": "KOSDAQ"
      },
      {
        "symbol": "194480",
        "name": "데브시스터즈",
        "market": "KOSDAQ"
      },
      {
        "symbol": "201490",
        "name": "미투온",
        "market": "KOSDAQ"
      },
      {
        "symbol": "204610",
        "name": "티쓰리",
        "market": "KOSDAQ"
      }
    ]
  },
  {
    "id": "entertainment-kr",
    "name": "엔터테인먼트·콘텐츠 · 국내",
    "region": "kr",
    "category": "theme",
    "description": "음악·영상·게임·플랫폼 등 K콘텐츠",
    "sourceName": "KODEX K콘텐츠 구성 주식",
    "sourceUrl": "https://www.samsungfund.com/etf/product/view.do?id=2ETF81",
    "sourceDate": "2026-09-30",
    "sources": [
      {
        "name": "KODEX K콘텐츠 구성 주식",
        "url": "https://www.samsungfund.com/etf/product/view.do?id=2ETF81",
        "date": "2026-09-30"
      }
    ],
    "filterNote": "KRX 상장 회사와 대조한 국내 보통주만 포함 · 현금·ETF·파생상품 제외",
    "stocks": [
      {
        "symbol": "035720",
        "name": "카카오",
        "market": "KOSPI"
      },
      {
        "symbol": "035420",
        "name": "NAVER",
        "market": "KOSPI"
      },
      {
        "symbol": "259960",
        "name": "크래프톤",
        "market": "KOSPI"
      },
      {
        "symbol": "352820",
        "name": "하이브",
        "market": "KOSPI"
      },
      {
        "symbol": "036570",
        "name": "NC",
        "market": "KOSPI"
      },
      {
        "symbol": "030000",
        "name": "제일기획",
        "market": "KOSPI"
      },
      {
        "symbol": "263750",
        "name": "펄어비스",
        "market": "KOSDAQ"
      },
      {
        "symbol": "041510",
        "name": "에스엠",
        "market": "KOSDAQ"
      },
      {
        "symbol": "251270",
        "name": "넷마블",
        "market": "KOSPI"
      },
      {
        "symbol": "035900",
        "name": "JYP Ent.",
        "market": "KOSDAQ"
      },
      {
        "symbol": "181710",
        "name": "NHN",
        "market": "KOSPI"
      },
      {
        "symbol": "122870",
        "name": "와이지엔터테인먼트",
        "market": "KOSDAQ"
      },
      {
        "symbol": "214320",
        "name": "이노션",
        "market": "KOSPI"
      },
      {
        "symbol": "035760",
        "name": "CJ ENM",
        "market": "KOSDAQ"
      },
      {
        "symbol": "293490",
        "name": "카카오게임즈",
        "market": "KOSDAQ"
      },
      {
        "symbol": "079160",
        "name": "CJ CGV",
        "market": "KOSPI"
      },
      {
        "symbol": "462870",
        "name": "시프트업",
        "market": "KOSPI"
      },
      {
        "symbol": "112040",
        "name": "위메이드",
        "market": "KOSDAQ"
      },
      {
        "symbol": "067160",
        "name": "SOOP",
        "market": "KOSDAQ"
      }
    ]
  },
  {
    "id": "shipbuilding-kr",
    "name": "조선·해운 · 국내",
    "region": "kr",
    "category": "theme",
    "description": "선박 건조·기자재·해운",
    "sourceName": "KODEX 친환경조선해운액티브 구성 주식",
    "sourceUrl": "https://www.samsungfund.com/etf/product/view.do?id=2ETFH6",
    "sourceDate": "2026-09-30",
    "sources": [
      {
        "name": "KODEX 친환경조선해운액티브 구성 주식",
        "url": "https://www.samsungfund.com/etf/product/view.do?id=2ETFH6",
        "date": "2026-09-30"
      }
    ],
    "filterNote": "KRX 상장 회사와 대조한 국내 보통주만 포함 · 현금·ETF·파생상품 제외",
    "stocks": [
      {
        "symbol": "028670",
        "name": "팬오션",
        "market": "KOSPI"
      },
      {
        "symbol": "011200",
        "name": "HMM",
        "market": "KOSPI"
      },
      {
        "symbol": "009540",
        "name": "HD한국조선해양",
        "market": "KOSPI"
      },
      {
        "symbol": "033500",
        "name": "동성화인텍",
        "market": "KOSDAQ"
      },
      {
        "symbol": "010140",
        "name": "삼성중공업",
        "market": "KOSPI"
      },
      {
        "symbol": "042660",
        "name": "한화오션",
        "market": "KOSPI"
      },
      {
        "symbol": "005880",
        "name": "대한해운",
        "market": "KOSPI"
      },
      {
        "symbol": "329180",
        "name": "HD현대중공업",
        "market": "KOSPI"
      },
      {
        "symbol": "443060",
        "name": "HD현대마린솔루션",
        "market": "KOSPI"
      },
      {
        "symbol": "017960",
        "name": "한국카본",
        "market": "KOSPI"
      },
      {
        "symbol": "439260",
        "name": "대한조선",
        "market": "KOSPI"
      },
      {
        "symbol": "082740",
        "name": "한화엔진",
        "market": "KOSPI"
      },
      {
        "symbol": "071970",
        "name": "HD현대마린엔진",
        "market": "KOSPI"
      },
      {
        "symbol": "010950",
        "name": "S-Oil",
        "market": "KOSPI"
      },
      {
        "symbol": "075580",
        "name": "세진중공업",
        "market": "KOSPI"
      },
      {
        "symbol": "018670",
        "name": "SK가스",
        "market": "KOSPI"
      },
      {
        "symbol": "006400",
        "name": "삼성SDI",
        "market": "KOSPI"
      },
      {
        "symbol": "373220",
        "name": "LG에너지솔루션",
        "market": "KOSPI"
      },
      {
        "symbol": "460930",
        "name": "현대힘스",
        "market": "KOSDAQ"
      },
      {
        "symbol": "036460",
        "name": "한국가스공사",
        "market": "KOSPI"
      },
      {
        "symbol": "011170",
        "name": "롯데케미칼",
        "market": "KOSPI"
      },
      {
        "symbol": "077970",
        "name": "STX엔진",
        "market": "KOSPI"
      },
      {
        "symbol": "247540",
        "name": "에코프로비엠",
        "market": "KOSDAQ"
      }
    ]
  },
  {
    "id": "banking-kr",
    "name": "은행 · 국내",
    "region": "kr",
    "category": "sector",
    "description": "은행·금융지주",
    "sourceName": "KODEX 은행 구성 주식",
    "sourceUrl": "https://www.samsungfund.com/etf/product/view.do?id=2ETF08",
    "sourceDate": "2026-09-30",
    "sources": [
      {
        "name": "KODEX 은행 구성 주식",
        "url": "https://www.samsungfund.com/etf/product/view.do?id=2ETF08",
        "date": "2026-09-30"
      }
    ],
    "filterNote": "KRX 상장 회사와 대조한 국내 보통주만 포함 · 현금·ETF·파생상품 제외",
    "stocks": [
      {
        "symbol": "055550",
        "name": "신한지주",
        "market": "KOSPI"
      },
      {
        "symbol": "086790",
        "name": "하나금융지주",
        "market": "KOSPI"
      },
      {
        "symbol": "316140",
        "name": "우리금융지주",
        "market": "KOSPI"
      },
      {
        "symbol": "105560",
        "name": "KB금융",
        "market": "KOSPI"
      },
      {
        "symbol": "323410",
        "name": "카카오뱅크",
        "market": "KOSPI"
      },
      {
        "symbol": "024110",
        "name": "기업은행",
        "market": "KOSPI"
      },
      {
        "symbol": "175330",
        "name": "JB금융지주",
        "market": "KOSPI"
      },
      {
        "symbol": "138930",
        "name": "BNK금융지주",
        "market": "KOSPI"
      },
      {
        "symbol": "139130",
        "name": "iM금융지주",
        "market": "KOSPI"
      },
      {
        "symbol": "279570",
        "name": "케이뱅크",
        "market": "KOSPI"
      }
    ]
  },
  {
    "id": "insurance-kr",
    "name": "보험 · 국내",
    "region": "kr",
    "category": "sector",
    "description": "생명·손해보험",
    "sourceName": "KODEX 보험 구성 주식",
    "sourceUrl": "https://www.samsungfund.com/etf/product/view.do?id=2ETF31",
    "sourceDate": "2026-09-30",
    "sources": [
      {
        "name": "KODEX 보험 구성 주식",
        "url": "https://www.samsungfund.com/etf/product/view.do?id=2ETF31",
        "date": "2026-09-30"
      }
    ],
    "filterNote": "KRX 상장 회사와 대조한 국내 보통주만 포함 · 현금·ETF·파생상품 제외",
    "stocks": [
      {
        "symbol": "005830",
        "name": "DB손해보험",
        "market": "KOSPI"
      },
      {
        "symbol": "000810",
        "name": "삼성화재",
        "market": "KOSPI"
      },
      {
        "symbol": "032830",
        "name": "삼성생명",
        "market": "KOSPI"
      },
      {
        "symbol": "001450",
        "name": "현대해상",
        "market": "KOSPI"
      },
      {
        "symbol": "003690",
        "name": "코리안리",
        "market": "KOSPI"
      },
      {
        "symbol": "088350",
        "name": "한화생명",
        "market": "KOSPI"
      },
      {
        "symbol": "031210",
        "name": "서울보증보험",
        "market": "KOSPI"
      },
      {
        "symbol": "000370",
        "name": "한화손해보험",
        "market": "KOSPI"
      },
      {
        "symbol": "085620",
        "name": "미래에셋생명",
        "market": "KOSPI"
      },
      {
        "symbol": "211050",
        "name": "인카금융서비스",
        "market": "KOSDAQ"
      },
      {
        "symbol": "000400",
        "name": "롯데손해보험",
        "market": "KOSPI"
      }
    ]
  },
  {
    "id": "securities-kr",
    "name": "증권 · 국내",
    "region": "kr",
    "category": "sector",
    "description": "증권·투자서비스",
    "sourceName": "KODEX 증권 구성 주식",
    "sourceUrl": "https://www.samsungfund.com/etf/product/view.do?id=2ETF15",
    "sourceDate": "2026-09-30",
    "sources": [
      {
        "name": "KODEX 증권 구성 주식",
        "url": "https://www.samsungfund.com/etf/product/view.do?id=2ETF15",
        "date": "2026-09-30"
      }
    ],
    "filterNote": "KRX 상장 회사와 대조한 국내 보통주만 포함 · 현금·ETF·파생상품 제외",
    "stocks": [
      {
        "symbol": "016360",
        "name": "삼성증권",
        "market": "KOSPI"
      },
      {
        "symbol": "071050",
        "name": "한국금융지주",
        "market": "KOSPI"
      },
      {
        "symbol": "006800",
        "name": "미래에셋증권",
        "market": "KOSPI"
      },
      {
        "symbol": "005940",
        "name": "NH투자증권",
        "market": "KOSPI"
      },
      {
        "symbol": "039490",
        "name": "키움증권",
        "market": "KOSPI"
      },
      {
        "symbol": "003540",
        "name": "대신증권",
        "market": "KOSPI"
      },
      {
        "symbol": "001720",
        "name": "신영증권",
        "market": "KOSPI"
      },
      {
        "symbol": "003530",
        "name": "한화투자증권",
        "market": "KOSPI"
      },
      {
        "symbol": "003470",
        "name": "유안타증권",
        "market": "KOSPI"
      },
      {
        "symbol": "001500",
        "name": "현대차증권",
        "market": "KOSPI"
      },
      {
        "symbol": "030610",
        "name": "교보증권",
        "market": "KOSPI"
      }
    ]
  },
  {
    "id": "materials-kr",
    "name": "철강·소재 · 국내",
    "region": "kr",
    "category": "sector",
    "description": "철강·금속 관련 기업",
    "sourceName": "KODEX 철강 구성 주식",
    "sourceUrl": "https://www.samsungfund.com/etf/product/view.do?id=2ETF23",
    "sourceDate": "2026-09-30",
    "sources": [
      {
        "name": "KODEX 철강 구성 주식",
        "url": "https://www.samsungfund.com/etf/product/view.do?id=2ETF23",
        "date": "2026-09-30"
      }
    ],
    "filterNote": "KRX 상장 회사와 대조한 국내 보통주만 포함 · 현금·ETF·파생상품 제외",
    "stocks": [
      {
        "symbol": "004020",
        "name": "현대제철",
        "market": "KOSPI"
      },
      {
        "symbol": "010130",
        "name": "고려아연",
        "market": "KOSPI"
      },
      {
        "symbol": "005490",
        "name": "POSCO홀딩스",
        "market": "KOSPI"
      },
      {
        "symbol": "103140",
        "name": "풍산",
        "market": "KOSPI"
      },
      {
        "symbol": "001430",
        "name": "세아베스틸지주",
        "market": "KOSPI"
      },
      {
        "symbol": "006110",
        "name": "삼아알미늄",
        "market": "KOSPI"
      },
      {
        "symbol": "295310",
        "name": "에이치브이엠",
        "market": "KOSDAQ"
      },
      {
        "symbol": "005810",
        "name": "풍산홀딩스",
        "market": "KOSPI"
      },
      {
        "symbol": "009520",
        "name": "포스코엠텍",
        "market": "KOSDAQ"
      },
      {
        "symbol": "016380",
        "name": "KG스틸",
        "market": "KOSPI"
      },
      {
        "symbol": "003030",
        "name": "세아제강지주",
        "market": "KOSPI"
      }
    ]
  },
  {
    "id": "consumer-kr",
    "name": "유통·소비재 · 국내",
    "region": "kr",
    "category": "sector",
    "description": "식품·생활용품·유통 등 필수소비재",
    "sourceName": "KODEX 필수소비재 구성 주식",
    "sourceUrl": "https://www.samsungfund.com/etf/product/view.do?id=2ETF80",
    "sourceDate": "2026-09-30",
    "sources": [
      {
        "name": "KODEX 필수소비재 구성 주식",
        "url": "https://www.samsungfund.com/etf/product/view.do?id=2ETF80",
        "date": "2026-09-30"
      }
    ],
    "filterNote": "KRX 상장 회사와 대조한 국내 보통주만 포함 · 현금·ETF·파생상품 제외",
    "stocks": [
      {
        "symbol": "033780",
        "name": "KT&G",
        "market": "KOSPI"
      },
      {
        "symbol": "278470",
        "name": "에이피알",
        "market": "KOSPI"
      },
      {
        "symbol": "003230",
        "name": "삼양식품",
        "market": "KOSPI"
      },
      {
        "symbol": "090430",
        "name": "아모레퍼시픽",
        "market": "KOSPI"
      },
      {
        "symbol": "161890",
        "name": "한국콜마",
        "market": "KOSPI"
      },
      {
        "symbol": "051900",
        "name": "LG생활건강",
        "market": "KOSPI"
      },
      {
        "symbol": "271560",
        "name": "오리온",
        "market": "KOSPI"
      },
      {
        "symbol": "192820",
        "name": "코스맥스",
        "market": "KOSPI"
      },
      {
        "symbol": "483650",
        "name": "달바글로벌",
        "market": "KOSPI"
      },
      {
        "symbol": "139480",
        "name": "이마트",
        "market": "KOSPI"
      },
      {
        "symbol": "097950",
        "name": "CJ제일제당",
        "market": "KOSPI"
      },
      {
        "symbol": "004370",
        "name": "농심",
        "market": "KOSPI"
      },
      {
        "symbol": "282330",
        "name": "BGF리테일",
        "market": "KOSPI"
      },
      {
        "symbol": "026960",
        "name": "동서",
        "market": "KOSPI"
      },
      {
        "symbol": "007070",
        "name": "GS리테일",
        "market": "KOSPI"
      },
      {
        "symbol": "002790",
        "name": "아모레퍼시픽홀딩스",
        "market": "KOSPI"
      },
      {
        "symbol": "048410",
        "name": "현대바이오",
        "market": "KOSDAQ"
      },
      {
        "symbol": "001800",
        "name": "오리온홀딩스",
        "market": "KOSPI"
      },
      {
        "symbol": "003380",
        "name": "하림지주",
        "market": "KOSDAQ"
      },
      {
        "symbol": "000080",
        "name": "하이트진로",
        "market": "KOSPI"
      },
      {
        "symbol": "006040",
        "name": "동원산업",
        "market": "KOSPI"
      },
      {
        "symbol": "005300",
        "name": "롯데칠성",
        "market": "KOSPI"
      },
      {
        "symbol": "280360",
        "name": "롯데웰푸드",
        "market": "KOSPI"
      },
      {
        "symbol": "016790",
        "name": "현대사료",
        "market": "KOSDAQ"
      }
    ]
  },
  {
    "id": "ai-us",
    "name": "AI·빅데이터 · 미국",
    "region": "us",
    "category": "theme",
    "description": "AI·빅데이터 관련 기업 · 미국 상장 구성 주식",
    "sourceName": "Global X AIQ 구성 주식",
    "sourceUrl": "https://www.globalxetfs.com/funds/aiq",
    "sourceDate": "2026-09-29",
    "sources": [
      {
        "name": "Global X AIQ 구성 주식",
        "url": "https://www.globalxetfs.com/funds/aiq",
        "date": "2026-09-29",
        "downloadUrl": "https://assets.globalxetfs.com/funds/holdings/aiq_full-holdings_20260929.csv"
      }
    ],
    "filterNote": "Nasdaq Trader 상장 목록과 대조 · 미국 상장 주식·ADR만 포함 · 해외 현지 주식·현금·ETF·파생상품 제외",
    "stocks": [
      {
        "symbol": "PLTR",
        "name": "PALANTIR TECHNOLOGIES INC-A",
        "market": "NASDAQ"
      },
      {
        "symbol": "MSFT",
        "name": "MICROSOFT CORP",
        "market": "NASDAQ"
      },
      {
        "symbol": "SPCX",
        "name": "SPACE EXPLORATION TECHN-CL A",
        "market": "NASDAQ"
      },
      {
        "symbol": "META",
        "name": "META PLATFORMS INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "INTC",
        "name": "INTEL CORP",
        "market": "NASDAQ"
      },
      {
        "symbol": "ORCL",
        "name": "ORACLE CORP",
        "market": "NYSE"
      },
      {
        "symbol": "AMD",
        "name": "ADVANCED MICRO DEVICES",
        "market": "NASDAQ"
      },
      {
        "symbol": "TSLA",
        "name": "TESLA INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "TSM",
        "name": "TAIWAN SEMICONDUCTOR-SP ADR",
        "market": "NYSE"
      },
      {
        "symbol": "NVDA",
        "name": "NVIDIA CORP",
        "market": "NASDAQ"
      },
      {
        "symbol": "MU",
        "name": "MICRON TECHNOLOGY INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "GOOGL",
        "name": "ALPHABET INC-CL A",
        "market": "NASDAQ"
      },
      {
        "symbol": "AMZN",
        "name": "AMAZON.COM INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "AAPL",
        "name": "APPLE INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "NFLX",
        "name": "NETFLIX INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "CSCO",
        "name": "CISCO SYSTEMS INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "AVGO",
        "name": "BROADCOM INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "SAP",
        "name": "SAP SE-SPONSORED ADR",
        "market": "NYSE"
      },
      {
        "symbol": "BABA",
        "name": "ALIBABA GROUP HOLDING-SP ADR",
        "market": "NYSE"
      },
      {
        "symbol": "MRVL",
        "name": "MARVELL TECHNOLOGY INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "IBM",
        "name": "INTL BUSINESS MACHINES CORP",
        "market": "NYSE"
      },
      {
        "symbol": "STX",
        "name": "SEAGATE TECHNOLOGY HOLDINGS",
        "market": "NASDAQ"
      },
      {
        "symbol": "QCOM",
        "name": "QUALCOMM INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "CRM",
        "name": "SALESFORCE INC",
        "market": "NYSE"
      },
      {
        "symbol": "SHOP",
        "name": "SHOPIFY INC - CLASS A",
        "market": "NASDAQ"
      },
      {
        "symbol": "UBER",
        "name": "UBER TECHNOLOGIES INC",
        "market": "NYSE"
      },
      {
        "symbol": "NOW",
        "name": "SERVICENOW INC",
        "market": "NYSE"
      },
      {
        "symbol": "SNOW",
        "name": "SNOWFLAKE INC",
        "market": "NYSE"
      },
      {
        "symbol": "ACN",
        "name": "ACCENTURE PLC-CL A",
        "market": "NYSE"
      },
      {
        "symbol": "APP",
        "name": "APPLOVIN CORP-CLASS A",
        "market": "NASDAQ"
      },
      {
        "symbol": "ADBE",
        "name": "ADOBE INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "CDNS",
        "name": "CADENCE DESIGN SYS INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "DDOG",
        "name": "DATADOG INC - CLASS A",
        "market": "NASDAQ"
      },
      {
        "symbol": "HPE",
        "name": "HEWLETT PACKARD ENTERPRISE",
        "market": "NYSE"
      },
      {
        "symbol": "SNPS",
        "name": "SYNOPSYS INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "NXPI",
        "name": "NXP SEMICONDUCTORS NV",
        "market": "NASDAQ"
      },
      {
        "symbol": "NOK",
        "name": "NOKIA CORP-SPON ADR",
        "market": "NYSE"
      },
      {
        "symbol": "TWLO",
        "name": "TWILIO INC - A",
        "market": "NYSE"
      },
      {
        "symbol": "OKTA",
        "name": "OKTA INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "WDAY",
        "name": "WORKDAY INC-CLASS A",
        "market": "NASDAQ"
      },
      {
        "symbol": "ZBRA",
        "name": "ZEBRA TECHNOLOGIES CORP-CL A",
        "market": "NASDAQ"
      },
      {
        "symbol": "WIX",
        "name": "WIX.COM LTD",
        "market": "NASDAQ"
      },
      {
        "symbol": "ZS",
        "name": "ZSCALER INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "DT",
        "name": "DYNATRACE INC",
        "market": "NYSE"
      },
      {
        "symbol": "SMCI",
        "name": "SUPER MICRO COMPUTER INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "AI",
        "name": "C3.AI INC-A",
        "market": "NYSE"
      },
      {
        "symbol": "PEGA",
        "name": "PEGASYSTEMS INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "CLS",
        "name": "CELESTICA INC",
        "market": "NYSE"
      },
      {
        "symbol": "TRI",
        "name": "THOMSON REUTERS CORP",
        "market": "NASDAQ"
      },
      {
        "symbol": "SNAP",
        "name": "SNAP INC - A",
        "market": "NYSE"
      },
      {
        "symbol": "PATH",
        "name": "UIPATH INC - CLASS A",
        "market": "NYSE"
      },
      {
        "symbol": "CCC",
        "name": "CCC INTELLIGENT SOLUTIONS HO",
        "market": "NASDAQ"
      },
      {
        "symbol": "CRWV",
        "name": "COREWEAVE INC-CL A",
        "market": "NASDAQ"
      },
      {
        "symbol": "DXC",
        "name": "DXC TECHNOLOGY CO",
        "market": "NYSE"
      },
      {
        "symbol": "GLOB",
        "name": "GLOBANT SA",
        "market": "NYSE"
      },
      {
        "symbol": "QUBT",
        "name": "QUANTUM COMPUTING INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "GEHC",
        "name": "GE HEALTHCARE TECHNOLOGY",
        "market": "NASDAQ"
      },
      {
        "symbol": "G",
        "name": "GENPACT LTD",
        "market": "NYSE"
      },
      {
        "symbol": "TDC",
        "name": "TERADATA CORP",
        "market": "NYSE"
      },
      {
        "symbol": "ERIC",
        "name": "ERICSSON (LM) TEL-SP ADR",
        "market": "NASDAQ"
      },
      {
        "symbol": "AMBA",
        "name": "AMBARELLA INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "SOUN",
        "name": "SOUNDHOUND AI INC-A",
        "market": "NASDAQ"
      },
      {
        "symbol": "PONY",
        "name": "PONY AI INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "EFX",
        "name": "EQUIFAX INC",
        "market": "NYSE"
      },
      {
        "symbol": "BIDU",
        "name": "BAIDU INC - SPON ADR",
        "market": "NASDAQ"
      },
      {
        "symbol": "HUT",
        "name": "HUT 8 CORP",
        "market": "NASDAQ"
      }
    ]
  },
  {
    "id": "datacenter-us",
    "name": "데이터센터·디지털인프라 · 미국",
    "region": "us",
    "category": "theme",
    "description": "데이터센터·디지털인프라 관련 기업 · 미국 상장 구성 주식",
    "sourceName": "Global X DTCR 구성 주식",
    "sourceUrl": "https://www.globalxetfs.com/funds/dtcr",
    "sourceDate": "2026-09-29",
    "sources": [
      {
        "name": "Global X DTCR 구성 주식",
        "url": "https://www.globalxetfs.com/funds/dtcr",
        "date": "2026-09-29",
        "downloadUrl": "https://assets.globalxetfs.com/funds/holdings/dtcr_full-holdings_20260929.csv"
      }
    ],
    "filterNote": "Nasdaq Trader 상장 목록과 대조 · 미국 상장 주식·ADR만 포함 · 해외 현지 주식·현금·ETF·파생상품 제외",
    "stocks": [
      {
        "symbol": "DLR",
        "name": "DIGITAL REALTY TRUST INC",
        "market": "NYSE"
      },
      {
        "symbol": "EQIX",
        "name": "EQUINIX INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "AMT",
        "name": "AMERICAN TOWER CORP",
        "market": "NYSE"
      },
      {
        "symbol": "CCI",
        "name": "CROWN CASTLE INC",
        "market": "NYSE"
      },
      {
        "symbol": "GDS",
        "name": "GDS HOLDINGS LTD - ADR",
        "market": "NASDAQ"
      },
      {
        "symbol": "APLD",
        "name": "APPLIED DIGITAL CORP",
        "market": "NASDAQ"
      },
      {
        "symbol": "SBAC",
        "name": "SBA COMMUNICATIONS CORP",
        "market": "NASDAQ"
      },
      {
        "symbol": "SMCI",
        "name": "SUPER MICRO COMPUTER INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "UNIT",
        "name": "UNITI GROUP INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "HPE",
        "name": "HEWLETT PACKARD ENTERPRISE",
        "market": "NYSE"
      },
      {
        "symbol": "MRVL",
        "name": "MARVELL TECHNOLOGY INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "VNET",
        "name": "VNET GROUP INCORPORATION",
        "market": "NASDAQ"
      },
      {
        "symbol": "MU",
        "name": "MICRON TECHNOLOGY INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "AMD",
        "name": "ADVANCED MICRO DEVICES",
        "market": "NASDAQ"
      },
      {
        "symbol": "INTC",
        "name": "INTEL CORP",
        "market": "NASDAQ"
      },
      {
        "symbol": "NVDA",
        "name": "NVIDIA CORP",
        "market": "NASDAQ"
      },
      {
        "symbol": "MCHP",
        "name": "MICROCHIP TECHNOLOGY INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "AVGO",
        "name": "BROADCOM INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "WYFI",
        "name": "WHITEFIBER INC",
        "market": "NASDAQ"
      }
    ]
  },
  {
    "id": "power-us",
    "name": "전력·전력설비 · 미국",
    "region": "us",
    "category": "theme",
    "description": "전력·전력설비 관련 기업 · 미국 상장 구성 주식",
    "sourceName": "Global X ZAP 구성 주식",
    "sourceUrl": "https://www.globalxetfs.com/funds/zap",
    "sourceDate": "2026-09-29",
    "sources": [
      {
        "name": "Global X ZAP 구성 주식",
        "url": "https://www.globalxetfs.com/funds/zap",
        "date": "2026-09-29",
        "downloadUrl": "https://assets.globalxetfs.com/funds/holdings/zap_full-holdings_20260929.csv"
      }
    ],
    "filterNote": "Nasdaq Trader 상장 목록과 대조 · 미국 상장 주식·ADR만 포함 · 해외 현지 주식·현금·ETF·파생상품 제외",
    "stocks": [
      {
        "symbol": "EVGO",
        "name": "EVGO INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "BE",
        "name": "BLOOM ENERGY CORP- A",
        "market": "NYSE"
      },
      {
        "symbol": "PWR",
        "name": "QUANTA SERVICES INC",
        "market": "NYSE"
      },
      {
        "symbol": "ETN",
        "name": "EATON CORP PLC",
        "market": "NYSE"
      },
      {
        "symbol": "AME",
        "name": "AMETEK INC",
        "market": "NYSE"
      },
      {
        "symbol": "D",
        "name": "DOMINION ENERGY INC",
        "market": "NYSE"
      },
      {
        "symbol": "ED",
        "name": "CONSOLIDATED EDISON INC",
        "market": "NYSE"
      },
      {
        "symbol": "CEG",
        "name": "CONSTELLATION ENERGY",
        "market": "NASDAQ"
      },
      {
        "symbol": "AEP",
        "name": "AMERICAN ELECTRIC POWER",
        "market": "NASDAQ"
      },
      {
        "symbol": "DUK",
        "name": "DUKE ENERGY CORP",
        "market": "NYSE"
      },
      {
        "symbol": "SO",
        "name": "SOUTHERN CO/THE",
        "market": "NYSE"
      },
      {
        "symbol": "XEL",
        "name": "XCEL ENERGY INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "EXC",
        "name": "EXELON CORP",
        "market": "NASDAQ"
      },
      {
        "symbol": "ETR",
        "name": "ENTERGY CORP",
        "market": "NYSE"
      },
      {
        "symbol": "NGG",
        "name": "NATIONAL GRID PLC-SP ADR",
        "market": "NYSE"
      },
      {
        "symbol": "VST",
        "name": "VISTRA CORP.",
        "market": "NYSE"
      },
      {
        "symbol": "PEG",
        "name": "PUBLIC SERVICE ENTERPRISE GP",
        "market": "NYSE"
      },
      {
        "symbol": "NEE",
        "name": "NEXTERA ENERGY INC",
        "market": "NYSE"
      },
      {
        "symbol": "AEE",
        "name": "AMEREN CORPORATION",
        "market": "NYSE"
      },
      {
        "symbol": "FE",
        "name": "FIRSTENERGY CORP",
        "market": "NYSE"
      },
      {
        "symbol": "HUBB",
        "name": "HUBBELL INC",
        "market": "NYSE"
      },
      {
        "symbol": "ES",
        "name": "EVERSOURCE ENERGY",
        "market": "NYSE"
      },
      {
        "symbol": "EIX",
        "name": "EDISON INTERNATIONAL",
        "market": "NYSE"
      },
      {
        "symbol": "EVRG",
        "name": "EVERGY INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "LNT",
        "name": "ALLIANT ENERGY CORP",
        "market": "NASDAQ"
      },
      {
        "symbol": "EMA",
        "name": "EMERA INC",
        "market": "NYSE"
      },
      {
        "symbol": "TLN",
        "name": "TALEN ENERGY CORP",
        "market": "NASDAQ"
      },
      {
        "symbol": "MTZ",
        "name": "MASTEC INC",
        "market": "NYSE"
      },
      {
        "symbol": "PNW",
        "name": "PINNACLE WEST CAPITAL",
        "market": "NYSE"
      },
      {
        "symbol": "OGE",
        "name": "OGE ENERGY CORP",
        "market": "NYSE"
      },
      {
        "symbol": "IDA",
        "name": "IDACORP INC",
        "market": "NYSE"
      },
      {
        "symbol": "ENS",
        "name": "ENERSYS",
        "market": "NYSE"
      },
      {
        "symbol": "TXNM",
        "name": "TXNM ENERGY INC",
        "market": "NYSE"
      },
      {
        "symbol": "ORA",
        "name": "ORMAT TECHNOLOGIES INC",
        "market": "NYSE"
      },
      {
        "symbol": "POR",
        "name": "PORTLAND GENERAL ELECTRIC CO",
        "market": "NYSE"
      },
      {
        "symbol": "NWE",
        "name": "NORTHWESTERN ENERGY GROUP",
        "market": "NASDAQ"
      },
      {
        "symbol": "AVA",
        "name": "AVISTA CORP",
        "market": "NYSE"
      },
      {
        "symbol": "CWEN",
        "name": "CLEARWAY ENERGY INC-C",
        "market": "NYSE"
      },
      {
        "symbol": "PLUG",
        "name": "PLUG POWER INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "HE",
        "name": "HAWAIIAN ELECTRIC INDS",
        "market": "NYSE"
      },
      {
        "symbol": "SMR",
        "name": "NUSCALE POWER CORP",
        "market": "NYSE"
      },
      {
        "symbol": "AMSC",
        "name": "AMERICAN SUPERCONDUCTOR CORP",
        "market": "NASDAQ"
      },
      {
        "symbol": "FCEL",
        "name": "FUELCELL ENERGY INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "EOSE",
        "name": "EOS ENERGY ENTERPRISES INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "AMRC",
        "name": "AMERESCO INC-CL A",
        "market": "NYSE"
      }
    ]
  },
  {
    "id": "robotics-us",
    "name": "로봇·자동화 · 미국",
    "region": "us",
    "category": "theme",
    "description": "로봇·자동화 관련 기업 · 미국 상장 구성 주식",
    "sourceName": "Global X BOTZ 구성 주식",
    "sourceUrl": "https://www.globalxetfs.com/funds/botz",
    "sourceDate": "2026-09-29",
    "sources": [
      {
        "name": "Global X BOTZ 구성 주식",
        "url": "https://www.globalxetfs.com/funds/botz",
        "date": "2026-09-29",
        "downloadUrl": "https://assets.globalxetfs.com/funds/holdings/botz_full-holdings_20260929.csv"
      }
    ],
    "filterNote": "Nasdaq Trader 상장 목록과 대조 · 미국 상장 주식·ADR만 포함 · 해외 현지 주식·현금·ETF·파생상품 제외",
    "stocks": [
      {
        "symbol": "ISRG",
        "name": "INTUITIVE SURGICAL INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "NVDA",
        "name": "NVIDIA CORP",
        "market": "NASDAQ"
      },
      {
        "symbol": "CGNX",
        "name": "COGNEX CORP",
        "market": "NASDAQ"
      },
      {
        "symbol": "AUR",
        "name": "AURORA INNOVATION INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "GOOGL",
        "name": "ALPHABET INC-CL A",
        "market": "NASDAQ"
      },
      {
        "symbol": "TSLA",
        "name": "TESLA INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "DE",
        "name": "DEERE & CO",
        "market": "NYSE"
      },
      {
        "symbol": "SYM",
        "name": "SYMBOTIC INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "ROK",
        "name": "ROCKWELL AUTOMATION INC",
        "market": "NYSE"
      },
      {
        "symbol": "OUST",
        "name": "OUSTER INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "PONY",
        "name": "PONY AI INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "BIDU",
        "name": "BAIDU INC - SPON ADR",
        "market": "NASDAQ"
      },
      {
        "symbol": "HSAI",
        "name": "HESAI GROUP",
        "market": "NASDAQ"
      },
      {
        "symbol": "ALNT",
        "name": "ALLIENT INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "WRD",
        "name": "WERIDE INC-ADR",
        "market": "NASDAQ"
      },
      {
        "symbol": "OMCL",
        "name": "OMNICELL INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "UMAC",
        "name": "UNUSUAL MACHINES INC /US",
        "market": "AMEX"
      },
      {
        "symbol": "PRCT",
        "name": "PROCEPT BIOROBOTICS CORP",
        "market": "NASDAQ"
      },
      {
        "symbol": "AVEX",
        "name": "AEVEX CORP-CL A",
        "market": "NYSE"
      },
      {
        "symbol": "XPEV",
        "name": "XPENG INC - ADR",
        "market": "NYSE"
      },
      {
        "symbol": "NOVT",
        "name": "NOVANTA INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "KDK",
        "name": "KODIAK AI INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "SERV",
        "name": "SERVE ROBOTICS INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "RR",
        "name": "RICHTECH ROBOTICS INC-CL B",
        "market": "NASDAQ"
      },
      {
        "symbol": "EH",
        "name": "EHANG HOLDINGS LTD-SPS ADR",
        "market": "NASDAQ"
      }
    ]
  },
  {
    "id": "battery-us",
    "name": "2차전지·배터리 · 미국",
    "region": "us",
    "category": "theme",
    "description": "2차전지·배터리 관련 기업 · 미국 상장 구성 주식",
    "sourceName": "Global X LIT 구성 주식",
    "sourceUrl": "https://www.globalxetfs.com/funds/lit",
    "sourceDate": "2026-09-29",
    "sources": [
      {
        "name": "Global X LIT 구성 주식",
        "url": "https://www.globalxetfs.com/funds/lit",
        "date": "2026-09-29",
        "downloadUrl": "https://assets.globalxetfs.com/funds/holdings/lit_full-holdings_20260929.csv"
      }
    ],
    "filterNote": "Nasdaq Trader 상장 목록과 대조 · 미국 상장 주식·ADR만 포함 · 해외 현지 주식·현금·ETF·파생상품 제외",
    "stocks": [
      {
        "symbol": "RIO",
        "name": "RIO TINTO PLC-SPON ADR",
        "market": "NYSE"
      },
      {
        "symbol": "TSLA",
        "name": "TESLA INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "ALB",
        "name": "ALBEMARLE CORP",
        "market": "NYSE"
      },
      {
        "symbol": "SQM",
        "name": "QUIMICA Y MINERA CHIL-SP ADR",
        "market": "NYSE"
      },
      {
        "symbol": "ENS",
        "name": "ENERSYS",
        "market": "NYSE"
      },
      {
        "symbol": "LCID",
        "name": "LUCID GROUP INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "SGML",
        "name": "SIGMA LITHIUM CORP",
        "market": "NASDAQ"
      }
    ]
  },
  {
    "id": "defense-us",
    "name": "방산·항공우주 · 미국",
    "region": "us",
    "category": "theme",
    "description": "방산·항공우주 관련 기업 · 미국 상장 구성 주식",
    "sourceName": "Global X SHLD 구성 주식",
    "sourceUrl": "https://www.globalxetfs.com/funds/shld",
    "sourceDate": "2026-09-29",
    "sources": [
      {
        "name": "Global X SHLD 구성 주식",
        "url": "https://www.globalxetfs.com/funds/shld",
        "date": "2026-09-29",
        "downloadUrl": "https://assets.globalxetfs.com/funds/holdings/shld_full-holdings_20260929.csv"
      }
    ],
    "filterNote": "Nasdaq Trader 상장 목록과 대조 · 미국 상장 주식·ADR만 포함 · 해외 현지 주식·현금·ETF·파생상품 제외",
    "stocks": [
      {
        "symbol": "PLTR",
        "name": "PALANTIR TECHNOLOGIES INC-A",
        "market": "NASDAQ"
      },
      {
        "symbol": "RTX",
        "name": "RTX CORPORATION",
        "market": "NYSE"
      },
      {
        "symbol": "GD",
        "name": "GENERAL DYNAMICS CORP",
        "market": "NYSE"
      },
      {
        "symbol": "LMT",
        "name": "LOCKHEED MARTIN CORP",
        "market": "NYSE"
      },
      {
        "symbol": "NOC",
        "name": "NORTHROP GRUMMAN CORP",
        "market": "NYSE"
      },
      {
        "symbol": "LHX",
        "name": "L3HARRIS TECHNOLOGIES INC",
        "market": "NYSE"
      },
      {
        "symbol": "LDOS",
        "name": "LEIDOS HOLDINGS INC",
        "market": "NYSE"
      },
      {
        "symbol": "BWXT",
        "name": "BWX TECHNOLOGIES INC",
        "market": "NYSE"
      },
      {
        "symbol": "HII",
        "name": "HUNTINGTON INGALLS INDUSTRIE",
        "market": "NYSE"
      },
      {
        "symbol": "KTOS",
        "name": "KRATOS DEFENSE & SECURITY",
        "market": "NASDAQ"
      },
      {
        "symbol": "AVAV",
        "name": "AEROVIRONMENT INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "MRCY",
        "name": "MERCURY SYSTEMS INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "PL",
        "name": "PLANET LABS PBC",
        "market": "NYSE"
      },
      {
        "symbol": "PSN",
        "name": "PARSONS CORP",
        "market": "NYSE"
      },
      {
        "symbol": "AMTM",
        "name": "AMENTUM HOLDINGS INC",
        "market": "NYSE"
      },
      {
        "symbol": "KRMN",
        "name": "KARMAN HOLDINGS INC",
        "market": "NYSE"
      },
      {
        "symbol": "OSIS",
        "name": "OSI SYSTEMS INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "VOYG",
        "name": "VOYAGER TECHNOLOGIES INC-A",
        "market": "NYSE"
      },
      {
        "symbol": "BBAI",
        "name": "BIGBEAR.AI HOLDINGS INC",
        "market": "NYSE"
      },
      {
        "symbol": "YSS",
        "name": "YORK SPACE SYSTEMS INC",
        "market": "NYSE"
      },
      {
        "symbol": "RCAT",
        "name": "RED CAT HOLDINGS INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "BKSY",
        "name": "BLACKSKY TECHNOLOGY INC",
        "market": "NYSE"
      }
    ]
  },
  {
    "id": "biotech-us",
    "name": "바이오·유전체 · 미국",
    "region": "us",
    "category": "theme",
    "description": "바이오·유전체 관련 기업 · 미국 상장 구성 주식",
    "sourceName": "Global X GNOM 구성 주식",
    "sourceUrl": "https://www.globalxetfs.com/funds/gnom",
    "sourceDate": "2026-09-29",
    "sources": [
      {
        "name": "Global X GNOM 구성 주식",
        "url": "https://www.globalxetfs.com/funds/gnom",
        "date": "2026-09-29",
        "downloadUrl": "https://assets.globalxetfs.com/funds/holdings/gnom_full-holdings_20260929.csv"
      }
    ],
    "filterNote": "Nasdaq Trader 상장 목록과 대조 · 미국 상장 주식·ADR만 포함 · 해외 현지 주식·현금·ETF·파생상품 제외",
    "stocks": [
      {
        "symbol": "MRNA",
        "name": "MODERNA INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "TWST",
        "name": "TWIST BIOSCIENCE CORP",
        "market": "NASDAQ"
      },
      {
        "symbol": "TXG",
        "name": "10X GENOMICS INC-CLASS A",
        "market": "NASDAQ"
      },
      {
        "symbol": "ILMN",
        "name": "ILLUMINA INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "NTRA",
        "name": "NATERA INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "GH",
        "name": "GUARDANT HEALTH INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "TECH",
        "name": "BIO-TECHNE CORP",
        "market": "NASDAQ"
      },
      {
        "symbol": "VRTX",
        "name": "VERTEX PHARMACEUTICALS INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "QGEN",
        "name": "QIAGEN N.V.",
        "market": "NYSE"
      },
      {
        "symbol": "BMRN",
        "name": "BIOMARIN PHARMACEUTICAL INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "CRSP",
        "name": "CRISPR THERAPEUTICS AG",
        "market": "NASDAQ"
      },
      {
        "symbol": "CAI",
        "name": "CARIS LIFE SCIENCES INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "VCYT",
        "name": "VERACYTE INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "BNTX",
        "name": "BIONTECH SE-ADR",
        "market": "NASDAQ"
      },
      {
        "symbol": "ARWR",
        "name": "ARROWHEAD PHARMACEUTICALS IN",
        "market": "NASDAQ"
      },
      {
        "symbol": "PRAX",
        "name": "PRAXIS PRECISION MEDICINES I",
        "market": "NASDAQ"
      },
      {
        "symbol": "CDNA",
        "name": "CAREDX INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "LEGN",
        "name": "LEGEND BIOTECH CORP-ADR",
        "market": "NASDAQ"
      },
      {
        "symbol": "LLY",
        "name": "ELI LILLY & CO",
        "market": "NYSE"
      },
      {
        "symbol": "BLLN",
        "name": "BILLIONTOONE INC CL A",
        "market": "NASDAQ"
      },
      {
        "symbol": "BEAM",
        "name": "BEAM THERAPEUTICS INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "GILD",
        "name": "GILEAD SCIENCES INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "WGS",
        "name": "GENEDX HOLDINGS CORP",
        "market": "NASDAQ"
      },
      {
        "symbol": "SRPT",
        "name": "SAREPTA THERAPEUTICS INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "DHR",
        "name": "DANAHER CORP",
        "market": "NYSE"
      },
      {
        "symbol": "RARE",
        "name": "ULTRAGENYX PHARMACEUTICAL IN",
        "market": "NASDAQ"
      },
      {
        "symbol": "QURE",
        "name": "UNIQURE NV",
        "market": "NASDAQ"
      },
      {
        "symbol": "NTLA",
        "name": "INTELLIA THERAPEUTICS INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "BMY",
        "name": "BRISTOL-MYERS SQUIBB CO",
        "market": "NYSE"
      },
      {
        "symbol": "VIR",
        "name": "VIR BIOTECHNOLOGY INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "STOK",
        "name": "STOKE THERAPEUTICS INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "PSNL",
        "name": "PERSONALIS INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "MRVI",
        "name": "MARAVAI LIFESCIENCES HLDGS-A",
        "market": "NASDAQ"
      },
      {
        "symbol": "WVE",
        "name": "WAVE LIFE SCIENCES INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "PACB",
        "name": "PACIFIC BIOSCIENCES OF CALIF",
        "market": "NASDAQ"
      },
      {
        "symbol": "A",
        "name": "AGILENT TECHNOLOGIES INC",
        "market": "NYSE"
      },
      {
        "symbol": "BRKR",
        "name": "BRUKER CORP",
        "market": "NASDAQ"
      },
      {
        "symbol": "FLGT",
        "name": "FULGENT GENETICS INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "MLAB",
        "name": "MESA LABORATORIES INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "MYGN",
        "name": "MYRIAD GENETICS INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "RGNX",
        "name": "REGENXBIO INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "DGX",
        "name": "QUEST DIAGNOSTICS INC",
        "market": "NYSE"
      },
      {
        "symbol": "BNTC",
        "name": "BENITEC BIOPHARMA INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "PRME",
        "name": "PRIME MEDICINE INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "RCKT",
        "name": "ROCKET PHARMACEUTICALS INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "EDIT",
        "name": "EDITAS MEDICINE INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "LAB",
        "name": "STANDARD BIOTOOLS INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "CRBU",
        "name": "CARIBOU BIOSCIENCES INC",
        "market": "NASDAQ"
      }
    ]
  },
  {
    "id": "automotive-us",
    "name": "자동차·전기차 · 미국",
    "region": "us",
    "category": "theme",
    "description": "자동차·전기차 관련 기업 · 미국 상장 구성 주식",
    "sourceName": "Global X DRIV 구성 주식",
    "sourceUrl": "https://www.globalxetfs.com/funds/driv",
    "sourceDate": "2026-09-29",
    "sources": [
      {
        "name": "Global X DRIV 구성 주식",
        "url": "https://www.globalxetfs.com/funds/driv",
        "date": "2026-09-29",
        "downloadUrl": "https://assets.globalxetfs.com/funds/holdings/driv_full-holdings_20260929.csv"
      }
    ],
    "filterNote": "Nasdaq Trader 상장 목록과 대조 · 미국 상장 주식·ADR만 포함 · 해외 현지 주식·현금·ETF·파생상품 제외",
    "stocks": [
      {
        "symbol": "MSFT",
        "name": "MICROSOFT CORP",
        "market": "NASDAQ"
      },
      {
        "symbol": "INTC",
        "name": "INTEL CORP",
        "market": "NASDAQ"
      },
      {
        "symbol": "NVDA",
        "name": "NVIDIA CORP",
        "market": "NASDAQ"
      },
      {
        "symbol": "GOOGL",
        "name": "ALPHABET INC-CL A",
        "market": "NASDAQ"
      },
      {
        "symbol": "TSLA",
        "name": "TESLA INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "QCOM",
        "name": "QUALCOMM INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "BE",
        "name": "BLOOM ENERGY CORP- A",
        "market": "NYSE"
      },
      {
        "symbol": "SWKS",
        "name": "SKYWORKS SOLUTIONS INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "GM",
        "name": "GENERAL MOTORS CO",
        "market": "NYSE"
      },
      {
        "symbol": "NBIS",
        "name": "NEBIUS GROUP NV",
        "market": "NASDAQ"
      },
      {
        "symbol": "WAB",
        "name": "WABTEC CORP",
        "market": "NYSE"
      },
      {
        "symbol": "COHR",
        "name": "COHERENT CORP",
        "market": "NYSE"
      },
      {
        "symbol": "NXPI",
        "name": "NXP SEMICONDUCTORS NV",
        "market": "NASDAQ"
      },
      {
        "symbol": "F",
        "name": "FORD MOTOR CO",
        "market": "NYSE"
      },
      {
        "symbol": "ITT",
        "name": "ITT INC",
        "market": "NYSE"
      },
      {
        "symbol": "SITM",
        "name": "SITIME CORP",
        "market": "NASDAQ"
      },
      {
        "symbol": "ATI",
        "name": "ATI INC",
        "market": "NYSE"
      },
      {
        "symbol": "ON",
        "name": "ON SEMICONDUCTOR",
        "market": "NASDAQ"
      },
      {
        "symbol": "AMBA",
        "name": "AMBARELLA INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "DCH",
        "name": "DAUCH CORPORATION",
        "market": "NYSE"
      },
      {
        "symbol": "SQM",
        "name": "QUIMICA Y MINERA CHIL-SP ADR",
        "market": "NYSE"
      },
      {
        "symbol": "HY",
        "name": "HYSTER-YALE INC",
        "market": "NYSE"
      },
      {
        "symbol": "ALB",
        "name": "ALBEMARLE CORP",
        "market": "NYSE"
      },
      {
        "symbol": "BIDU",
        "name": "BAIDU INC - SPON ADR",
        "market": "NASDAQ"
      },
      {
        "symbol": "ENS",
        "name": "ENERSYS",
        "market": "NYSE"
      },
      {
        "symbol": "THRM",
        "name": "GENTHERM INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "CBT",
        "name": "CABOT CORP",
        "market": "NYSE"
      },
      {
        "symbol": "PLUG",
        "name": "PLUG POWER INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "BB",
        "name": "BLACKBERRY LTD",
        "market": "NYSE"
      },
      {
        "symbol": "AMPX",
        "name": "AMPRIUS TECHNOLOGIES INC",
        "market": "NYSE"
      },
      {
        "symbol": "VC",
        "name": "VISTEON CORP",
        "market": "NASDAQ"
      },
      {
        "symbol": "MBLY",
        "name": "MOBILEYE GLOBAL INC-A",
        "market": "NASDAQ"
      },
      {
        "symbol": "ALGM",
        "name": "ALLEGRO MICROSYSTEMS INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "AEVA",
        "name": "AEVA TECHNOLOGIES INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "INDI",
        "name": "INDIE SEMICONDUCTOR INC-A",
        "market": "NASDAQ"
      },
      {
        "symbol": "XPEV",
        "name": "XPENG INC - ADR",
        "market": "NYSE"
      },
      {
        "symbol": "QS",
        "name": "QUANTUMSCAPE CORP",
        "market": "NASDAQ"
      },
      {
        "symbol": "NIO",
        "name": "NIO INC - ADR",
        "market": "NYSE"
      },
      {
        "symbol": "LCID",
        "name": "LUCID GROUP INC",
        "market": "NASDAQ"
      }
    ]
  },
  {
    "id": "nuclear-us",
    "name": "원자력·우라늄 · 미국",
    "region": "us",
    "category": "theme",
    "description": "원자력·우라늄 관련 기업 · 미국 상장 구성 주식",
    "sourceName": "Global X URA 구성 주식",
    "sourceUrl": "https://www.globalxetfs.com/funds/ura",
    "sourceDate": "2026-09-29",
    "sources": [
      {
        "name": "Global X URA 구성 주식",
        "url": "https://www.globalxetfs.com/funds/ura",
        "date": "2026-09-29",
        "downloadUrl": "https://assets.globalxetfs.com/funds/holdings/ura_full-holdings_20260929.csv"
      }
    ],
    "filterNote": "Nasdaq Trader 상장 목록과 대조 · 미국 상장 주식·ADR만 포함 · 해외 현지 주식·현금·ETF·파생상품 제외",
    "stocks": [
      {
        "symbol": "OKLO",
        "name": "OKLO INC",
        "market": "NYSE"
      },
      {
        "symbol": "UEC",
        "name": "URANIUM ENERGY CORP",
        "market": "AMEX"
      },
      {
        "symbol": "SMR",
        "name": "NUSCALE POWER CORP",
        "market": "NYSE"
      },
      {
        "symbol": "LEU",
        "name": "CENTRUS ENERGY CORP-CLASS A",
        "market": "NYSE"
      },
      {
        "symbol": "XE",
        "name": "X-ENERGY INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "NNE",
        "name": "NANO NUCLEAR ENERGY INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "UROY",
        "name": "URANIUM ROYALTY CORP",
        "market": "NASDAQ"
      },
      {
        "symbol": "URG",
        "name": "UR-ENERGY INC",
        "market": "AMEX"
      },
      {
        "symbol": "IMSR",
        "name": "TERRESTRIAL ENERGY INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "LTBR",
        "name": "LIGHTBRIDGE CORP",
        "market": "NASDAQ"
      },
      {
        "symbol": "NUCL",
        "name": "EAGLE NUCLEAR ENERGY CORP",
        "market": "NASDAQ"
      },
      {
        "symbol": "NKLR",
        "name": "TERRA INNOVATUM GLOBAL NV",
        "market": "NASDAQ"
      }
    ]
  },
  {
    "id": "renewables-us",
    "name": "신재생에너지 · 미국",
    "region": "us",
    "category": "theme",
    "description": "신재생에너지 관련 기업 · 미국 상장 구성 주식",
    "sourceName": "Global X RNRG 구성 주식",
    "sourceUrl": "https://www.globalxetfs.com/funds/rnrg",
    "sourceDate": "2026-09-29",
    "sources": [
      {
        "name": "Global X RNRG 구성 주식",
        "url": "https://www.globalxetfs.com/funds/rnrg",
        "date": "2026-09-29",
        "downloadUrl": "https://assets.globalxetfs.com/funds/holdings/rnrg_full-holdings_20260929.csv"
      }
    ],
    "filterNote": "Nasdaq Trader 상장 목록과 대조 · 미국 상장 주식·ADR만 포함 · 해외 현지 주식·현금·ETF·파생상품 제외",
    "stocks": [
      {
        "symbol": "ORA",
        "name": "ORMAT TECHNOLOGIES INC",
        "market": "NYSE"
      },
      {
        "symbol": "CWEN",
        "name": "CLEARWAY ENERGY INC-C",
        "market": "NYSE"
      },
      {
        "symbol": "RUN",
        "name": "SUNRUN INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "RNW",
        "name": "RENEW ENERGY GLOBAL PLC-A",
        "market": "NASDAQ"
      }
    ]
  },
  {
    "id": "platform-us",
    "name": "인터넷·플랫폼 · 미국",
    "region": "us",
    "category": "theme",
    "description": "인터넷·플랫폼 관련 기업 · 미국 상장 구성 주식",
    "sourceName": "Global X SOCL 구성 주식",
    "sourceUrl": "https://www.globalxetfs.com/funds/socl",
    "sourceDate": "2026-09-29",
    "sources": [
      {
        "name": "Global X SOCL 구성 주식",
        "url": "https://www.globalxetfs.com/funds/socl",
        "date": "2026-09-29",
        "downloadUrl": "https://assets.globalxetfs.com/funds/holdings/socl_full-holdings_20260929.csv"
      }
    ],
    "filterNote": "Nasdaq Trader 상장 목록과 대조 · 미국 상장 주식·ADR만 포함 · 해외 현지 주식·현금·ETF·파생상품 제외",
    "stocks": [
      {
        "symbol": "META",
        "name": "META PLATFORMS INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "RDDT",
        "name": "REDDIT INC-CL A",
        "market": "NYSE"
      },
      {
        "symbol": "NTES",
        "name": "NETEASE INC-ADR",
        "market": "NASDAQ"
      },
      {
        "symbol": "GOOGL",
        "name": "ALPHABET INC-CL A",
        "market": "NASDAQ"
      },
      {
        "symbol": "SPOT",
        "name": "SPOTIFY TECHNOLOGY SA",
        "market": "NYSE"
      },
      {
        "symbol": "PINS",
        "name": "PINTEREST INC- CLASS A",
        "market": "NYSE"
      },
      {
        "symbol": "MTCH",
        "name": "MATCH GROUP INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "BIDU",
        "name": "BAIDU INC - SPON ADR",
        "market": "NASDAQ"
      },
      {
        "symbol": "SNAP",
        "name": "SNAP INC - A",
        "market": "NYSE"
      },
      {
        "symbol": "BILI",
        "name": "BILIBILI INC-SPONSORED ADR",
        "market": "NASDAQ"
      },
      {
        "symbol": "TME",
        "name": "TENCENT MUSIC ENTERTAINM-ADR",
        "market": "NYSE"
      },
      {
        "symbol": "PPLI",
        "name": "PEOPLE INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "JOYY",
        "name": "JOYY INC-ADR",
        "market": "NASDAQ"
      },
      {
        "symbol": "DJT",
        "name": "TRUMP MEDIA & TECHNOLOGY GRO",
        "market": "NASDAQ"
      },
      {
        "symbol": "YELP",
        "name": "YELP INC",
        "market": "NYSE"
      },
      {
        "symbol": "RUM",
        "name": "RUM GROUP INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "NXDR",
        "name": "NEXTDOOR HOLDINGS INC",
        "market": "NYSE"
      },
      {
        "symbol": "CXM",
        "name": "SPRINKLR INC-A",
        "market": "NYSE"
      },
      {
        "symbol": "WB",
        "name": "WEIBO CORP-SPON ADR",
        "market": "NASDAQ"
      },
      {
        "symbol": "GRND",
        "name": "GRINDR INC",
        "market": "NYSE"
      },
      {
        "symbol": "MOMO",
        "name": "HELLO GROUP INC -SPN ADR",
        "market": "NASDAQ"
      },
      {
        "symbol": "GRPN",
        "name": "GROUPON INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "SPT",
        "name": "SPROUT SOCIAL INC - CLASS A",
        "market": "NASDAQ"
      },
      {
        "symbol": "FVRR",
        "name": "FIVERR INTERNATIONAL LTD",
        "market": "NYSE"
      },
      {
        "symbol": "BMBL",
        "name": "BUMBLE INC-A",
        "market": "NASDAQ"
      },
      {
        "symbol": "HUYA",
        "name": "HUYA INC-ADR",
        "market": "NYSE"
      },
      {
        "symbol": "ANGI",
        "name": "ANGI INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "YALA",
        "name": "YALLA GROUP LTD",
        "market": "NYSE"
      }
    ]
  },
  {
    "id": "gaming-us",
    "name": "게임·콘텐츠 · 미국",
    "region": "us",
    "category": "theme",
    "description": "게임·콘텐츠 관련 기업 · 미국 상장 구성 주식",
    "sourceName": "Global X HERO 구성 주식",
    "sourceUrl": "https://www.globalxetfs.com/funds/hero",
    "sourceDate": "2026-09-29",
    "sources": [
      {
        "name": "Global X HERO 구성 주식",
        "url": "https://www.globalxetfs.com/funds/hero",
        "date": "2026-09-29",
        "downloadUrl": "https://assets.globalxetfs.com/funds/holdings/hero_full-holdings_20260929.csv"
      }
    ],
    "filterNote": "Nasdaq Trader 상장 목록과 대조 · 미국 상장 주식·ADR만 포함 · 해외 현지 주식·현금·ETF·파생상품 제외",
    "stocks": [
      {
        "symbol": "U",
        "name": "UNITY SOFTWARE INC",
        "market": "NYSE"
      },
      {
        "symbol": "NTES",
        "name": "NETEASE INC-ADR",
        "market": "NASDAQ"
      },
      {
        "symbol": "TTWO",
        "name": "TAKE-TWO INTERACTIVE SOFTWRE",
        "market": "NASDAQ"
      },
      {
        "symbol": "RBLX",
        "name": "ROBLOX CORP -CLASS A",
        "market": "NYSE"
      },
      {
        "symbol": "BILI",
        "name": "BILIBILI INC-SPONSORED ADR",
        "market": "NASDAQ"
      },
      {
        "symbol": "CRSR",
        "name": "CORSAIR GAMING INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "GRVY",
        "name": "GRAVITY CO LTD-SPONSORED ADR",
        "market": "NASDAQ"
      },
      {
        "symbol": "IMMR",
        "name": "IMMERSION CORPORATION",
        "market": "NASDAQ"
      },
      {
        "symbol": "TBCH",
        "name": "TURTLE BEACH CORP",
        "market": "NASDAQ"
      },
      {
        "symbol": "HUYA",
        "name": "HUYA INC-ADR",
        "market": "NYSE"
      },
      {
        "symbol": "PLTK",
        "name": "PLAYTIKA HOLDING CORP",
        "market": "NASDAQ"
      }
    ]
  },
  {
    "id": "cloud-us",
    "name": "클라우드·소프트웨어 · 미국",
    "region": "us",
    "category": "theme",
    "description": "클라우드·소프트웨어 관련 기업 · 미국 상장 구성 주식",
    "sourceName": "Global X CLOU 구성 주식",
    "sourceUrl": "https://www.globalxetfs.com/funds/clou",
    "sourceDate": "2026-09-29",
    "sources": [
      {
        "name": "Global X CLOU 구성 주식",
        "url": "https://www.globalxetfs.com/funds/clou",
        "date": "2026-09-29",
        "downloadUrl": "https://assets.globalxetfs.com/funds/holdings/clou_full-holdings_20260929.csv"
      }
    ],
    "filterNote": "Nasdaq Trader 상장 목록과 대조 · 미국 상장 주식·ADR만 포함 · 해외 현지 주식·현금·ETF·파생상품 제외",
    "stocks": [
      {
        "symbol": "SNOW",
        "name": "SNOWFLAKE INC",
        "market": "NYSE"
      },
      {
        "symbol": "DDOG",
        "name": "DATADOG INC - CLASS A",
        "market": "NASDAQ"
      },
      {
        "symbol": "TWLO",
        "name": "TWILIO INC - A",
        "market": "NYSE"
      },
      {
        "symbol": "PAYC",
        "name": "PAYCOM SOFTWARE INC",
        "market": "NYSE"
      },
      {
        "symbol": "NET",
        "name": "CLOUDFLARE INC - CLASS A",
        "market": "NYSE"
      },
      {
        "symbol": "WDAY",
        "name": "WORKDAY INC-CLASS A",
        "market": "NASDAQ"
      },
      {
        "symbol": "ZS",
        "name": "ZSCALER INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "NOW",
        "name": "SERVICENOW INC",
        "market": "NYSE"
      },
      {
        "symbol": "DOCN",
        "name": "DIGITALOCEAN HOLDINGS INC",
        "market": "NYSE"
      },
      {
        "symbol": "QLYS",
        "name": "QUALYS INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "CRM",
        "name": "SALESFORCE INC",
        "market": "NYSE"
      },
      {
        "symbol": "SHOP",
        "name": "SHOPIFY INC - CLASS A",
        "market": "NASDAQ"
      },
      {
        "symbol": "DBX",
        "name": "DROPBOX INC-CLASS A",
        "market": "NASDAQ"
      },
      {
        "symbol": "AKAM",
        "name": "AKAMAI TECHNOLOGIES INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "BOX",
        "name": "BOX INC - CLASS A",
        "market": "NYSE"
      },
      {
        "symbol": "ZM",
        "name": "ZOOM COMMUNICATIONS INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "HUBS",
        "name": "HUBSPOT INC",
        "market": "NYSE"
      },
      {
        "symbol": "DLR",
        "name": "DIGITAL REALTY TRUST INC",
        "market": "NYSE"
      },
      {
        "symbol": "PCOR",
        "name": "PROCORE TECHNOLOGIES INC",
        "market": "NYSE"
      },
      {
        "symbol": "FSLY",
        "name": "FASTLY INC - CLASS A",
        "market": "NASDAQ"
      },
      {
        "symbol": "WIX",
        "name": "WIX.COM LTD",
        "market": "NASDAQ"
      },
      {
        "symbol": "WK",
        "name": "WORKIVA INC",
        "market": "NYSE"
      },
      {
        "symbol": "FRSH",
        "name": "FRESHWORKS INC-CL A",
        "market": "NASDAQ"
      },
      {
        "symbol": "SPSC",
        "name": "SPS COMMERCE INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "MSFT",
        "name": "MICROSOFT CORP",
        "market": "NASDAQ"
      },
      {
        "symbol": "FIVN",
        "name": "FIVE9 INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "AMZN",
        "name": "AMAZON.COM INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "GOOGL",
        "name": "ALPHABET INC-CL A",
        "market": "NASDAQ"
      },
      {
        "symbol": "VNET",
        "name": "VNET GROUP INCORPORATION",
        "market": "NASDAQ"
      },
      {
        "symbol": "AI",
        "name": "C3.AI INC-A",
        "market": "NYSE"
      },
      {
        "symbol": "YEXT",
        "name": "YEXT INC",
        "market": "NYSE"
      },
      {
        "symbol": "PUBM",
        "name": "PUBMATIC INC-CLASS A",
        "market": "NASDAQ"
      },
      {
        "symbol": "ORCL",
        "name": "ORACLE CORP",
        "market": "NYSE"
      },
      {
        "symbol": "BABA",
        "name": "ALIBABA GROUP HOLDING-SP ADR",
        "market": "NYSE"
      },
      {
        "symbol": "IBM",
        "name": "INTL BUSINESS MACHINES CORP",
        "market": "NYSE"
      },
      {
        "symbol": "KC",
        "name": "KINGSOFT CLOUD HOLDINGS-ADR",
        "market": "NASDAQ"
      }
    ]
  },
  {
    "id": "cybersecurity-us",
    "name": "사이버보안 · 미국",
    "region": "us",
    "category": "theme",
    "description": "사이버보안 관련 기업 · 미국 상장 구성 주식",
    "sourceName": "Global X BUG 구성 주식",
    "sourceUrl": "https://www.globalxetfs.com/funds/bug",
    "sourceDate": "2026-09-29",
    "sources": [
      {
        "name": "Global X BUG 구성 주식",
        "url": "https://www.globalxetfs.com/funds/bug",
        "date": "2026-09-29",
        "downloadUrl": "https://assets.globalxetfs.com/funds/holdings/bug_full-holdings_20260929.csv"
      }
    ],
    "filterNote": "Nasdaq Trader 상장 목록과 대조 · 미국 상장 주식·ADR만 포함 · 해외 현지 주식·현금·ETF·파생상품 제외",
    "stocks": [
      {
        "symbol": "OKTA",
        "name": "OKTA INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "CRWD",
        "name": "CROWDSTRIKE HOLDINGS INC - A",
        "market": "NASDAQ"
      },
      {
        "symbol": "PANW",
        "name": "PALO ALTO NETWORKS INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "FTNT",
        "name": "FORTINET INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "RBRK",
        "name": "RUBRIK INC-A",
        "market": "NYSE"
      },
      {
        "symbol": "QLYS",
        "name": "QUALYS INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "ZS",
        "name": "ZSCALER INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "SAIL",
        "name": "SAILPOINT INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "VRNS",
        "name": "VARONIS SYSTEMS INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "NTSK",
        "name": "NETSKOPE INC-CL A",
        "market": "NASDAQ"
      },
      {
        "symbol": "TENB",
        "name": "TENABLE HOLDINGS INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "S",
        "name": "SENTINELONE INC -CLASS A",
        "market": "NYSE"
      },
      {
        "symbol": "CVLT",
        "name": "COMMVAULT SYSTEMS INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "AKAM",
        "name": "AKAMAI TECHNOLOGIES INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "CHKP",
        "name": "CHECK POINT SOFTWARE TECH",
        "market": "NASDAQ"
      },
      {
        "symbol": "GEN",
        "name": "GEN DIGITAL INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "ATEN",
        "name": "A10 NETWORKS INC",
        "market": "NYSE"
      },
      {
        "symbol": "RDWR",
        "name": "RADWARE LTD",
        "market": "NASDAQ"
      },
      {
        "symbol": "RPD",
        "name": "RAPID7 INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "OSPN",
        "name": "ONESPAN INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "GRRR",
        "name": "GORILLA TECHNOLOGY GROUP INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "TLS",
        "name": "TELOS CORPORATION",
        "market": "NASDAQ"
      },
      {
        "symbol": "ARQQ",
        "name": "ARQIT QUANTUM INC",
        "market": "NASDAQ"
      }
    ]
  },
  {
    "id": "financials-us",
    "name": "금융·은행·보험·증권 · 미국",
    "region": "us",
    "category": "sector",
    "description": "금융·은행·보험·증권 업종 구성 주식",
    "sourceName": "State Street XLF 구성 주식",
    "sourceUrl": "https://www.ssga.com/us/en/intermediary/etfs/state-street-financial-select-sector-spdr-etf-xlf",
    "sourceDate": "2026-09-28",
    "sources": [
      {
        "name": "State Street XLF 구성 주식",
        "url": "https://www.ssga.com/us/en/intermediary/etfs/state-street-financial-select-sector-spdr-etf-xlf",
        "date": "2026-09-28",
        "downloadUrl": "https://www.ssga.com/library-content/products/fund-data/etfs/us/holdings-daily-us-en-xlf.xlsx"
      }
    ],
    "filterNote": "미국 상장 주식만 포함 · 현금·ETF·파생상품 제외",
    "stocks": [
      {
        "symbol": "BRK.B",
        "name": "BERKSHIRE HATHAWAY INC CL B",
        "market": "NYSE"
      },
      {
        "symbol": "JPM",
        "name": "JPMORGAN CHASE + CO",
        "market": "NYSE"
      },
      {
        "symbol": "V",
        "name": "VISA INC CLASS A SHARES",
        "market": "NYSE"
      },
      {
        "symbol": "MA",
        "name": "MASTERCARD INC   A",
        "market": "NYSE"
      },
      {
        "symbol": "BAC",
        "name": "BANK OF AMERICA CORP",
        "market": "NYSE"
      },
      {
        "symbol": "GS",
        "name": "GOLDMAN SACHS GROUP INC",
        "market": "NYSE"
      },
      {
        "symbol": "WFC",
        "name": "WELLS FARGO + CO",
        "market": "NYSE"
      },
      {
        "symbol": "MS",
        "name": "MORGAN STANLEY",
        "market": "NYSE"
      },
      {
        "symbol": "C",
        "name": "CITIGROUP INC",
        "market": "NYSE"
      },
      {
        "symbol": "AXP",
        "name": "AMERICAN EXPRESS CO",
        "market": "NYSE"
      },
      {
        "symbol": "SCHW",
        "name": "SCHWAB (CHARLES) CORP",
        "market": "NYSE"
      },
      {
        "symbol": "BLK",
        "name": "BLACKROCK INC",
        "market": "NYSE"
      },
      {
        "symbol": "PGR",
        "name": "PROGRESSIVE CORP",
        "market": "NYSE"
      },
      {
        "symbol": "COF",
        "name": "CAPITAL ONE FINANCIAL CORP",
        "market": "NYSE"
      },
      {
        "symbol": "SPGI",
        "name": "S+P GLOBAL INC",
        "market": "NYSE"
      },
      {
        "symbol": "CB",
        "name": "CHUBB LTD",
        "market": "NYSE"
      },
      {
        "symbol": "BNY",
        "name": "BANK OF NEW YORK MELLON CORP",
        "market": "NYSE"
      },
      {
        "symbol": "CME",
        "name": "CME GROUP INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "HOOD",
        "name": "ROBINHOOD MARKETS INC   A",
        "market": "NASDAQ"
      },
      {
        "symbol": "USB",
        "name": "US BANCORP",
        "market": "NYSE"
      },
      {
        "symbol": "PNC",
        "name": "PNC FINANCIAL SERVICES GROUP",
        "market": "NYSE"
      },
      {
        "symbol": "BX",
        "name": "BLACKSTONE INC",
        "market": "NYSE"
      },
      {
        "symbol": "ICE",
        "name": "INTERCONTINENTAL EXCHANGE IN",
        "market": "NYSE"
      },
      {
        "symbol": "MRSH",
        "name": "MARSH + MCLENNAN COS",
        "market": "NYSE"
      },
      {
        "symbol": "TRV",
        "name": "TRAVELERS COS INC/THE",
        "market": "NYSE"
      },
      {
        "symbol": "MCO",
        "name": "MOODY S CORP",
        "market": "NYSE"
      },
      {
        "symbol": "KKR",
        "name": "KKR + CO INC",
        "market": "NYSE"
      },
      {
        "symbol": "AJG",
        "name": "ARTHUR J GALLAGHER + CO",
        "market": "NYSE"
      },
      {
        "symbol": "AON",
        "name": "AON PLC CLASS A",
        "market": "NYSE"
      },
      {
        "symbol": "ALL",
        "name": "ALLSTATE CORP",
        "market": "NYSE"
      },
      {
        "symbol": "TFC",
        "name": "TRUIST FINANCIAL CORP",
        "market": "NYSE"
      },
      {
        "symbol": "APO",
        "name": "APOLLO GLOBAL MANAGEMENT INC",
        "market": "NYSE"
      },
      {
        "symbol": "MET",
        "name": "METLIFE INC",
        "market": "NYSE"
      },
      {
        "symbol": "AFL",
        "name": "AFLAC INC",
        "market": "NYSE"
      },
      {
        "symbol": "STT",
        "name": "STATE STREET CORP",
        "market": "NYSE"
      },
      {
        "symbol": "FITB",
        "name": "FIFTH THIRD BANCORP",
        "market": "NYSE"
      },
      {
        "symbol": "PYPL",
        "name": "PAYPAL HOLDINGS INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "AMP",
        "name": "AMERIPRISE FINANCIAL INC",
        "market": "NYSE"
      },
      {
        "symbol": "COIN",
        "name": "COINBASE GLOBAL INC  CLASS A",
        "market": "NASDAQ"
      },
      {
        "symbol": "NDAQ",
        "name": "NASDAQ INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "PRU",
        "name": "PRUDENTIAL FINANCIAL INC",
        "market": "NYSE"
      },
      {
        "symbol": "XYZ",
        "name": "BLOCK INC",
        "market": "NYSE"
      },
      {
        "symbol": "MSCI",
        "name": "MSCI INC",
        "market": "NYSE"
      },
      {
        "symbol": "IBKR",
        "name": "INTERACTIVE BROKERS GRO CL A",
        "market": "NASDAQ"
      },
      {
        "symbol": "AIG",
        "name": "AMERICAN INTERNATIONAL GROUP",
        "market": "NYSE"
      },
      {
        "symbol": "HIG",
        "name": "HARTFORD INSURANCE GROUP INC",
        "market": "NYSE"
      },
      {
        "symbol": "ACGL",
        "name": "ARCH CAPITAL GROUP LTD",
        "market": "NASDAQ"
      },
      {
        "symbol": "NTRS",
        "name": "NORTHERN TRUST CORP",
        "market": "NASDAQ"
      },
      {
        "symbol": "MTB",
        "name": "M + T BANK CORP",
        "market": "NYSE"
      },
      {
        "symbol": "HBAN",
        "name": "HUNTINGTON BANCSHARES INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "RJF",
        "name": "RAYMOND JAMES FINANCIAL INC",
        "market": "NYSE"
      },
      {
        "symbol": "CFG",
        "name": "CITIZENS FINANCIAL GROUP",
        "market": "NYSE"
      },
      {
        "symbol": "WTW",
        "name": "WILLIS TOWERS WATSON PLC",
        "market": "NASDAQ"
      },
      {
        "symbol": "ARES",
        "name": "ARES MANAGEMENT CORP   A",
        "market": "NYSE"
      },
      {
        "symbol": "CPAY",
        "name": "CORPAY INC",
        "market": "NYSE"
      },
      {
        "symbol": "CINF",
        "name": "CINCINNATI FINANCIAL CORP",
        "market": "NASDAQ"
      },
      {
        "symbol": "FISV",
        "name": "FISERV INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "SYF",
        "name": "SYNCHRONY FINANCIAL",
        "market": "NYSE"
      },
      {
        "symbol": "RF",
        "name": "REGIONS FINANCIAL CORP",
        "market": "NYSE"
      },
      {
        "symbol": "PFG",
        "name": "PRINCIPAL FINANCIAL GROUP",
        "market": "NASDAQ"
      },
      {
        "symbol": "TROW",
        "name": "T ROWE PRICE GROUP INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "GPN",
        "name": "GLOBAL PAYMENTS INC",
        "market": "NYSE"
      },
      {
        "symbol": "KEY",
        "name": "KEYCORP",
        "market": "NYSE"
      },
      {
        "symbol": "FIS",
        "name": "FIDELITY NATIONAL INFO SERV",
        "market": "NYSE"
      },
      {
        "symbol": "L",
        "name": "LOEWS CORP",
        "market": "NYSE"
      },
      {
        "symbol": "BRO",
        "name": "BROWN + BROWN INC",
        "market": "NYSE"
      },
      {
        "symbol": "WRB",
        "name": "WR BERKLEY CORP",
        "market": "NYSE"
      },
      {
        "symbol": "IVZ",
        "name": "INVESCO LTD",
        "market": "NYSE"
      },
      {
        "symbol": "EG",
        "name": "EVEREST GROUP LTD",
        "market": "NYSE"
      },
      {
        "symbol": "AIZ",
        "name": "ASSURANT INC",
        "market": "NYSE"
      },
      {
        "symbol": "GL",
        "name": "GLOBE LIFE INC",
        "market": "NYSE"
      },
      {
        "symbol": "JKHY",
        "name": "JACK HENRY + ASSOCIATES INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "BEN",
        "name": "FRANKLIN TEMPLETON INC",
        "market": "NYSE"
      },
      {
        "symbol": "FDS",
        "name": "FACTSET RESEARCH SYSTEMS INC",
        "market": "NYSE"
      },
      {
        "symbol": "ERIE",
        "name": "ERIE INDEMNITY COMPANY CL A",
        "market": "NASDAQ"
      }
    ]
  },
  {
    "id": "materials-us",
    "name": "철강·소재 · 미국",
    "region": "us",
    "category": "sector",
    "description": "철강·소재 업종 구성 주식",
    "sourceName": "State Street XLB 구성 주식",
    "sourceUrl": "https://www.ssga.com/us/en/intermediary/etfs/state-street-materials-select-sector-spdr-etf-xlb",
    "sourceDate": "2026-09-28",
    "sources": [
      {
        "name": "State Street XLB 구성 주식",
        "url": "https://www.ssga.com/us/en/intermediary/etfs/state-street-materials-select-sector-spdr-etf-xlb",
        "date": "2026-09-28",
        "downloadUrl": "https://www.ssga.com/library-content/products/fund-data/etfs/us/holdings-daily-us-en-xlb.xlsx"
      }
    ],
    "filterNote": "미국 상장 주식만 포함 · 현금·ETF·파생상품 제외",
    "stocks": [
      {
        "symbol": "LIN",
        "name": "LINDE PLC",
        "market": "NASDAQ"
      },
      {
        "symbol": "NEM",
        "name": "NEWMONT CORP",
        "market": "NYSE"
      },
      {
        "symbol": "FCX",
        "name": "FREEPORT MCMORAN INC",
        "market": "NYSE"
      },
      {
        "symbol": "SHW",
        "name": "SHERWIN WILLIAMS CO/THE",
        "market": "NYSE"
      },
      {
        "symbol": "ECL",
        "name": "ECOLAB INC",
        "market": "NYSE"
      },
      {
        "symbol": "VMC",
        "name": "VULCAN MATERIALS CO",
        "market": "NYSE"
      },
      {
        "symbol": "MLM",
        "name": "MARTIN MARIETTA MATERIALS",
        "market": "NYSE"
      },
      {
        "symbol": "STLD",
        "name": "STEEL DYNAMICS INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "NUE",
        "name": "NUCOR CORP",
        "market": "NYSE"
      },
      {
        "symbol": "APD",
        "name": "AIR PRODUCTS + CHEMICALS INC",
        "market": "NYSE"
      },
      {
        "symbol": "CRH",
        "name": "CRH PLC",
        "market": "NYSE"
      },
      {
        "symbol": "CTVA",
        "name": "CORTEVA INC",
        "market": "NYSE"
      },
      {
        "symbol": "PPG",
        "name": "PPG INDUSTRIES INC",
        "market": "NYSE"
      },
      {
        "symbol": "SW",
        "name": "SMURFIT WESTROCK PLC",
        "market": "NYSE"
      },
      {
        "symbol": "IFF",
        "name": "INTL FLAVORS + FRAGRANCES",
        "market": "NYSE"
      },
      {
        "symbol": "PKG",
        "name": "PACKAGING CORP OF AMERICA",
        "market": "NYSE"
      },
      {
        "symbol": "DOW",
        "name": "DOW INC",
        "market": "NYSE"
      },
      {
        "symbol": "AMCR",
        "name": "AMCOR PLC",
        "market": "NYSE"
      },
      {
        "symbol": "IP",
        "name": "INTERNATIONAL PAPER CO",
        "market": "NYSE"
      },
      {
        "symbol": "CF",
        "name": "CF INDUSTRIES HOLDINGS INC",
        "market": "NYSE"
      },
      {
        "symbol": "BALL",
        "name": "BALL CORP",
        "market": "NYSE"
      },
      {
        "symbol": "LYB",
        "name": "LYONDELLBASELL INDU CL A",
        "market": "NYSE"
      },
      {
        "symbol": "AVY",
        "name": "AVERY DENNISON CORP",
        "market": "NYSE"
      },
      {
        "symbol": "ALB",
        "name": "ALBEMARLE CORP",
        "market": "NYSE"
      },
      {
        "symbol": "MOS",
        "name": "MOSAIC CO/THE",
        "market": "NYSE"
      }
    ]
  },
  {
    "id": "consumer-us",
    "name": "유통·소비재 · 미국",
    "region": "us",
    "category": "sector",
    "description": "유통·소비재 업종 구성 주식",
    "sourceName": "State Street XLP 구성 주식",
    "sourceUrl": "https://www.ssga.com/us/en/intermediary/etfs/state-street-consumer-staples-select-sector-spdr-etf-xlp",
    "sourceDate": "2026-09-28",
    "sources": [
      {
        "name": "State Street XLP 구성 주식",
        "url": "https://www.ssga.com/us/en/intermediary/etfs/state-street-consumer-staples-select-sector-spdr-etf-xlp",
        "date": "2026-09-28",
        "downloadUrl": "https://www.ssga.com/library-content/products/fund-data/etfs/us/holdings-daily-us-en-xlp.xlsx"
      }
    ],
    "filterNote": "미국 상장 주식만 포함 · 현금·ETF·파생상품 제외",
    "stocks": [
      {
        "symbol": "WMT",
        "name": "WALMART INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "COST",
        "name": "COSTCO WHOLESALE CORP",
        "market": "NASDAQ"
      },
      {
        "symbol": "PG",
        "name": "PROCTER + GAMBLE CO/THE",
        "market": "NYSE"
      },
      {
        "symbol": "KO",
        "name": "COCA COLA CO/THE",
        "market": "NYSE"
      },
      {
        "symbol": "PM",
        "name": "PHILIP MORRIS INTERNATIONAL",
        "market": "NYSE"
      },
      {
        "symbol": "MO",
        "name": "ALTRIA GROUP INC",
        "market": "NYSE"
      },
      {
        "symbol": "TGT",
        "name": "TARGET CORP",
        "market": "NYSE"
      },
      {
        "symbol": "CL",
        "name": "COLGATE PALMOLIVE CO",
        "market": "NYSE"
      },
      {
        "symbol": "MDLZ",
        "name": "MONDELEZ INTERNATIONAL INC A",
        "market": "NASDAQ"
      },
      {
        "symbol": "PEP",
        "name": "PEPSICO INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "MNST",
        "name": "MONSTER BEVERAGE CORP",
        "market": "NASDAQ"
      },
      {
        "symbol": "KDP",
        "name": "KEURIG DR PEPPER INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "ADM",
        "name": "ARCHER DANIELS MIDLAND CO",
        "market": "NYSE"
      },
      {
        "symbol": "SYY",
        "name": "SYSCO CORP",
        "market": "NYSE"
      },
      {
        "symbol": "KVUE",
        "name": "KENVUE INC",
        "market": "NYSE"
      },
      {
        "symbol": "KR",
        "name": "KROGER CO",
        "market": "NYSE"
      },
      {
        "symbol": "KMB",
        "name": "KIMBERLY CLARK CORP",
        "market": "NASDAQ"
      },
      {
        "symbol": "DG",
        "name": "DOLLAR GENERAL CORP",
        "market": "NYSE"
      },
      {
        "symbol": "HSY",
        "name": "HERSHEY CO/THE",
        "market": "NYSE"
      },
      {
        "symbol": "EL",
        "name": "ESTEE LAUDER COMPANIES CL A",
        "market": "NYSE"
      },
      {
        "symbol": "CHD",
        "name": "CHURCH + DWIGHT CO INC",
        "market": "NYSE"
      },
      {
        "symbol": "CASY",
        "name": "CASEY S GENERAL STORES INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "DLTR",
        "name": "DOLLAR TREE INC",
        "market": "NASDAQ"
      },
      {
        "symbol": "KHC",
        "name": "KRAFT HEINZ CO/THE",
        "market": "NYSE"
      },
      {
        "symbol": "GIS",
        "name": "GENERAL MILLS INC",
        "market": "NYSE"
      },
      {
        "symbol": "BG",
        "name": "BUNGE GLOBAL SA",
        "market": "NYSE"
      },
      {
        "symbol": "STZ",
        "name": "CONSTELLATION BRANDS INC A",
        "market": "NYSE"
      },
      {
        "symbol": "TSN",
        "name": "TYSON FOODS INC CL A",
        "market": "NYSE"
      },
      {
        "symbol": "SJM",
        "name": "JM SMUCKER CO/THE",
        "market": "NYSE"
      },
      {
        "symbol": "MKC",
        "name": "MCCORMICK + CO NON VTG SHRS",
        "market": "NYSE"
      },
      {
        "symbol": "CLX",
        "name": "CLOROX COMPANY",
        "market": "NYSE"
      },
      {
        "symbol": "HRL",
        "name": "HORMEL FOODS CORP",
        "market": "NYSE"
      },
      {
        "symbol": "BF.B",
        "name": "BROWN FORMAN CORP CLASS B",
        "market": "NYSE"
      }
    ]
  },
  {
    "id": "beauty-kr",
    "name": "화장품·뷰티 · 국내",
    "region": "kr",
    "category": "theme",
    "description": "브랜드·제조·유통 등 화장품 밸류체인",
    "sourceName": "SOL 화장품TOP3플러스 구성 주식",
    "sourceUrl": "https://www.soletf.co.kr/ko/fund/etf/211080?tabIndex=3",
    "sourceDate": "2026-09-30",
    "sources": [
      {
        "name": "SOL 화장품TOP3플러스 구성 주식",
        "url": "https://www.soletf.co.kr/ko/fund/etf/211080?tabIndex=3",
        "date": "2026-09-30"
      }
    ],
    "filterNote": "KRX 상장 회사와 대조 · 현금 제외",
    "stocks": [
      {
        "symbol": "161890",
        "name": "한국콜마",
        "market": "KOSPI"
      },
      {
        "symbol": "257720",
        "name": "실리콘투",
        "market": "KOSDAQ"
      },
      {
        "symbol": "278470",
        "name": "에이피알",
        "market": "KOSPI"
      },
      {
        "symbol": "241710",
        "name": "코스메카코리아",
        "market": "KOSDAQ"
      },
      {
        "symbol": "192820",
        "name": "코스맥스",
        "market": "KOSPI"
      },
      {
        "symbol": "090430",
        "name": "아모레퍼시픽",
        "market": "KOSPI"
      },
      {
        "symbol": "051900",
        "name": "LG생활건강",
        "market": "KOSPI"
      },
      {
        "symbol": "483650",
        "name": "달바글로벌",
        "market": "KOSPI"
      },
      {
        "symbol": "251970",
        "name": "펌텍코리아",
        "market": "KOSDAQ"
      },
      {
        "symbol": "123330",
        "name": "제닉",
        "market": "KOSDAQ"
      }
    ]
  },
  {
    "id": "platform-kr",
    "name": "인터넷·플랫폼 · 국내",
    "region": "kr",
    "category": "theme",
    "description": "K콘텐츠 구성 중 NAVER·카카오·SOOP·NHN의 인터넷 플랫폼 기업",
    "sourceName": "KODEX K콘텐츠 구성 주식",
    "sourceUrl": "https://www.samsungfund.com/etf/product/view.do?id=2ETF81",
    "sourceDate": "2026-09-30",
    "sources": [
      {
        "name": "KODEX K콘텐츠 구성 주식",
        "url": "https://www.samsungfund.com/etf/product/view.do?id=2ETF81",
        "date": "2026-09-30"
      }
    ],
    "filterNote": "K콘텐츠 구성 주식 중 NAVER·카카오·SOOP·NHN 해당 종목만 포함",
    "stocks": [
      {
        "symbol": "035720",
        "name": "카카오",
        "market": "KOSPI"
      },
      {
        "symbol": "035420",
        "name": "NAVER",
        "market": "KOSPI"
      },
      {
        "symbol": "181710",
        "name": "NHN",
        "market": "KOSPI"
      },
      {
        "symbol": "067160",
        "name": "SOOP",
        "market": "KOSDAQ"
      }
    ]
  }
];
export function themeFor(stock) { return themePresets.find(t=>t.stocks.some(s=>s.symbol===stock.symbol)); }

export function themeStocks(ids) {
  return [...new Map(ids.flatMap(id=>themePresets.find(t=>t.id===id)?.stocks||[]).map(stock=>[stock.symbol,stock])).values()].map(stock=>({...stock}));
}

export function caseReturn(row, horizon=20, net=true) {
  const value=row[`${net?'net':'r'}${horizon}`];
  return Number.isFinite(value)?(Math.abs(value)<1e-10?0:value):null;
}

export function summarizeCases(cases, horizon=20, net=true) {
  const values=cases.map(c=>caseReturn(c,horizon,net)).filter(v=>v!==null).sort((a,b)=>a-b),count=values.length;
  const losses=values.filter(v=>v<0).length,flat=values.filter(v=>v===0).length;
  return {count,values,excluded:cases.length-count,stocks:new Set(cases.filter(c=>caseReturn(c,horizon,net)!==null).map(c=>c.symbol)).size,
    mean:count?values.reduce((a,b)=>a+b,0)/count:null,median:count?(count%2?values[(count-1)/2]:(values[count/2-1]+values[count/2])/2):null,
    losses,flat,wins:count-losses-flat,lossRate:count?losses/count*100:null,min:count?values[0]:null,max:count?values.at(-1):null};
}

export function benchmarkFor(row) {
  if(row.market==='KOSPI')return {symbol:'KOSPI',name:'KOSPI 지수',market:'KOSPI'};
  if(row.market==='KOSDAQ')return {symbol:'KOSDAQ',name:'KOSDAQ 지수',market:'KOSDAQ'};
  if(['NYSE','NASDAQ','AMEX','S&P 500','Nasdaq-100'].includes(row.market))return {symbol:'SPY',name:'S&P 500 · SPY ETF 대용',market:'NYSE'};
  return null;
}

// Exact observation dates and matching demo status; missing prices are never filled.
export function compareMarket(cases, benchmarks, horizon=20, net=true, mode='explore', cost=0) {
  const pairs=[],excluded=[];
  for(const row of cases){
    const spec=benchmarkFor(row),dataset=spec&&benchmarks.find(b=>b.symbol===spec.symbol);
    let reason=!spec?'대응하는 시장 기준 없음':!dataset?'시장 자료 미조회':dataset.reason||'';
    if(!reason&&!!row.preview!==!!dataset.preview)reason='데모와 실제 시세의 기준이 다름';
    const dates=row.futureDates?.slice(mode==='forward'?1:0,horizon+1).map(d=>d.slice(0,10))||[];
    const candles=dataset?.candles||[],byDate=new Map(candles.map(c=>[c.timestamp.slice(0,10),c]));
    const window=dates.map(d=>byDate.get(d));
    if(!reason&&(dates.length!==(mode==='forward'?horizon:horizon+1)||window.some(c=>!c)))reason='동일 관측 날짜의 시장 자료 부족';
    const from=window[0],to=window.at(-1),price=mode==='forward'?from?.open:from?.close,stock=caseReturn(row,horizon,net);
    if(!reason&&(!window.every(c=>Number.isFinite(c.close)&&c.close>0)||!Number.isFinite(price)||price<=0||stock===null))reason='비교 가격 자료 부족';
    if(reason){excluded.push({symbol:row.symbol,date:row.date,reason});continue;}
    pairs.push({stock,market:(to.close/price-1)*100-(net?cost:0),benchmark:spec.name});
  }
  const count=pairs.length,mean=key=>count?pairs.reduce((sum,p)=>sum+p[key],0)/count:null;
  const difference=count?mean('stock')-mean('market'):null;
  return {count,total:cases.length,stockMean:mean('stock'),marketMean:mean('market'),difference:difference!==null&&Math.abs(difference)<1e-10?0:difference,names:[...new Set(pairs.map(p=>p.benchmark))],excluded};
}
export function orderedCandles(candles) {
  return [...new Map(candles.filter(c=>Number.isFinite(Date.parse(c.timestamp))).map(c=>[Date.parse(c.timestamp),c])).values()]
    .sort((a,b)=>Date.parse(a.timestamp)-Date.parse(b.timestamp));
}
export function completedCandles(candles, stock, timeframe, now=new Date()) {
  const symbol=String(stock.symbol||'').toUpperCase();
  const zone=symbol.endsWith('.T')?'Asia/Tokyo':symbol.endsWith('.DE')?'Europe/Berlin':/^\d{6}$/.test(symbol)||['KOSPI','KOSDAQ'].includes(symbol)?'Asia/Seoul':'America/New_York';
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now).map(p=>[p.type,p.value]));
  const today=`${parts.year}-${parts.month}-${parts.day}`,minutes=Number(parts.hour)*60+Number(parts.minute);
  // Conservative completion buffer. Holidays do not manufacture missing bars.
  const close=zone==='Europe/Berlin'?17*60+40:['Asia/Seoul','Asia/Tokyo'].includes(zone)?15*60+40:16*60+10;
  const currentWeek=d=>{const date=new Date(d+'T00:00:00Z');date.setUTCDate(date.getUTCDate()-(date.getUTCDay()+6)%7);return date.toISOString().slice(0,10)};
  return orderedCandles(candles).filter(c=>{
    const d=c.date||c.timestamp.slice(0,10);
    if(d>today || (d===today && minutes<close))return false;
    if(timeframe==='1m' && d.slice(0,7)===today.slice(0,7))return false;
    if(timeframe==='1w' && currentWeek(d)===currentWeek(today))return false;
    return true;
  });
}
const validPrice=c=>c && ['open','high','low','close'].every(k=>Number.isFinite(c[k])&&c[k]>0);

export function evaluatePatterns({baseContext,count,weights,datasets,mode='explore',threshold=70,fee=0,slippage=0,limit=50}) {
  if(!Number.isInteger(count)||count<20||count>120||baseContext.length<count)throw new Error('기준 패턴은 같은 주기의 20~120봉이어야 합니다.');
  if(!weightKeys.some(k=>weights[k]>0))throw new Error('비교 항목을 하나 이상 선택해 주세요.');
  if(!Number.isFinite(threshold)||threshold<0||threshold>100||![fee,slippage].every(v=>Number.isFinite(v)&&v>=0))throw new Error('유사도와 비용 설정을 확인해 주세요.');
  patternScore(baseContext,baseContext,count,weights);
  const start=baseContext.at(-count).timestamp,end=baseContext.at(-1).timestamp,baseEnd=Date.parse(end),baseStart=Date.parse(start),cost=2*(fee+slippage);
  // A reference pattern is frozen first. Forward validation and final test have disjoint dates.
  const futureDates=[...new Set(datasets.flatMap(d=>d.candles.filter(c=>Date.parse(c.timestamp)>baseEnd).map(c=>c.timestamp.slice(0,10))))].sort();
  const split=futureDates[Math.floor(futureDates.length*.7)];
  const boundaries={referenceStart:start,referenceEnd:end,validationStart:futureDates[0]||null,finalStart:split||null,finalEnd:futureDates.at(-1)||null};
  const candidates=[],reports=[];
  for(const dataset of datasets){
    const candles=orderedCandles(dataset.candles),report={symbol:dataset.symbol,name:dataset.name,bars:candles.length,scanned:0,matched:0,incomplete:0,invalid:0,nearReference:0,overlap:0,limited:0,reason:'',preview:!!dataset.preview,fetchedAt:dataset.fetchedAt};
    const referenceStart=candles.findIndex(c=>Date.parse(c.timestamp)>=baseStart);
    const cutoff=referenceStart<0?candles.length:referenceStart;
    const embargo=Math.ceil(count/2);
    for(let i=count-1;i<candles.length;i++){
      const t=Date.parse(candles[i].timestamp),day=candles[i].timestamp.slice(0,10);
      if(mode==='explore' && i+20>=cutoff-embargo){report.nearReference++;continue;}
      if(mode==='forward' && t<=baseEnd)continue;
      const stage=mode==='forward'?(day<split?'validation':'final'):'explore';
      const entry=mode==='forward'?i+1:i,exit=entry+19+(mode==='forward'?0:1);
      if(exit>=candles.length){report.incomplete++;continue;}
      if(mode==='forward' && (candles[exit].timestamp.slice(0,10)<split)!==(stage==='validation')){report.incomplete++;continue;}
      report.scanned++;
      const context=candles.slice(Math.max(0,i-count-59),i+1),future=candles.slice(i,i+21);
      if(future.length<21||!future.every(validPrice)){report.invalid++;continue;}
      let score;try{score=patternScore(baseContext,context,count,weights);}catch{report.invalid++;continue;}
      if(score.total<threshold)continue;
      const entryPrice=mode==='forward'?candles[entry].open:candles[i].close;
      const r5=(candles[mode==='forward'?entry+4:i+5].close/entryPrice-1)*100;
      const r20=(candles[exit].close/entryPrice-1)*100;
      const curve=future.map(c=>(c.close/candles[i].close-1)*100);
      const tradeCurve=mode==='forward'?[0,...candles.slice(entry,exit+1).map(c=>(c.close/entryPrice-1)*100-cost)]:curve;
      candidates.push({symbol:dataset.symbol,name:dataset.name,market:dataset.market,date:candles[i].timestamp,startDate:candles[i-count+1].timestamp,
        observationStart:candles[i+1].timestamp,observationEnd:candles[i+20].timestamp,entryDate:candles[entry].timestamp,exitDate:candles[exit].timestamp,
        similarity:score.total,scores:score,context,futureDates:future.map(c=>c.timestamp),curve,tradeCurve,r5,r20,net5:r5-cost,net20:r20-cost,entryPrice,exitPrice:candles[exit].close,
        index:i,stage,preview:!!dataset.preview,fetchedAt:dataset.fetchedAt});report.matched++;
    }
    if(candles.length<count+20+(weights.indicator?59:weights.volume?20:0))report.reason='동일 봉 수·지표 준비·이후 20봉 자료 부족';
    else if(!report.scanned)report.reason=mode==='forward'?'선택 구간 이후의 완성된 검증 기간 부족':'기준 구간 이전의 충분히 떨어진 과거 자료 부족';
    else if(!report.matched)report.reason=report.invalid===report.scanned?'비교에 필요한 가격·거래량·지표 자료 부족':'최소 유사도를 통과한 사례 없음';
    reports.push(report);
  }
  // Exploration selects by score, forward validation executes chronologically without future ranking.
  candidates.sort(mode==='forward'?(a,b)=>Date.parse(a.date)-Date.parse(b.date)||a.symbol.localeCompare(b.symbol):(a,b)=>b.similarity-a.similarity||Date.parse(a.date)-Date.parse(b.date));
  const kept=[],bySymbol=new Map(),perStock=Math.ceil(limit/Math.max(1,datasets.length));
  for(const c of candidates){const previous=bySymbol.get(c.symbol)||[],report=reports.find(r=>r.symbol===c.symbol);
    const overlaps=mode==='forward'?previous.some(p=>c.index<=p.index+20):previous.some(p=>Math.abs(p.index-c.index)<=Math.floor(count/2));
    if(overlaps){report.overlap++;continue;}
    if(mode==='explore'&&(kept.length>=limit||previous.length>=perStock)){report.limited++;continue;}
    previous.push(c);bySymbol.set(c.symbol,previous);kept.push(c);
  }
  return {cases:kept,reports,boundaries,cost,mode,threshold,count,weights:{...weights},fee,slippage,algorithmVersion:'theme-pattern-v1',
    avg:kept.length?kept.reduce((s,c)=>s+c.net20,0)/kept.length:null,wins:kept.filter(c=>c.net20>0).length,curve:[],preview:datasets.some(d=>d.preview)};
}
