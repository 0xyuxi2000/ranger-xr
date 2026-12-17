import os
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 page=b.new_page(viewport={'width':720,'height':420})
 page.on('pageerror',lambda e:print('ERR',e))
 page.on('console',lambda m:print(m.text[:200]))
 page.goto(os.getenv('XR_URL','http://127.0.0.1:8765/'))
 page.wait_for_timeout(600)
 print(page.locator('#msg').inner_text())
 page.click('#preview',timeout=4000)
 page.wait_for_timeout(5500)
 print(page.evaluate("()=>[document.querySelector('video').currentTime,document.querySelector('video').videoWidth,document.querySelector('#msg').textContent]"))
 page.screenshot(path='preview.png')
 b.close()

