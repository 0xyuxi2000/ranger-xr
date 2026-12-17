import os
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 page=b.new_page(viewport={'width':390,'height':740})
 page.on('pageerror',lambda e:print(e))
 page.on('console',lambda m:print(m.text[:200]))
 page.add_init_script("""let xr=new EventTarget(),m=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1])
 window.look=(a,p)=>{
 a*=Math.PI/180;p*=Math.PI/180
 let b=Math.cos(a),s=Math.sin(a),h=Math.sin(p),v=Math.cos(p)
 m.set([b,0,-s,0,s*h,v,b*h,0,s*v,-h,b*v,0,0,0,0,1])
 }
 window.fake=xr;window.count=0
 Object.defineProperty(navigator,'xr',{value:{isSessionSupported:async()=>true,requestSession:async(_,opts)=>{window.xrOpts=opts;return xr}}})
 WebGL2RenderingContext.prototype.makeXRCompatible=async()=>{}
 window.XRWebGLLayer=class{constructor(s,gl){this.framebuffer=null;this.framebufferWidth=720;this.framebufferHeight=360;gl.canvas.width=720;gl.canvas.height=360}
 getViewport(v){return {x:v.i*360,y:0,width:360,height:360}}}
 xr.requestReferenceSpace=async()=>({})
 xr.updateRenderState=()=>{}
 xr.end=async()=>xr.dispatchEvent(new Event('end'))
 xr.requestAnimationFrame=fn=>requestAnimationFrame(t=>fn(t,{session:xr,getJointPose:j=>({transform:{position:{x:j==='thumb-tip'?0:window.gap,y:0,z:-.4}}}),getPose:()=>({transform:{matrix:m}}),getViewerPose:()=>({transform:{matrix:m},views:[0,1].map(i=>({i,transform:{matrix:m},projectionMatrix:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]}))})}))
 const draw=WebGL2RenderingContext.prototype.drawArrays
 WebGL2RenderingContext.prototype.drawArrays=function(...args){window.count++;return draw.apply(this,args)}
 """)
 if os.getenv('LOCAL_PICO'):
  page.route('**/pico*',lambda route:route.fulfill(path='web/index.html',content_type='text/html; charset=utf-8'))
 page.goto(os.getenv('XR_URL','http://127.0.0.1:8765/'))
 page.wait_for_selector('#enter:enabled')
 if os.getenv('XR_WARM'):
  page.click('#preview')
  page.wait_for_function("document.querySelector('video').currentTime>1 && count>5")
  page.evaluate('window.count=0')
  page.click('#goVR')
 else:
  page.click('#enter')
 if 'diagnose' in page.url:
  page.wait_for_function("document.querySelector('main').hidden")
  page.wait_for_timeout(1000)
  page.locator('canvas').screenshot(path='probe.png')
  page.wait_for_selector('main',timeout=17500)
  result=page.locator('#msg').inner_text()
  print(result)
  assert 'GL 0' in result and '上传 0' not in result and '实时视频' in result
  b.close()
  raise SystemExit()
 page.wait_for_function("count>10 && document.querySelector('video').currentTime>1")
 print(page.evaluate("()=>[count,document.querySelector('canvas').getContext('webgl2').getError()]"))
 if '/pico' in page.url:
  assert page.evaluate("xrOpts.optionalFeatures.includes('hand-tracking')")
  page.evaluate("""()=>{
    window.hand={hand:{get:k=>k},targetRayMode:'tracked-pointer',targetRaySpace:{}}
    window.gap=.06;fake.inputSources=[hand]
    window.release=()=>{window.gap=.06;fake.dispatchEvent(Object.assign(new Event('select'),{inputSource:hand}))}
  }""")
  def pinch():
   page.wait_for_timeout(500)
   page.evaluate('window.gap=.014')
   page.wait_for_timeout(600)
   page.evaluate('release()')
  pinch()
  assert not page.evaluate("document.querySelector('video').paused")
  page.evaluate('look(0,-5)')
  pinch()
  assert page.evaluate("document.querySelector('video').paused")
  pinch()
  assert not page.evaluate("document.querySelector('video').paused")
  page.evaluate('look(65,0)')
  pinch()
  page.evaluate('look(0,0);fake.inputSources=[]')
  page.wait_for_timeout(400)
  print('Joint pinch with duplicate native select passed')
 else:
  assert page.evaluate('xrOpts===undefined')
 page.evaluate("""()=>{
  const input={targetRaySpace:{},targetRayMode:location.pathname.includes('pico')?'tracked-pointer':'transient-pointer'}
  fake.inputSources=[input]
  window.tap=(x,y)=>{
    const u=(x-384)/800,v=(168-y)/800,c=Math.cos(.10),s=Math.sin(.10)
    const ray=new Float32Array([1,0,0,0,0,1,0,0,-u,s-v*c,c+v*s,0,0,0,0,1])
    for(const type of ['selectstart','select','selectend']){
      const event=new Event(type)
      event.inputSource=input
      event.frame={getPose:()=>({transform:{matrix:type==='selectstart'?ray:m}})}
      fake.dispatchEvent(event)
    }
  }
  tap(384,150)
 }""")
 page.wait_for_timeout(400)
 assert not page.evaluate("document.querySelector('video').paused")
 page.evaluate("tap(384,150)")
 assert page.evaluate("document.querySelector('video').paused")
 page.evaluate("tap(384,75)")
 page.wait_for_function("Math.abs(document.querySelector('video').currentTime-150)<2")
 page.evaluate("tap(384,150)")
 page.wait_for_function("!document.querySelector('video').paused")
 page.evaluate("tap(560,255)")
 assert page.locator('main').is_visible()
 print('Select, pause, seek, resume and exit passed')
 page.click('#enter')
 page.wait_for_function("document.querySelector('main').hidden")
 page.wait_for_timeout(500)
 page.evaluate("fake.dispatchEvent(new Event('squeeze'));look(0,-46)")
 page.wait_for_timeout(1500)
 page.evaluate('look(-18,-44)')
 page.wait_for_timeout(900)
 assert not page.locator('main').is_visible()
 page.evaluate('look(0,-46)')
 page.wait_for_timeout(300)
 page.evaluate('look(-18,-44)')
 page.wait_for_selector('main',timeout=5000)
 assert page.locator('#restart').is_visible()
 assert page.evaluate("document.querySelector('video').paused")
 assert page.evaluate("document.querySelector('canvas').getContext('webgl2').getError()")==0
 print('Gaze exit passed')
 b.close()

