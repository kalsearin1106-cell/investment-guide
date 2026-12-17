"""Admin UI, member search and extensible feature data with isolated fixture accounts."""
import json
import subprocess
import urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
output = root.parents[1] / 'work'
server = subprocess.Popen(['node', str(root / 'tests/admin.browser-server.mjs')], stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
origin = json.loads(server.stdout.readline())['origin']
try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe', headless=True)
        try:
            for width in [1280, 390]:
                context = browser.new_context(viewport={'width': width, 'height': 940 if width > 500 else 844})
                context.request.get(origin + '/test/reset')
                context.add_cookies([{'name': 'fixture_session', 'value': 'admin', 'url': origin}])
                page = context.new_page()
                errors = []
                page.on('pageerror', lambda error: errors.append(str(error)))
                page.goto(origin + '/admin.html')
                page.locator('#content').wait_for(state='visible')
                assert page.locator('#metrics .metric').count() == 6
                assert page.locator('#trend svg').count() == 1
                assert '새 기능 (검증용)' in page.locator('#featureChart').inner_text()
                assert '새 기능 (검증용)' in page.locator('#dataChart').inner_text()
                page.select_option('#trendMetric', 'active_members')
                assert page.locator('#trend svg').get_attribute('aria-label') == '일별 활동 회원 추이'
                page.select_option('#featureMetric', 'saves')
                assert '포트폴리오' in page.locator('#featureChart').inner_text()
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
                page.screenshot(path=str(output / ('admin-overview-desktop.png' if width > 500 else 'admin-overview-mobile.png')), full_page=True, timeout=10000)
                page.select_option('#audience','guest')
                page.wait_for_function("document.querySelector('#metrics').textContent.includes('비회원 · 선택한 기간')")
                assert '비회원' in page.locator('#audienceComparison').inner_text()
                page.select_option('#trendMetric','guest_visits')
                assert page.locator('#trend svg').get_attribute('aria-label') == '일별 비회원 방문 추이'
                page.select_option('#audience','all')
                page.wait_for_function("document.querySelector('#metrics').textContent.includes('전체 · 선택한 기간')")
                page.locator('#membersTab').click()
                page.locator('#customerQuery').fill('member@example.com')
                page.locator('#searchButton').click()
                page.wait_for_function("document.querySelector('#customers').textContent.includes('member@example.com') && !document.querySelector('#customers').textContent.includes('owner@example.com')")
                assert page.locator('#customers tr').count() == 1
                page.locator('[data-user="member-fixture"]').click()
                page.locator('#detail').wait_for(state='visible')
                extra = page.locator('[data-feature="future-feature"]')
                extra.locator('summary').first.click()
                assert '진단 점수' in extra.inner_text() and '82' in extra.inner_text()
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
                page.screenshot(path=str(output / ('admin-member-desktop.png' if width > 500 else 'admin-member-mobile.png')), full_page=True, timeout=10000)
                page.locator('#customerQuery').fill('member-fixture')
                page.locator('#searchButton').click()
                page.wait_for_function("document.querySelector('#customerStatus').textContent.includes('member-fixture') && document.querySelector('#customers').querySelectorAll('[data-user]').length === 1")
                page.locator('#customerQuery').fill('unknown@example.com')
                page.locator('#searchButton').click()
                page.wait_for_function("document.querySelector('#customers').textContent.includes('검색 결과가 없습니다')")
                assert page.locator('#detail').is_hidden()
                page.locator('#clearSearch').click()
                page.wait_for_function("document.querySelector('#customers').querySelectorAll('[data-user]').length === 2")
                # Shared client save -> actual account handler -> automatic detail renderer.
                context.add_cookies([{'name':'fixture_session','value':'member','url':origin}])
                page.evaluate("""async () => {
                  const {initializeAccount}=await import('/account.js');await initializeAccount();
                  const {saveFeatureData}=await import('/feature-data.js');
                  await saveFeatureData('future-feature',{score:91,notes:'공통 저장 확인',newField:'추가 항목 자동 표시'});
                  const {trackFeatureUsage}=await import('/usage.js');await trackFeatureUsage('portfolio','run');
                }""")
                state = context.request.get(origin + '/test/state').json()
                assert any(e['event_name'] == 'feature_use' and e['properties']['action'] == 'save' for e in state['events'])
                context.add_cookies([{'name':'fixture_session','value':'admin','url':origin}])
                page.locator('[data-user="member-fixture"]').click()
                page.locator('#detail').wait_for(state='visible')
                extra=page.locator('[data-feature="future-feature"]')
                extra.locator('summary').first.click()
                assert '91' in extra.inner_text() and '추가 항목 자동 표시' in extra.inner_text()
                context.add_cookies([{'name':'fixture_session','value':'noConsent','url':origin}])
                before=len(context.request.get(origin+'/test/state').json()['events'])
                page.evaluate("""async () => { const {initializeAccount}=await import('/account.js');await initializeAccount();const {trackFeatureUsage}=await import('/usage.js');await trackFeatureUsage('portfolio','run'); }""")
                assert len(context.request.get(origin+'/test/state').json()['events'])==before
                context.add_cookies([{'name':'fixture_session','value':'member','url':origin}])
                page.locator('#refresh').click()
                page.locator('#content').wait_for(state='hidden')
                assert '운영자만 접근' in page.locator('#status').inner_text()
                assert not errors
                print(json.dumps({'width': width, 'search': 'email and ID', 'charts': True, 'automaticFeatureData': True, 'consent': True, 'memberDenied': True, 'pageErrors': errors}), flush=True)
                context.close()
        finally:
            browser.close()
finally:
    try:
        urllib.request.urlopen(origin + '/test/shutdown', timeout=3)
        server.wait(timeout=5)
    except Exception:
        server.kill()
