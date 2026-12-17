"""Pattern setup searches by keyword without loading an initial stock list."""
import json
import mimetypes
from pathlib import Path
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
requests = []
held = []
errors = []
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True)
    page = browser.new_page(viewport={'width':1280, 'height':900})
    page.on('pageerror', lambda error: errors.append(str(error)))
    def serve(route):
        url = urlparse(route.request.url)
        if url.netloc != 'stock-search.test':
            route.abort()
            return
        if url.path.startswith('/api/'):
            payload = {}
            status = 200
            if url.path == '/api/stocks':
                query = parse_qs(url.query)
                requests.append(query)
                keyword = query.get('q', [''])[0]
                assert keyword.strip(), query
                if keyword == 'slow':
                    held.append(route)
                    return
                if keyword == 'error':
                    payload = {'error':{'message':'테스트 검색 실패'}}
                    status = 503
                else:
                    payload = {'stocks': [] if keyword == 'missing' else [{'symbol':'AAPL' if keyword == 'AAPL' else '005930','name':'Apple' if keyword == 'AAPL' else '삼성전자','market':'NASDAQ' if keyword == 'AAPL' else 'KOSPI'}]}
            elif url.path == '/api/market-summary':
                payload = {'markets':[], 'pollIntervalMs':600000}
            elif url.path == '/api/auth/session':
                payload = {'user':None}
            route.fulfill(status=status, content_type='application/json', body=json.dumps(payload))
            return
        path = ROOT / (url.path.lstrip('/') or 'index.html')
        if path.is_file():
            route.fulfill(path=str(path), content_type=mimetypes.guess_type(str(path))[0] or 'application/octet-stream')
        else:
            route.fulfill(status=404, body='')
    page.route('**/*', serve)
    page.goto('http://stock-search.test/')
    page.locator('#stockSelect').click()
    field = page.locator('#stockSearchInput')
    assert field.evaluate('(el) => document.activeElement === el')
    assert page.locator('#stockOptions button').count() == 0
    assert requests == []
    assert '검색' in page.locator('#stockSelect').inner_text()
    field.fill('삼성')
    page.locator('#stockOptions button').first.wait_for()
    assert requests[-1]['q'] == ['삼성']
    assert requests[-1]['market'] == ['KOSPI,KOSDAQ']
    field.fill('')
    assert page.locator('#stockOptions button').count() == 0
    count = len(requests)
    field.press('Enter')
    page.wait_for_timeout(300)
    assert len(requests) == count
    field.fill('missing')
    field.press('Enter')
    page.wait_for_function("document.querySelector('#stockOptions').textContent.includes('일치하는 종목이 없습니다')")
    field.fill('error')
    field.press('Enter')
    page.wait_for_function("document.querySelector('#stockOptions').textContent.includes('테스트 검색 실패')")
    assert page.locator('#stockOptions button').count() == 0
    field.fill('slow')
    field.press('Enter')
    page.wait_for_timeout(100)
    assert held
    field.fill('')
    held.pop().fulfill(content_type='application/json', body=json.dumps({'stocks':[{'symbol':'OLD','name':'오래된 결과','market':'KOSPI'}]}))
    page.wait_for_timeout(100)
    assert page.locator('#stockOptions button').count() == 0
    field.fill('삼성전자')
    field.press('Enter')
    page.locator('#stockOptions button').first.wait_for()
    page.locator('#stockOptions button').first.click()
    assert page.locator('#modal').is_hidden()
    assert page.locator('#stockSelect').get_attribute('data-symbol') == '005930'
    assert page.locator('#startBtn').is_enabled()
    page.locator('[data-market="Nasdaq-100"]').click()
    assert page.locator('#startBtn').is_disabled()
    page.locator('#stockSelect').click()
    assert field.input_value() == ''
    assert page.locator('#stockOptions button').count() == 0
    field.fill('AAPL')
    field.press('Enter')
    page.locator('#stockOptions button').first.wait_for()
    assert requests[-1]['market'] == ['NASDAQ']
    page.set_viewport_size({'width':390,'height':844})
    page.wait_for_timeout(300)
    assert field.bounding_box()['x'] >= 0
    assert field.bounding_box()['x'] + field.bounding_box()['width'] <= 390
    assert field.bounding_box()['width'] > 100
    page.screenshot(path=str(Path(__import__('tempfile').gettempdir()) / ('stock-search-' + ROOT.parent.name + '.png')))
    field.press('Escape')
    assert page.locator('#modal').is_hidden()
    assert not errors, errors
    browser.close()
print('PASS: empty state, autofocus, keyword and market search, Enter, clear, no results, errors, stale responses, analysis selection, reopen and mobile')
