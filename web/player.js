import {controls} from './controls.js?v=7'
const origin='https://interstellar.lovegpt.me'
let timeline
const $=s=>document.querySelector(s)
const canvas=$('canvas'),video=$('video'),menu=$('main'),bar=$('footer'),msg=$('#msg')
const enter=$('#enter'),preview=$('#preview'),quality=$('#quality'),seek=$('input')
const params=new URLSearchParams(location.search)
const apple=/Apple/.test(navigator.vendor)
const bridge=params.get('compat')==='1'
if(bridge)quality.value='a2'
const staging=bridge?document.createElement('canvas'):null
const ctx=staging?.getContext('2d',{alpha:false})
const route=location.pathname.replace(/\/$/,'')
const pico=route==='/pico'||(route==='/'&&/pico/i.test(navigator.userAgent))

const fixed=route==='/pico'||route==='/vision-pro'
const probe=!fixed&&params.has('diagnose')
const vision=fixed?route==='/vision-pro':apple||probe||params.has('vision')
if(fixed)$('small').textContent='RANGER 2　 /　'+(vision?'VISION PRO':'PICO')
const gl=canvas.getContext('webgl2',{alpha:vision,depth:vision,antialias:false,xrCompatible:vision})
let timer,report
function status(){
  if(!report)return notice
  const r=report
  return [r.step,tr('帧 ','Frames ')+r.frames,tr('姿态 ','Poses ')+r.poses,tr('双眼绘制 ','Eye draws ')+r.draws,
    tr('视频 ','Video ')+video.videoWidth+'×'+video.videoHeight,tr('上传 ','Uploads ')+r.uploads,
    'GL '+r.error,r.size,r.visibility].filter(Boolean).join(' · ')
}
function finishProbe(){
  const result=status()
  home()
  msg.textContent=result
}
let session,layer,space,hls,source,mode='',dirty=true,pts=0,ready=false,yaw=0,pitch=0,center=0,recenter=true,notice
let program,hud,resume=0
const uniform={}
let xrSupport
function updateNotice(){
  if(xrSupport===undefined){notice=tr('正在检查 WebXR…','Checking WebXR…');return}
  notice=xrSupport?tr('单目全景 · 建议先试 4K，卡顿可切换 2K。','Monoscopic 360° video. Start with 4K or try 2K if playback stutters.'):tr('当前浏览器未提供沉浸式 VR，可拖动预览。请使用支持 WebXR 的头显浏览器。','Drag to look around in Preview. For immersive VR, open this page in a headset browser that supports WebXR.')
  if(bridge)notice=tr('兼容模式 · 请先试 2K 全景预览，再进入 VR。','Compatibility mode. Start with the 2K preview, then enter VR.')
  if(probe)notice=tr('画面测试 · 先全景预览，再进入 VR。依次显示蓝底白十字、静帧和视频，约 12 秒后自动返回。','Start Preview, then enter VR. Look for a white cross on blue, a still frame and live video. The test ends after about 12 seconds.')
}
async function init(){
  if(!gl)throw Error(tr('当前浏览器无法启用 WebGL 2','WebGL 2 is unavailable in this browser'))
  const response=await fetch(origin+'/lenses.mjs')
  if(!response.ok)throw Error(tr('镜头数据加载失败','Could not load camera data'))
  timeline=JSON.parse((await response.text()).replace(/^export default\s+/, '').trim().replace(/;$/, ''))
  program=gl.createProgram()
  function compile(type,code){
    const shader=gl.createShader(type)
    gl.shaderSource(shader,code);gl.compileShader(shader)
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(program,shader)
  }
  compile(gl.VERTEX_SHADER,'attribute vec2 p; varying vec2 plane; void main(){plane=p;gl_Position=vec4(p,0.,1.);}')
  compile(gl.FRAGMENT_SHADER,await (await fetch(new URL('./atlas.frag',import.meta.url))).text())
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  for(const key of ['orientation','frustum','lens','eyes','sweep','texel'])uniform[key]=gl.getUniformLocation(program,key)
  const pos=gl.getAttribLocation(program,'p')
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
  gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(pos)
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
  for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE)
  for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,gl.LINEAR)
  if(video.requestVideoFrameCallback)video.requestVideoFrameCallback(function frame(_,meta){
    pts=meta.mediaTime;dirty=true;video.requestVideoFrameCallback(frame)
  })
  hud=controls(gl,video,tr,key=>{
    if(key==='exit')$('#back').click()
    else if(key==='center')recenter=true
    else if(key==='play')toggle()
    else if(Number.isFinite(video.duration))video.currentTime=Math.max(0,Math.min(video.duration,video.currentTime+(key==='next'?10:-10)))
  })
  preview.disabled=false
  const supported=await navigator.xr?.isSessionSupported('immersive-vr').catch(()=>false)
  enter.disabled=!supported
  $('#goVR').hidden=!supported
  xrSupport=supported
  updateNotice()
  msg.textContent=notice
}
function upload(){
  if(video.readyState<2||video.seeking||!video.videoWidth||!video.videoHeight)return
  // Some immersive browsers suspend inline video frame callbacks.
  if((apple||bridge)&&!dirty&&Math.abs(video.currentTime-pts)<1/32)return
  if(!apple&&!bridge&&!dirty && video.requestVideoFrameCallback && Math.abs(video.currentTime-pts)<.09)return
  if(!dirty || Math.abs(video.currentTime-pts)>.15)pts=video.currentTime
  dirty=false
  if(staging){
    if(staging.width!==video.videoWidth||staging.height!==video.videoHeight){
      staging.width=video.videoWidth;staging.height=video.videoHeight
    }
    ctx.drawImage(video,0,0)
  }
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,staging||video)
  if(!ready&&gl.getError()!==gl.NO_ERROR)throw Error(tr('视频纹理上传失败，请降低清晰度','Video texture failed to load. Try a lower resolution'))
  if(report&&mode==='vr')report.uploads++
  ready=true
  const i=Math.min(timeline.fov.length-1,Math.round((video.requestVideoFrameCallback?pts:video.currentTime)*30))
  gl.uniform2f(uniform.texel,1/video.videoWidth,1/video.videoHeight)
  gl.uniform4f(uniform.lens,1,1,Math.tan((timeline.fov[i]||61000)*Math.PI/360000),2)
  gl.uniform2f(uniform.eyes,timeline.blink[i]||0,0)
  gl.uniform2fv(uniform.sweep,timeline.sweep?.[i]||[0,0])
}
function draw(m,x,y,w,h,fx,fy,ox=0,oy=0){
  if(!ready)return
  gl.viewport(x,y,w,h)
  gl.uniformMatrix4fv(uniform.orientation,false,m)
  gl.uniform4f(uniform.frustum,fx,fy,ox,oy)
  gl.drawArrays(gl.TRIANGLES,0,3)
}
function rotate(m,angle){
  const out=new Float32Array(m),c=Math.cos(angle),s=Math.sin(angle)
  for(let j=0;j<12;j+=4){
    out[j]=c*m[j]+s*m[j+2];out[j+2]=-s*m[j]+c*m[j+2]
  }
  return out
}
let hands=new WeakMap(),lastPinch=-Infinity
function pinch(now){
  if(now-lastPinch<350)return
  lastPinch=now
  hud.input({type:'select',inputSource:{headPinch:true}},space)
}
function readHands(frame){
  if(!frame.getJointPose)return
  const now=performance.now()
  for(const src of frame.session.inputSources||[]){
    if(!src.hand)continue
    const thumb=src.hand.get('thumb-tip'),index=src.hand.get('index-finger-tip')
    if(!thumb||!index)continue
    let a,b
    try{
      a=frame.getJointPose(thumb,space)?.transform.position
      b=frame.getJointPose(index,space)?.transform.position
    }catch{continue}
    let state=hands.get(src)
    if(!state){state={};hands.set(src,state)}
    if(!a||!b){state.armed=false;state.since=null;continue}
    const gap=Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
    // Separate press and release distances prevent chatter when fingertips touch.
    if(gap>=.038){
      state.armed=true;state.since=null
      state.opened??=now
      if(now-state.opened>300)state.consumed=false
    }else if(state.armed&&gap<=.023){
      state.since??=now
      if(now-state.since>=55){
        state.armed=false;state.consumed=true;state.opened=null
        pinch(now)
      }
    }else state.since=null
  }
}
function xrFrame(t,frame){
  if(frame.session!==session||mode!=='vr')return
  try{
    session.requestAnimationFrame(xrFrame)
    const r=report
    r.frames++;r.first??=t;r.visibility=session.visibilityState
    const elapsed=t-r.first
    if(probe&&elapsed>=12000){finishProbe();return}
    const pose=frame.getViewerPose(space)
    if(pose)r.poses++
    // Exercise the compositor before sampling video or running the panorama shader.
    if(probe&&elapsed<2200){
      r.step=tr('图层测试','Layer test')
      gl.bindFramebuffer(gl.FRAMEBUFFER,layer.framebuffer)
      gl.clearColor(.03,.24,.55,1)
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      gl.clearColor(1,1,1,1)
      gl.enable(gl.SCISSOR_TEST)
      for(const view of pose?.views||[]){
        const v=layer.getViewport(view),x=v.x+v.width/2,y=v.y+v.height/2
        gl.scissor(x-55,y-5,110,10);gl.clear(gl.COLOR_BUFFER_BIT)
        gl.scissor(x-5,y-55,10,110);gl.clear(gl.COLOR_BUFFER_BIT)
      }
      gl.disable(gl.SCISSOR_TEST)
      r.error ||= gl.getError()
      return
    }
    if(!pose){hud.reset();r.step=tr('等待姿态','Waiting for head tracking');return}
    if(!probe&&timer){clearTimeout(timer);timer=null}
    const hold=probe&&elapsed<4800&&r.warmed
    r.step=hold?tr('预览静帧','Still frame'):tr('实时视频','Live video')
    hud.update(t,pose.transform.matrix,frame,space)
    if(pico&&session&&session.visibilityState!=='visible-blurred')readHands(frame)
    if(!session)return
    if(recenter){
      const m=pose.transform.matrix
      center=-Math.atan2(m[8],m[10]);recenter=false
    }
    // Keep WebKit's video copy off the opaque XR framebuffer.
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    if(!hold)upload()
    gl.bindFramebuffer(gl.FRAMEBUFFER,layer.framebuffer)
    gl.clearColor(0,0,0,1)
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    gl.useProgram(program)
    for(const view of pose.views){
      const v=layer.getViewport(view),p=view.projectionMatrix
      draw(rotate(view.transform.matrix,center),v.x,v.y,v.width,v.height,p[0],p[5],p[8],p[9])
      if(ready)r.draws++
      hud.draw(view,v,program)
    }
    if(probe)r.error ||= gl.getError()
  }catch(e){fail(e)}
}
function flat(){
  if(mode!=='flat')return
  try{
    if(canvas.width!==innerWidth||canvas.height!==innerHeight){canvas.width=innerWidth;canvas.height=innerHeight}
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);upload()
    const c=Math.cos(pitch),s=Math.sin(pitch)
    draw(rotate([1,0,0,0,0,c,s,0,0,-s,c,0,0,0,0,1],yaw),0,0,innerWidth,innerHeight,1.3*innerHeight/innerWidth,1.3)
    requestAnimationFrame(flat)
  }catch(e){fail(e)}
}
function home(){
  clearTimeout(timer);timer=null
  if(video.readyState>=1)resume=video.ended?0:video.currentTime
  $('#restart').hidden=resume<1
  mode='';video.pause();hls?.stopLoad();menu.hidden=false;bar.hidden=true
  if(session){const old=session;session=null;old.end().catch(()=>{})}
}
function fail(e){console.error(e.stack);home();msg.textContent=tr('播放失败 · ','Playback failed · ')+e.message+tr('。请检查网络或尝试 2K。',' · Check your connection or try 2K.')}
function play(){
  if(source!==quality.value){
    const track=quality.value
    const codec='hvc1.2.4.L180.90'
    const native=!!video.canPlayType('application/vnd.apple.mpegurl')
    const mse=window.MediaSource||window.ManagedMediaSource
    const useNative=native&&(params.get('native')==='1'||!window.Hls?.isSupported()||!mse?.isTypeSupported('video/mp4; codecs="'+codec+'"')&&track.startsWith('h'))
    if(!useNative&&track.startsWith('h')&&!mse?.isTypeSupported('video/mp4; codecs="'+codec+'"'))throw Error(tr('浏览器未报告 HEVC 媒体源支持','This browser does not support HEVC via Media Source Extensions'))
    hls?.destroy();hls=null;ready=false;dirty=true;pts=0
    const url=origin+'/media/'+track+'/play.m3u8'
    if(!useNative&&window.Hls?.isSupported()){
      hls=new Hls({startPosition:resume,maxBufferLength:18,backBufferLength:15})
      hls.on(Hls.Events.ERROR,(_,e)=>{if(e.fatal&&mode){source=null;fail(Error(e.details))}})
      hls.attachMedia(video);hls.loadSource(url)
    }else if(native){
      video.addEventListener('loadedmetadata',()=>{video.currentTime=resume},{once:true})
      video.src=url
    }
    else throw Error(tr('浏览器不支持 HLS','HLS is unavailable in this browser'))
    source=track
  }else hls?.startLoad(video.currentTime)
  if(video.ended)video.currentTime=0
  video.play().catch(e=>{if(mode&&e.name!=='AbortError')fail(e)})
}
video.addEventListener('error',()=>{
  if(mode&&!hls){source=null;fail(Error(tr('原生 HLS 播放失败，请检查网络或改用 H.264','Native HLS playback failed. Try H.264')))}
})
function toggle(){
  if(video.paused)video.play().catch(e=>{if(mode&&e.name!=='AbortError')fail(e)})
  else video.pause()
}
enter.onclick=async()=>{
  if(mode==='vr')return
  try{
    const warmed=mode==='flat'&&ready
    mode='vr';msg.textContent=tr('正在进入 VR…','Entering VR…')
    const pending=pico
      ?navigator.xr.requestSession('immersive-vr',{optionalFeatures:['hand-tracking']})
      :navigator.xr.requestSession('immersive-vr')
    try{
      if(!warmed)play()
      else if(video.paused)video.play().catch(fail)
    }catch(e){pending.then(s=>s.end()).catch(()=>{});throw e}
    const xr=await pending
    if(mode!=='vr'){await xr.end();return}
    hands=new WeakMap();lastPinch=-Infinity
    hud.reset();space=null;session=xr
    report={step:tr('准备图层','Preparing XR layer'),frames:0,poses:0,draws:0,uploads:0,error:0,warmed}
    timer=setTimeout(()=>{if(session===xr)finishProbe()},probe?15000:12000)
    xr.addEventListener('end',()=>{if(session===xr){session=null;home();msg.textContent=probe?status():notice}})
    for(const type of ['selectstart','select','selectend']){
      xr.addEventListener(type,e=>{
        if(session!==xr)return
        const src=e.inputSource
        if(pico&&(src?.hand||src?.profiles?.some(name=>name.includes('hand')))){
          // The browser may fire select on release, after a joint pinch already fired.
          if(type==='select'&&!hands.get(src)?.consumed)pinch(performance.now())
          return
        }
        hud.input(e,space)
      })
    }
    xr.addEventListener('squeeze',e=>{if(!pico||!e.inputSource?.hand)recenter=true})
    if(!gl.getContextAttributes()?.xrCompatible)await gl.makeXRCompatible?.()
    if(session!==xr)return
    layer=new XRWebGLLayer(xr,gl,{alpha:vision,depth:vision,ignoreDepthValues:true,antialias:false,framebufferScaleFactor:vision ? .75 : 1})
    report.size=layer.framebufferWidth+'×'+layer.framebufferHeight
    report.step=tr('等待参考空间','Waiting for reference space')
    xr.updateRenderState({baseLayer:layer})
    space=await xr.requestReferenceSpace('local')
    if(session!==xr)return
    report.step=tr('等待首帧','Waiting for first frame')
    dirty=true;recenter=true;bar.hidden=true;menu.hidden=true;xr.requestAnimationFrame(xrFrame)
  }catch(e){fail(e)}
}
$('#goVR').onclick=enter.onclick
preview.onclick=()=>{
  if(mode)return
  try{mode='flat';play();menu.hidden=true;bar.hidden=false;yaw=pitch=0;flat()}catch(e){fail(e)}
}
canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId)
canvas.onpointermove=e=>{
  if(canvas.hasPointerCapture(e.pointerId)){
    yaw+=e.movementX*.004;pitch=Math.max(-1.56,Math.min(1.56,pitch+e.movementY*.004))
  }
}
$('#back').onclick=()=>{home();msg.textContent=notice}
$('#restart').onclick=()=>{
  resume=0
  if(video.readyState>=1)video.currentTime=0
  $('#restart').hidden=true
  msg.textContent=tr('已回到开头，请选择进入 VR 或全景预览。','Ready to replay. Choose Enter VR or Preview.')
}
$('#toggle').onclick=toggle
video.onpause=()=>$('#toggle').textContent=tr('继续','Resume')
video.onplay=()=>$('#toggle').textContent=tr('暂停','Pause')
video.onended=()=>{home();msg.textContent=tr('播放完毕，可重新进入。','Playback finished. Enter VR or start Preview to watch again.')}
video.ontimeupdate=()=>{
  const t=Math.floor(video.currentTime)
  seek.value=video.currentTime
  $('output').textContent=Math.floor(t/60)+':'+String(t%60).padStart(2,'0')
}
video.ondurationchange=()=>{if(Number.isFinite(video.duration))seek.max=video.duration}
seek.oninput=()=>video.currentTime=+seek.value
document.onkeydown=e=>{if(mode==='flat'&&e.key==='Escape')$('#back').click()}
canvas.onwebglcontextlost=()=>fail(Error(tr('图形上下文丢失，请刷新页面','Graphics context lost. Reload the page')))
const langButton=$('#language')
let language=params.get('lang')
if(!['zh','en'].includes(language)){
  try{language=localStorage.getItem('ranger-lang')}catch{}
  if(!['zh','en'].includes(language))language=/^zh/i.test(navigator.language)?'zh':'en'
}
function tr(zh,en){return language==='en'?en:zh}
function localize(){
  document.documentElement.lang=tr('zh-CN','en')
  $('h1').textContent=tr('星际穿越','Interstellar')
  document.title='RANGER XR · '+$('h1').textContent
  langButton.textContent=tr('English','中文')
  langButton.lang=tr('en','zh-CN')
  $('main p').textContent=pico
    ?tr('伸手到视野前方，张开拇指和食指，再捏合唤出控制栏。转头用白点瞄准，再捏合确认。也可低头 45° 停留 1 秒。','Hold your hand in view. Open your thumb and index finger, then pinch to show controls. Aim with your head and pinch again to select. Or look down 45° for one second.')
    :tr('捏合或扣扳机唤出控制栏，点按进度条跳转，点空白收起。也可低头约 45° 停留 1 秒，用头部指向操作。','Pinch or press the trigger to show controls. Tap the timeline to seek or tap outside to close. For hands-free controls, look down 45° for one second.')
  enter.textContent=$('#goVR').textContent=tr('进入 VR','Enter VR')
  preview.textContent=tr('全景预览','360° Preview')
  $('#restart').textContent=tr('回到开头','Start over')
  $('#back').textContent=tr('返回','Back')
  $('#toggle').textContent=video.paused?tr('继续','Resume'):tr('暂停','Pause')
  $('main a').textContent=tr('原作 · RANGER 2 ↗','Original experience · RANGER 2 ↗')
  canvas.setAttribute('aria-label',tr('全景预览，拖动查看四周','360° preview. Drag to look around.'))
  quality.setAttribute('aria-label',tr('播放清晰度','Video quality'))
  seek.setAttribute('aria-label',tr('播放位置','Playback position'))
  updateNotice()
  msg.textContent=notice
}
langButton.onclick=()=>{
  language=tr('en','zh')
  try{localStorage.setItem('ranger-lang',language)}catch{}
  const url=new URL(location.href)
  url.searchParams.set('lang',language)
  history.replaceState(null,'',url)
  localize()
}
localize()
init().catch(fail)

