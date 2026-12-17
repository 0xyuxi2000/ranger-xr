// Adapted for WebXR from https://interstellar.lovegpt.me/project.mjs

precision highp float;
uniform highp sampler2D film;
uniform mat4 orientation;
uniform vec4 frustum;
uniform vec4 lens;
uniform vec2 eyes;
uniform vec2 sweep;
uniform vec2 texel;
varying vec2 plane;
const float pi=3.14159265359;
const float a=9./17.;
const float cap=5./36.;
const float foot=1.-cap;

// Interpolate the last and first samples within a single longitude ring.
// REPEAT would mix the poles together, and is unavailable for WebGL 1 NPOT.
vec3 ring(float u,float v,float left,float span){
  float x=fract(u)*span;
  float safe=(span<.75?1.5:.5)*texel.x;
  if(x<safe || x>span-safe){
    float d=x<safe?x:x-span;
    vec3 endColor=texture2D(film,vec2(left+span-safe,v)).rgb;
    vec3 startColor=texture2D(film,vec2(left+safe,v)).rgb;
    return mix(endColor,startColor,.5+.5*d/safe);
  }
  return texture2D(film,vec2(left+x,v)).rgb;
}
vec3 sky(vec2 uv){
  // Extend shutter samples across either pole on the opposite meridian.
  if(uv.y<0. || uv.y>1.){
    uv=vec2(uv.x+.5,1.-abs(1.-abs(uv.y)));
  }
  float guard=1.5*texel.y;
  if(lens.w<1.5)
    return ring(uv.x,clamp(a+(1.-a)*uv.y,a+guard,1.-.5*texel.y),0.,1.);
  // V in the central strip. At each join, sample both sides in their own
  // coordinates so linear filtering cannot pull in the next tile's chroma.
  float y=(1.+8.*uv.y)/9.;
  if(y<.25+guard){
    vec3 n=ring(uv.x,clamp(1.+y-.25,foot+guard,1.-guard),0.,.5);
    if(y<=.25-guard)return n;
    return mix(n,ring(uv.x,.25+guard,0.,1.),.5+.5*(y-.25)/guard);
  }
  if(y>foot-guard){
    vec3 s=ring(uv.x,clamp(y,foot+guard,1.-.5*texel.y),.5,.5);
    if(y>=foot+guard)return s;
    return mix(ring(uv.x,foot-guard,0.,1.),s,.5+.5*(y-foot)/guard);
  }
  return ring(uv.x,y,0.,1.);
}
vec3 cameraColor(vec2 uv){
  if(lens.w<1.5)return texture2D(film,vec2(uv.x,uv.y*a)).rgb;
  // The lower half starts at the top-right of the atlas. Guard the last
  // line before the horizon against chroma bleed from 4:2:0 interpolation.
  vec2 p=uv*.5;
  float lo=.25-1.5*texel.y;
  float hi=.25+.5*texel.y;
  if(p.y<=lo)return texture2D(film,p).rgb;
  if(p.y>=hi)return texture2D(film,p+vec2(.5,-.25)).rgb;
  vec3 top=texture2D(film,vec2(p.x,lo)).rgb;
  vec3 bottom=texture2D(film,vec2(p.x+.5,.5*texel.y)).rgb;
  return mix(top,bottom,(p.y-lo)/(hi-lo));
}
void main(){
  vec2 xy=(plane+frustum.zw)/frustum.xy;
  vec3 ray=normalize(mat3(orientation)*vec3(xy,-1.));
  ray.z=-ray.z;
  float lng=atan(ray.x,ray.z+0.0000001)/pi;
  float lat=asin(clamp(ray.y,-1.,1.))/pi;
  vec2 globe=vec2(.5+.5*lng,clamp(.5-lat,0.,1.));
  if(lens.w<.5) {
    gl_FragColor=vec4(ring(globe.x,globe.y,0.,1.),1.0);
    return;
  }
  vec2 s=vec2(ray.x*.5625,-ray.y)*(.5/(max(.002,ray.z)*lens.z));
  float rim=max(abs(s.x),abs(s.y));
  bool inside=rim<=.525;
  s=clamp(s,vec2(-.525),vec2(.525));
  vec2 q=s;
  for(int i=0;i<3;i++){vec2 r=q*vec2(1.82,1.12);q=s/(.9795+.018*dot(r,r));}
  vec2 absQ=abs(q);
  float k=(1.-smoothstep(.365,.495,absQ.x))*(1.-smoothstep(.383,.495,absQ.y))*step(.0,ray.z)*(inside?1.:0.);
  vec2 tx=clamp(q+vec2(.5),vec2(.0015),vec2(.9985));
  vec3 core=vec3(0.);
  if(k>0.)core=cameraColor(tx);
  if(k>=1.){
    gl_FragColor=vec4(core,1.);
    return;
  }
  vec3 bg=sky(globe);
  // Motion accumulated during the original shutter. Restrict it to the overlap
  // and adjacent field so the deep peripheral view stays clear when paused.
  if(k<.999 && dot(sweep,sweep)>.0000001 && ray.z>.08 && rim<.75){
    vec2 delta=vec2(sweep.x*.5,-sweep.y)/pi;
    vec3 smear=bg;
    for(int i=1;i<=4;i++){
      vec2 d=delta*float(i)*.24;
      smear+=sky(globe+d)+sky(globe-d);
    }
    bg=mix(bg,smear/9.,.95*(1.-smoothstep(.44,.73,rim)));
  }
  // The top image already contains lid closure. Extend the blink onto the surrounding field only.
  float lid=eyes.x;
  if(lid>0.){
    vec2 pt=vec2(.5*plane.x,-.5*plane.y);
    float v=pt.y+.5,shape=3.42*(pt.x+.022)*(pt.x+.022);
    float top=-.45+1.47*lid+.126*shape-.042*pt.x;
    float bot=1.39-.81*lid-.102*shape+.021*pt.x;
    float mask=smoothstep(top-.265,top+.265,v)*(1.-smoothstep(bot-.265,bot+.265,v))*(1.-smoothstep(.783,.976,lid));
    bg=mix(vec3(.041,.019,.016),bg,pow(mask,.57));
  }
  vec3 finalColor=mix(bg,core,k);
  gl_FragColor=vec4(finalColor,1.);
}