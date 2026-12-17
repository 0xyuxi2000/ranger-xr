from playwright.sync_api import sync_playwright
import os,re
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 page=b.new_page(locale='zh-CN',viewport={'width':320,'height':568})
 page.on('pageerror',lambda e:print(e))
 url=os.getenv('XR_URL','http://127.0.0.1:18765/')
 page.goto(url+'?lang=en')
 page.wait_for_selector('#preview:enabled')
 assert page.locator('h1').inner_text()=='Interstellar'
 assert not re.search('[一-龥]',page.locator('main').inner_text().replace('中文',''))
 for w,h in [(320,568),(390,740),(740,360),(1280,720)]:
  page.set_viewport_size({'width':w,'height':h})
  assert page.evaluate("document.querySelector('main').scrollWidth<=innerWidth")
  if w==320 and os.getenv('XR_SCREENSHOT'):page.screenshot(path=os.environ['XR_SCREENSHOT'])
 page.select_option('#quality','a2')
 page.click('#language')
 assert page.locator('h1').inner_text()=='星际穿越'
 assert page.locator('#quality').input_value()=='a2'
 page.click('#language')
 page.goto(url)
 page.wait_for_selector('#preview:enabled')
 assert page.locator('html').get_attribute('lang')=='en'
 print('OK',page.title(),page.url)
 b.close()
