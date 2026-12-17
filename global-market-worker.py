"""Read-only market data worker. Never supplies synthetic rows."""
import json
import math
import re
import sys
import warnings
import os
import time
from pathlib import Path
from datetime import datetime, timezone, timedelta

warnings.filterwarnings("ignore", category=FutureWarning)
import yfinance as yf

CACHE = Path(os.environ.get('GLOBAL_MARKET_CACHE', '/tmp/finance-market-cache'))

def saved_history(symbol):
    try:
        value = json.loads((CACHE / (symbol + '.json')).read_text(encoding='utf-8'))
        return value if value.get('symbol') == symbol and value.get('candles') else None
    except (OSError, ValueError):
        return None

def write_history(symbol, value):
    CACHE.mkdir(parents=True, exist_ok=True)
    target = CACHE / (symbol + '.json')
    temporary = target.with_suffix('.tmp')
    temporary.write_text(json.dumps(value, ensure_ascii=False, allow_nan=False), encoding='utf-8')
    os.replace(temporary, target)

def merge_history(previous, recent):
    """Adjusted-price changes invalidate old prices instead of mixing scales."""
    old = {c['date']: c for c in previous}
    overlaps = [c for c in recent if c['date'] in old]
    if not overlaps or any(abs(old[c['date']]['close'] / c['close'] - 1) > 1e-6 for c in overlaps):
        return None
    old.update({c['date']: c for c in recent})
    return sorted(old.values(), key=lambda c: c['date'])[-1000:]

def encode_history(history):
    candles = []
    for when, row in history.tail(1000).iterrows():
        values = [float(row[key]) for key in ('Open', 'High', 'Low', 'Close')]
        if not all(math.isfinite(value) and value > 0 for value in values):
            continue
        date = when.strftime('%Y-%m-%d')
        # Daily timestamp denotes the exchange session date, not midnight UTC's instant.
        candles.append({'date': date, 'timestamp': date + 'T00:00:00Z',
                        'open': values[0], 'high': values[1], 'low': values[2], 'close': values[3],
                        'volume': int(row['Volume']) if math.isfinite(float(row['Volume'])) else None})
    return candles


def search():
    suffix = ".T" if sys.argv[2] == "JP" else ".DE"
    quotes = yf.Search(sys.argv[3], max_results=30).quotes
    return {"stocks": [
        {"symbol": row["symbol"], "name": row.get("longname") or row.get("shortname") or row["symbol"],
         "market": "TSE" if suffix == ".T" else "XETRA",
         "country": "일본" if suffix == ".T" else "독일",
         "currency": "JPY" if suffix == ".T" else "EUR", "region": "overseas",
         "indexMembershipVerified": False}
        for row in quotes if str(row.get("symbol", "")).endswith(suffix) and row.get("quoteType") == "EQUITY"
    ]}


def main():
    if sys.argv[1] == "--search":
        return search()
    symbol = sys.argv[1].strip().upper()
    if not re.fullmatch(r"[A-Z0-9][A-Z0-9.\-]{0,20}\.(?:T|DE)", symbol):
        raise ValueError("일본 .T 또는 독일 .DE 형식의 티커를 입력하세요.")
    ticker = yf.Ticker(symbol)
    saved = saved_history(symbol)
    full = not saved or time.time() - saved.get('fullRefresh', 0) >= 86400
    if full:
        history = ticker.history(period='5y', interval='1d', auto_adjust=True, timeout=15, raise_errors=True)
    else:
        start = (datetime.fromisoformat(saved['candles'][-1]['date']) - timedelta(days=10)).strftime('%Y-%m-%d')
        history = ticker.history(start=start, interval='1d', auto_adjust=True, timeout=15, raise_errors=True)
    candles = encode_history(history)
    if saved and not full and candles:
        merged = merge_history(saved['candles'], candles)
        if merged is None:
            full = True
            candles = encode_history(ticker.history(period='5y', interval='1d', auto_adjust=True, timeout=15, raise_errors=True))
        else:
            candles = merged
    metadata = ticker.history_metadata
    if not candles:
        raise ValueError("유효한 일별 시세가 없습니다.")
    write_history(symbol, {'symbol': symbol, 'fullRefresh': time.time() if full else saved['fullRefresh'], 'candles': candles})
    current = None
    quote_price = metadata.get("regularMarketPrice")
    quote_time = metadata.get("regularMarketTime")
    if isinstance(quote_price, (float, int)) and math.isfinite(quote_price) and quote_price > 0 and isinstance(quote_time, (float, int)) and quote_time > 0:
        current = {"lastPrice": quote_price, "timestamp": datetime.fromtimestamp(quote_time, timezone.utc).isoformat(), "currency": metadata.get("currency")}
    return {
        "symbol": symbol,
        "name": metadata.get("longName") or metadata.get("shortName") or symbol,
        "instrumentType": metadata.get("instrumentType"),
        "currency": metadata.get("currency"),
        "exchangeTimezone": metadata.get("exchangeTimezoneName"),
        "provider": "yfinance / Yahoo Finance",
        "sourceUrl": "https://finance.yahoo.com/quote/" + symbol + "/",
        "preview": False,
        "adjusted": True,
        "current": current,
        "fetchedAt": datetime.now(timezone.utc).isoformat(),
        "candles": candles,
    }


if __name__ == '__main__':
    try:
        print(json.dumps(main(), ensure_ascii=False, allow_nan=False))
    except Exception as error:
        limited = isinstance(error, yf.exceptions.YFRateLimitError)
        print(json.dumps({'error': '조회가 많아 잠시 쉬고 있습니다.' if limited else str(error), 'status': 429 if limited else 502}, ensure_ascii=False))
        sys.exit(1)
