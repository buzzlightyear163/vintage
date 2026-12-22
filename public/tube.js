// The picture tube: phosphor afterglow, bloom, scanlines, curved glass and bezel.
export function tube(cv,src){
const gl=cv.getContext('webgl',{antialias:false,alpha:false});let P={},F=[],tex,W,H;
const VS='attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
const FS={
 hold:'uniform sampler2D a,b;uniform float top;void main(){float t=texture2D(a,vec2(v.x,1.-v.y)).r;float o=texture2D(b,v).r*step(v.y,top);gl_FragColor=vec4(vec3(max(t,o*.8-.012)),1.);}',
 blur:'uniform sampler2D a;uniform vec2 d;void main(){float s=texture2D(a,v).r*.2;for(int i=1;i<6;i++){float f=float(i);float w=.15*exp(-f*f*.1);s+=(texture2D(a,v+d*f).r+texture2D(a,v-d*f).r)*w;}gl_FragColor=vec4(vec3(s),1.);}',
 tube:`uniform sampler2D a,b;uniform vec2 res;uniform float k,lines,gr,bez,scan;
 vec2 bend(vec2 c){return c*(1.+k*c.yx*c.yx);}
 void main(){vec2 m=vec2(bez)/res;vec2 c=(v-.5)/(.5-m)*.5*2.;vec2 s=bend(c);vec2 u=s*.5+.5;
 vec3 base=mix(vec3(1.,.57,.06),vec3(.22,1.,.36),gr),hot=mix(vec3(1.,.84,.46),vec3(.78,1.,.8),gr);
 vec2 q=abs(s);float r=.045;vec2 asp=vec2(res.x/res.y,1.);if(asp.x<1.)asp=vec2(1.,res.y/res.x);
 vec2 e=max((q-1.)*asp+r*2.,0.);float dist=length(e)-r*2.;float inside=1.-smoothstep(-.004,.004,dist);
 float t=texture2D(a,u).r;float glow=texture2D(b,u).r;
 float sc=1.-scan+scan*sin(u.y*lines*6.28318);sc=mix(sc,1.,t*.25);
 vec3 col=mix(base*t,hot*t,smoothstep(.6,1.,t)*.8)*sc*1.08+base*glow*.42;
 float vig=1.-.32*dot(c*c,c*c)*.5;col+=base*(.030+.02*(1.-dot(c,c)*.4));col*=vig;
 float gl0=smoothstep(.9,0.,length((c-vec2(-.55,.75))*vec2(.8,1.5)));col+=vec3(.022)*gl0;
 vec2 w=clamp(1.-abs(1.-u),0.,1.);vec2 uu=u;if(u.x>1.)uu.x=2.-u.x;if(u.x<0.)uu.x=-u.x;if(u.y>1.)uu.y=2.-u.y;if(u.y<0.)uu.y=-u.y;
 float edge=exp(-max(dist,0.)*26.);vec3 plastic=vec3(.105,.095,.082)+base*texture2D(b,uu).r*.5*edge;plastic*=.6+.4*smoothstep(0.,.02,dist);
 gl_FragColor=vec4(mix(plastic,col,inside),1.);}`};
function prog(f){const p=gl.createProgram();for(const [t,s] of [[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,'precision highp float;varying vec2 v;'+f]]){const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))console.warn(gl.getShaderInfoLog(o));gl.attachShader(p,o)}gl.bindAttribLocation(p,0,'p');gl.linkProgram(p);return p}
const mk=(w,h)=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);for(const [a,b] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,a,b);const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);return{t,f,w,h}};
if(gl){for(const n in FS)P[n]=prog(FS[n]);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0)}
function pass(p,to,texs,un){gl.useProgram(p);gl.bindFramebuffer(gl.FRAMEBUFFER,to?to.f:null);gl.viewport(0,0,to?to.w:W,to?to.h:H);texs.forEach((t,i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);gl.uniform1i(gl.getUniformLocation(p,'ab'[i]),i)});for(const n in un||{}){const l=gl.getUniformLocation(p,n),v=un[n];Array.isArray(v)?gl.uniform2f(l,...v):gl.uniform1f(l,v)}gl.drawArrays(gl.TRIANGLES,0,3)}

return{gl,
 size(w,h){W=w;H=h;if(!gl)return;for(const f of [tex,...F,F.b1,F.b2])if(f){gl.deleteTexture(f.t);gl.deleteFramebuffer(f.f)}
  tex=mk(W,H);F=[mk(W,H),mk(W,H)];F.b1=mk(W>>2,H>>2);F.b2=mk(W>>2,H>>2)},
 show(o){
  if(!gl){const c=cv.getContext('2d');c.globalCompositeOperation='source-over';c.drawImage(src,0,0);c.globalCompositeOperation='multiply';c.fillStyle=o.green>.5?'#4f6':'#fa2';c.fillRect(0,0,W,H);return}
  if(o.dirty){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex.t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src)}
  F.reverse();pass(P.hold,F[0],[tex.t,F[1].t],{top:o.top});
  pass(P.blur,F.b1,[F[0].t],{d:[1.3/F.b1.w,0]});pass(P.blur,F.b2,[F.b1.t],{d:[0,1.3/F.b2.h]});
  pass(P.tube,null,[F[0].t,F.b2.t],{res:[W,H],k:o.curve,lines:o.lines,scan:o.scan??.2,gr:o.green,bez:o.bez});
 }}}
