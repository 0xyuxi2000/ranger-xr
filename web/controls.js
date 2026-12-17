// A world-oriented panel at optical infinity, matching the mono panorama.
const rad=Math.PI/180
const time=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
export function controls(gl,video,t,act){
  const buttons=[
    [24,108,232,88,()=>t('−10 秒','−10 s'),'back'],[268,108,232,88,()=>t('暂停','Pause'),'play'],[512,108,232,88,()=>t('+10 秒','+10 s'),'next'],
    [24,212,354,92,()=>t('重置朝向','Recenter'),'center'],[390,212,354,92,()=>t('返回首页','Exit VR'),'exit']
  ]
  const canvas=document.createElement('canvas')
  canvas.width=768;canvas.height=336
  const c=canvas.getContext('2d')
  const program=gl.createProgram()
  function shader(type,src){
    const s=gl.createShader(type)
    gl.shaderSource(s,'#version 300 es\n'+src);gl.compileShader(s)
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
    gl.attachShader(program,s)
  }
  shader(gl.VERTEX_SHADER,`
    uniform mat3 basis;
    uniform mat4 eye;
    uniform vec4 f;
    out vec2 uv;
    void main(){
      uv=vec2(gl_VertexID&1,gl_VertexID>>1);
      vec3 v=transpose(mat3(eye))*basis*vec3((uv-.5)*vec2(.96,-.42),1.);
      gl_Position=vec4(v.xy*f.xy+v.z*f.zw,0.,-v.z);
    }`)
  shader(gl.FRAGMENT_SHADER,`
    precision highp float;
    uniform sampler2D panel;
    in vec2 uv;
    out vec4 color;
    void main(){color=texture(panel,uv);}`)
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
  const u=Object.fromEntries(['basis','eye','f','panel'].map(k=>[k,gl.getUniformLocation(program,k)]))
  const tex=gl.createTexture()
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,tex)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.activeTexture(gl.TEXTURE0)
  let manual=false,head,pointer,pressed=new Map()
  let basis,down,last,idle,focus,start,fired,armed,paint
  function reset(){
    manual=false;pressed.clear();pointer=null
    basis=null;down=null;focus=null;fired=false;armed=true;last=null;paint=-Infinity
  }
  reset()
  function open(m,p,t){
    const a=Math.atan2(m[8],m[10]),s=Math.sin(a),b=Math.cos(a)
    const h=Math.sin(p),v=Math.cos(p)
    basis=new Float32Array([b,0,-s,s*h,v,b*h,-s*v,h,-b*v])
    idle=t;armed=false;paint=-Infinity
  }
  // Match the angular projection used by the panel vertex shader.
  function locate(m){
    const dot=i=>-m[8]*basis[i]-m[9]*basis[i+1]-m[10]*basis[i+2]
    const d=dot(6)
    if(d<=0)return {}
    const cx=384+800*dot(0)/d,cy=168-800*dot(3)/d
    const hit=buttons.find(([l,top,w,h])=>cx>=l&&cx<=l+w&&cy>=top&&cy<=top+h)
    return {cx,cy,hit,seek:cx>=12&&cx<=756&&cy>=48&&cy<104}
  }
  function ray(frame,input,space){
    if(!space||!frame||!input?.targetRaySpace)return
    return frame.getPose(input.targetRaySpace,space)?.transform.matrix
  }
  function input(e,space){
    if(!head||last==null)return
    const source=e.inputSource
    if(e.type==='selectstart'){
      // visionOS transient pointers aim at the start of the pinch.
      pressed.set(source,{basis,m:ray(e.frame,source,space)?.slice()})
      return
    }
    if(e.type==='selectend'){pressed.delete(source);return}
    const initial=pressed.get(source)
    pressed.delete(source)
    if(initial&&initial.basis!==basis)return
    if(!basis){
      manual=true;pointer=source
      open(head,Math.max(-1.35,Math.min(1.35,Math.asin(Math.max(-1,Math.min(1,-head[9])))-.10)),last)
      return
    }
    const target=initial?.m||ray(e.frame,source,space)
    if(!target&&source?.targetRaySpace&&source.targetRayMode!=='gaze')return
    const {hit,cx,seek}=locate(target||head)
    if(!hit&&!seek){reset();return}
    pointer=source;idle=last;paint=-Infinity
    if(seek){
      if(Number.isFinite(video.duration)&&video.duration>0)
        video.currentTime=Math.max(0,Math.min(video.duration-.05,(cx-24)/720*video.duration))
    }else{
      focus=hit;fired=true
      act(hit[5])
      if(['exit','center'].includes(hit[5]))reset()
    }
  }
  function update(now,m,frame,space){
    if(last!=null&&now-last>1000)reset()
    last=now;head=m
    const y=-m[9]
    if(!manual&&y>-Math.sin(25*rad)){down=null;armed=true;basis=null;focus=null;return}
    if(!basis){
      if(!armed||y>-Math.sin(45*rad)){down=null;return}
      down??=now
      if(now-down<1000)return
      open(m,-39*rad,now)
    }
    const tracked=manual&&pointer?.targetRayMode==='tracked-pointer'&&
      Array.from(frame.session.inputSources||[]).includes(pointer)
    const aim=tracked?ray(frame,pointer,space):null
    const {cx,cy,hit,seek}=manual&&!aim&&pointer?.targetRaySpace&&pointer.targetRayMode!=='gaze'?{}:locate(aim||m)
    if(hit!==focus){focus=hit;start=now;fired=false}
    if(!manual&&hit&&!fired)idle=now
    if(now-idle>(manual?8000:5000)){reset();armed=false;return}
    const progress=!manual&&hit?Math.min(1,(now-start)/(hit[5]==='exit'?2000:1500)):0
    if(progress===1&&!fired){
      fired=true;act(hit[5])
      if(['exit','center'].includes(hit[5])){basis=null;return}
    }
    if(now-paint<32)return
    paint=now
    c.fillStyle='#0b1019';c.fillRect(0,0,768,336)
    c.textBaseline='middle';c.textAlign='left';c.font='24px sans-serif';c.fillStyle='#ffdfb7'
    c.fillText(manual?(pointer?.headPinch?t('白点瞄准 · 捏合确认','Aim with the dot and pinch'):t('点按进度条跳转 · 点空白收起','Tap to seek · Tap outside to close')):t('转头对准按钮并停留','Hold the dot over a button'),24,30,505)
    c.textAlign='right';c.fillText(time(video.currentTime)+' / '+time(video.duration||301),744,30)
    c.fillStyle='#47505c';c.fillRect(24,70,720,10)
    c.fillStyle='#ffdfb7';const played=720*video.currentTime/(video.duration||301)
    c.fillRect(24,70,played,10)
    c.beginPath();c.arc(24+played,75,12,0,2*Math.PI);c.fill()
    if(seek&&aim){c.fillStyle='white';c.fillRect(cx-2,57,4,36)}
    c.textAlign='center';c.font='bold 30px sans-serif'
    for(const item of buttons){
      const [l,top,w,h,label,key]=item
      c.fillStyle=item===hit?'#865833':'#253040';c.fillRect(l,top,w,h)
      c.fillStyle='white';c.fillText(key==='play'&&video.paused?t('继续','Resume'):label(),l+w/2,top+h/2)
    }
    if((!manual||aim||!pointer?.targetRaySpace)&&Number.isFinite(cx+cy)){
      c.beginPath();c.arc(cx,cy,6,0,2*Math.PI);c.fill()
      c.strokeStyle='#ffcf83';c.lineWidth=5;c.beginPath();c.arc(cx,cy,22,-Math.PI/2,Math.PI*(2*progress-.5));c.stroke()
    }
    gl.activeTexture(gl.TEXTURE1)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,canvas)
    gl.activeTexture(gl.TEXTURE0)
  }
  function draw(view,v,film){
    if(!basis||paint===-Infinity)return
    const p=view.projectionMatrix
    gl.viewport(v.x,v.y,v.width,v.height)
    gl.useProgram(program);gl.uniform1i(u.panel,1)
    gl.uniformMatrix3fv(u.basis,false,basis);gl.uniformMatrix4fv(u.eye,false,view.transform.matrix)
    gl.uniform4f(u.f,p[0],p[5],p[8],p[9])
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.useProgram(film)
  }
  return {reset,update,draw,input}
}
