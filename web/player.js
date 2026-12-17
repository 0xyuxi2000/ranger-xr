import {controls} from './controls.js'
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
const gl=canvas.getContext('webgl2',{alpha:false,depth:false,antialias:false})
let session,layer,space,hls,source,mode='',dirty=true,pts=0,ready=false,yaw=0,pitch=0,center=0,recenter=true,notice
let program,hud,resume=0
const uniform={}
async function init(){
  if(!gl)throw Error('当前浏览器无法启用 WebGL 2')
  const response=await fetch(origin+'/lenses.mjs')
  if(!response.ok)throw Error('镜头数据加载失败')
  timeline=JSON.parse((await response.text()).replace(/^export default\s+/, '').trim().replace(/;$/, ''))
  program=gl.createProgram()
  function compile(type,code){
    const shader=gl.createShader(type)
    gl.shaderSource(shader,code);gl.compileShader(shader)
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(program,shader)
  }
  compile(gl.VERTEX_SHADER,'attribute vec2 p; varying vec2 plane; void main(){plane=p;gl_Position=vec4(p,0.,1.);}')
  compile(gl.FRAGMENT_SHADER,await (await fetch('atlas.frag')).text())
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
  hud=controls(gl,video,key=>{
    if(key==='exit')$('#back').click()
    else if(key==='center')recenter=true
    else if(key==='play')toggle()
    else if(Number.isFinite(video.duration))video.currentTime=Math.max(0,Math.min(video.duration,video.currentTime+(key==='next'?10:-10)))
  })
  preview.disabled=false
  const supported=await navigator.xr?.isSessionSupported('immersive-vr').catch(()=>false)
  enter.disabled=!supported
  $('#goVR').hidden=!supported
  notice=supported?'单目全景 · 建议先试 4K，卡顿可切换 2K。':'当前浏览器未提供沉浸式 VR，可拖动预览。请使用支持 WebXR 的头显浏览器。'
  if(bridge)notice='兼容模式 · 请先试 2K 全景预览，再进入 VR。'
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
  if(!ready&&gl.getError()!==gl.NO_ERROR)throw Error('视频纹理上传失败，请降低清晰度')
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
function xrFrame(t,frame){
  if(frame.session!==session||mode!=='vr')return
  try{
    session.requestAnimationFrame(xrFrame)
    const pose=frame.getViewerPose(space)
    if(!pose||session.visibilityState==='hidden'){hud.reset();return}
    hud.update(t,pose.transform.matrix)
    if(!session)return
    if(recenter){
      const m=pose.transform.matrix
      center=-Math.atan2(m[8],m[10]);recenter=false
    }
    // Keep WebKit's video copy off the opaque XR framebuffer.
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    upload()
    gl.bindFramebuffer(gl.FRAMEBUFFER,layer.framebuffer)
    gl.clear(gl.COLOR_BUFFER_BIT)
    for(const view of pose.views){
      const v=layer.getViewport(view),p=view.projectionMatrix
      draw(rotate(view.transform.matrix,center),v.x,v.y,v.width,v.height,p[0],p[5],p[8],p[9])
      hud.draw(view,v,program)
    }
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
  if(video.readyState>=1)resume=video.ended?0:video.currentTime
  $('#restart').hidden=resume<1
  mode='';video.pause();hls?.stopLoad();menu.hidden=false;bar.hidden=true
  if(session){const old=session;session=null;old.end().catch(()=>{})}
}
function fail(e){console.error(e.stack);home();msg.textContent='播放失败 · '+e.message+'。请检查网络或尝试 2K。'}
function play(){
  if(source!==quality.value){
    const track=quality.value
    const codec='hvc1.2.4.L180.90'
    const native=!!video.canPlayType('application/vnd.apple.mpegurl')
    const mse=window.MediaSource||window.ManagedMediaSource
    const useNative=native&&(params.get('native')==='1'||!window.Hls?.isSupported()||!mse?.isTypeSupported('video/mp4; codecs="'+codec+'"')&&track.startsWith('h'))
    if(!useNative&&track.startsWith('h')&&!mse?.isTypeSupported('video/mp4; codecs="'+codec+'"'))throw Error('浏览器未报告 HEVC 媒体源支持')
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
    else throw Error('浏览器不支持 HLS')
    source=track
  }else hls?.startLoad(video.currentTime)
  if(video.ended)video.currentTime=0
  video.play().catch(e=>{if(mode&&e.name!=='AbortError')fail(e)})
}
video.addEventListener('error',()=>{
  if(mode&&!hls){source=null;fail(Error('原生 HLS 播放失败，请检查网络或改用 H.264'))}
})
function toggle(){if(video.paused)video.play().catch(fail);else video.pause()}
enter.onclick=async()=>{
  if(mode==='vr')return
  try{
    const warmed=mode==='flat'&&ready
    mode='vr';msg.textContent='正在进入 VR…'
    const pending=navigator.xr.requestSession('immersive-vr')
    try{
      if(!warmed)play()
      else if(video.paused)video.play().catch(fail)
    }catch(e){pending.then(s=>s.end()).catch(()=>{});throw e}
    const xr=await pending
    if(mode!=='vr'){await xr.end();return}
    hud.reset();session=xr
    xr.addEventListener('end',()=>{if(session===xr){session=null;home();msg.textContent=notice}})
    xr.addEventListener('select',toggle)
    xr.addEventListener('squeeze',()=>recenter=true)
    await gl.makeXRCompatible?.()
    layer=new XRWebGLLayer(xr,gl,{depth:false,antialias:false})
    xr.updateRenderState({baseLayer:layer})
    space=await xr.requestReferenceSpace('local')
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
  msg.textContent='已回到开头，请选择进入 VR 或全景预览。'
}
$('#toggle').onclick=toggle
video.onpause=()=>$('#toggle').textContent='继续'
video.onplay=()=>$('#toggle').textContent='暂停'
video.onended=()=>{home();msg.textContent='播放完毕，可重新进入。'}
video.ontimeupdate=()=>{
  const t=Math.floor(video.currentTime)
  seek.value=video.currentTime
  $('output').textContent=Math.floor(t/60)+':'+String(t%60).padStart(2,'0')
}
video.ondurationchange=()=>{if(Number.isFinite(video.duration))seek.max=video.duration}
seek.oninput=()=>video.currentTime=+seek.value
document.onkeydown=e=>{if(mode==='flat'&&e.key==='Escape')$('#back').click()}
canvas.onwebglcontextlost=()=>fail(Error('图形上下文丢失，请刷新页面'))
init().catch(fail)

