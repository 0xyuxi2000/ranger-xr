// A world-oriented panel at optical infinity, matching the mono panorama.
const rad=Math.PI/180
const buttons=[
  [24,108,232,88,'−10 秒','back'],[268,108,232,88,'暂停','play'],[512,108,232,88,'+10 秒','next'],
  [24,212,354,92,'重置朝向','center'],[390,212,354,92,'返回首页','exit']
]
const time=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
export function controls(gl,video,act){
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
  let basis,down,last,idle,focus,start,fired,armed,paint
  function reset(){
    basis=null;down=null;focus=null;fired=false;armed=true;last=null;paint=-Infinity
  }
  reset()
  function update(t,m){
    if(last!=null&&t-last>350)reset()
    last=t
    const x=-m[8],y=-m[9],z=-m[10]
    if(y>-Math.sin(25*rad)){reset();return}
    if(!basis){
      if(!armed||y>-Math.sin(45*rad)){down=null;return}
      down??=t
      if(t-down<1000)return
      const a=Math.atan2(-x,-z),s=Math.sin(a),b=Math.cos(a)
      const p=-39*rad,h=Math.sin(p),v=Math.cos(p)
      basis=new Float32Array([b,0,-s,s*h,v,b*h,-s*v,h,-b*v])
      idle=t;armed=false
    }
    const dot=i=>x*basis[i]+y*basis[i+1]+z*basis[i+2]
    const d=dot(6),cx=384+800*dot(0)/d,cy=168-800*dot(3)/d
    const hit=d>0&&buttons.find(([l,top,w,h])=>cx>=l&&cx<=l+w&&cy>=top&&cy<=top+h)
    if(hit!==focus){focus=hit;start=t;fired=false}
    if(hit&&!fired)idle=t
    if(t-idle>5000){basis=null;focus=null;return}
    const progress=hit?Math.min(1,(t-start)/(hit[5]==='exit'?2000:1500)):0
    if(progress===1&&!fired){
      fired=true;act(hit[5])
      if(['exit','center'].includes(hit[5])){basis=null;return}
    }
    if(t-paint<32)return
    paint=t
    c.fillStyle='#0b1019';c.fillRect(0,0,768,336)
    c.textBaseline='middle';c.textAlign='left';c.font='24px sans-serif';c.fillStyle='#ffdfb7'
    c.fillText('转头对准按钮并停留',24,40)
    c.textAlign='right';c.fillText(time(video.currentTime)+' / '+time(video.duration||301),744,40)
    c.fillStyle='#47505c';c.fillRect(24,74,720,5)
    c.fillStyle='#ffdfb7';c.fillRect(24,74,720*video.currentTime/(video.duration||301),5)
    c.textAlign='center';c.font='bold 30px sans-serif'
    for(const item of buttons){
      const [l,top,w,h,label,key]=item
      c.fillStyle=item===hit?'#865833':'#253040';c.fillRect(l,top,w,h)
      c.fillStyle='white';c.fillText(key==='play'&&video.paused?'继续':label,l+w/2,top+h/2)
    }
    if(d>0&&Number.isFinite(cx+cy)){
      c.beginPath();c.arc(cx,cy,6,0,2*Math.PI);c.fill()
      c.strokeStyle='#ffcf83';c.lineWidth=5;c.beginPath();c.arc(cx,cy,22,-Math.PI/2,Math.PI*(2*progress-.5));c.stroke()
    }
    gl.activeTexture(gl.TEXTURE1)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,canvas)
    gl.activeTexture(gl.TEXTURE0)
  }
  function draw(view,v,film){
    if(!basis)return
    const p=view.projectionMatrix
    gl.viewport(v.x,v.y,v.width,v.height)
    gl.useProgram(program);gl.uniform1i(u.panel,1)
    gl.uniformMatrix3fv(u.basis,false,basis);gl.uniformMatrix4fv(u.eye,false,view.transform.matrix)
    gl.uniform4f(u.f,p[0],p[5],p[8],p[9])
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.useProgram(film)
  }
  return {reset,update,draw}
}
