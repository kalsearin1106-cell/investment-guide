"""Guest opt-in, reload, real event handler, revocation and phone layout."""
import json
import subprocess
import urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
output=root.parents[1]/'work'
server=subprocess.Popen(['node',str(root/'tests/admin.browser-server.mjs')],stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True,creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
origin=json.loads(server.stdout.readline())['origin']
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',headless=True)
        for width in [1280,390]:
            context=browser.new_context(viewport={'width':width,'height':844})
            context.request.get(origin+'/test/reset')
            page=context.new_page();errors=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.goto(origin+'/guest.html')
            page.locator('#anonymousUsageChoice').wait_for(state='visible')
            assert context.request.get(origin+'/test/state').json()['events']==[]
            assert not any(c['name'].startswith('mpl_') for c in context.cookies())
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            page.screenshot(path=str(output/f'anonymous-choice-{width}.png'),full_page=True)
            page.locator('[data-choice=yes]').click()
            page.wait_for_function("document.cookie !== undefined && document.querySelector('#anonymousUsageChoice').hidden")
            page.evaluate("async()=>{const {trackFeatureUsage}=await import('/usage.js');await trackFeatureUsage('analysis','run',{symbol:'AAPL'});}")
            events=context.request.get(origin+'/test/state').json()['events']
            assert len(events)==2 and all(e['user_id'] is None for e in events)
            assert events[0]['visit_id']==events[1]['visit_id']
            assert any(c['name']=='mpl_guest_visit' and c['httpOnly'] for c in context.cookies())
            page.reload();page.locator('.usage-settings').wait_for()
            assert page.locator('#anonymousUsageChoice').is_hidden()
            page.evaluate("async()=>{const {trackFeatureUsage}=await import('/usage.js');await trackFeatureUsage('backtest','run');}")
            assert len(context.request.get(origin+'/test/state').json()['events'])==4
            page.locator('.usage-settings').click();page.locator('[data-choice=no]').click()
            page.locator('#anonymousUsageChoice').wait_for(state='hidden')
            assert context.request.get(origin+'/test/state').json()['events']==[]
            assert not any(c['name']=='mpl_guest_visit' for c in context.cookies())
            page.reload();page.locator('.usage-settings').wait_for()
            page.evaluate("async()=>{const {trackFeatureUsage}=await import('/usage.js');await trackFeatureUsage('analysis','run');}")
            assert context.request.get(origin+'/test/state').json()['events']==[]
            assert page.locator('#anonymousUsageChoice').is_hidden()
            assert not errors
            print(json.dumps({'width':width,'optIn':True,'reload':True,'sameVisit':True,'revocationDeletesCurrentVisit':True,'errors':errors}),flush=True)
            context.close()
        browser.close()
finally:
    try:urllib.request.urlopen(origin+'/test/shutdown',timeout=3);server.wait(timeout=5)
    except Exception:server.kill()
