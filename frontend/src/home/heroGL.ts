import {clamp,damp,easeInOut,easeOut,lerp,motion,rng,smooth,tween,type RGB} from './util'
import type {Theme} from './theme'
import type {Edition} from './data'
import {headerHeight,view as S} from './view'
import {buildRingDots} from './ringGlyph'
import {createGL,locate,makeProgram} from './gl'
import {YearRoll} from './roll'
import type {HeroEls,HeroLike} from './heroTypes'

/* 首屏：三十圈年轮，用 WebGL2 画成粒子。每一圈是一届奥运，每一点是一个代表团，金色 = 这一届带走了奖牌。

   一整段镜头，由滚动位置 p（0→1）驱动：
     入场    粒子从圆心「爆开」，由内圈到外圈依次落位，一道扫光从金点上掠过；
     悬停    年轮微微倾斜，随鼠标视差；鼠标落在哪一圈，就聚焦哪一届；
     0.05–0.45 年轮向纵深拉伸成隧道，圈半径改为按参赛代表团数变宽（越新的一届越宽），倾斜回正；
     0.10–0.76 镜头从 1896 穿向 2024，每穿过一圈，那一圈的金点迸亮，年份像里程表一样滚动；
     0.76–0.88 停在 2024 那一圈前面，整圈亮在眼前；
     0.84–0.99 这一圈向外爆散、淡出，把夜色交给下一屏。
   所有位置都在顶点着色器里算（CPU 只写十几个 uniform），帧率无关；帧耗时持续偏高时自动降分辨率。 */

const TAU=Math.PI*2
const D0=3.2          // 平面状态下相机到年轮平面的距离（世界单位，外圈半径 = 1）
const ZSTEP=0.62      // 隧道里相邻两届的间距
const TILT0=0.92      // 桌面端起始俯仰（弧度）
const TILT_N=0.72     // 窄屏
const R_INNER=0.36    // 内圈半径占外圈的比例
const SEG=200         // 每圈细线的分段数
const NDUST=2400      // 背景尘的粒子数
const STRIDE=5        // 每个顶点 5 个 float：圈号、角度、径向抖动、种类、种子
const MAXN=32         // 着色器里 uniform 数组的上限（届数不能超过）
const STOP=4.0        // 隧道终点：镜头停在最后一圈前面的距离

/* ── 着色器 ───────────────────────────────────────────────────────────── */
const VS=`#version 300 es
precision highp float;
in float a_ring;in float a_theta;in float a_jit;in float a_kind;in float a_seed;
uniform vec2 u_res;uniform vec2 u_center;
uniform float u_dpr,u_time,u_intro,u_ext,u_tilt,u_yaw,u_camZ,u_focal,u_N,u_r0,u_dr,u_zstep;
uniform float u_focus,u_focusAmt,u_beam,u_fade,u_burst,u_still,u_dustA,u_dustZ0,u_dustZ1,u_fog,u_gold,u_light;
uniform float u_rad[${MAXN}];
uniform vec3 u_cGrey,u_cGold,u_cLine,u_cDust;
out vec4 v_col;out float v_kind;out float v_core;
float hash(float n){return fract(sin(n*127.1+311.7)*43758.5453);}
vec3 hash3(float n){return vec3(hash(n),hash(n+17.13),hash(n+41.7));}
float expo(float t){return t>=1.?1.:1.-pow(2.,-10.*t);}
mat3 rotX(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}
mat3 rotY(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}
void main(){
  float kind=a_kind;v_kind=kind;v_core=1.;
  vec3 world,col;float alpha=1.,coreR=.008,mult=1.,bright=1.,ax=1.;
  float idx=clamp(a_ring,0.,u_N-1.);
  float ex=smoothstep(0.,1.,u_ext);
  float focusG=exp(-pow(idx-u_focus,2.)*.55);
  if(kind>1.5&&kind<2.5){
    vec3 h=hash3(a_seed*977.+5.);
    world=vec3((h.x-.5)*9.+sin(u_time*.05+h.y*6.)*.3,(h.y-.5)*6.+cos(u_time*.06+h.x*6.)*.3,mix(u_dustZ0,u_dustZ1,h.z));
    col=u_cDust;coreR=(.0026+.0036*hash(a_seed*13.+2.))*(.7+1.9*ex)*(u_light>.5?.5:1.);mult=1.;v_core=.2;
    alpha=u_dustA*(.45+.55*sin(u_time*.6+h.z*40.))*(.7+.6*ex);
  }else{
    float rP=u_r0+idx*u_dr;
    float rF=u_rad[int(idx)];
    float r=mix(rP,rF,ex);
    float z=-u_zstep*idx*ex;
    float dir=mod(idx,2.)<.5?-1.:1.;
    float spd=(.03+.07*(1.-idx/max(1.,u_N-1.)))*(1.-.8*ex)*dir*(1.-u_still);
    float ang=a_theta+u_time*spd;
    float rad=r;
    if(kind<1.5)rad+=a_jit*u_dr*.35;
    rad*=1.+u_burst*2.4;
    float tIn=clamp(u_intro*2.1-idx*.032-a_seed*.2,0.,1.);
    float e=expo(tIn);
    ang+=(1.-e)*2.6*dir;
    vec3 ringPos=vec3(cos(ang)*rad,sin(ang)*rad,z);
    vec3 spawn=(hash3(a_seed*313.+idx*7.)-.5)*vec3(.5,.5,.9);
    world=mix(spawn,ringPos,e);
    alpha=smoothstep(0.,.22,tIn);
    if(kind>2.5){col=u_cLine;alpha*=.15*(1.-.35*ex)*(.55+.45*focusG*u_focusAmt);}
    else if(kind>.5){col=u_cGold;coreR=.0055+.0022*a_seed;mult=3.4;v_core=1./3.4;}
    else{col=u_cGrey;coreR=.0042+.0016*a_seed;mult=1.25;v_core=.8;}
  }
  mat3 R=rotX(-u_tilt)*rotY(u_yaw);
  vec3 p=R*world;
  float w=u_camZ-p.z;
  if(w<.06){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;v_col=vec4(0.);return;}
  float sc=u_focal/w;
  vec2 s=u_center+vec2(p.x,-p.y)*sc;
  gl_Position=vec4(s.x/u_res.x*2.-1.,1.-s.y/u_res.y*2.,0.,1.);
  float fog=exp(-max(w-3.,0.)*u_fog);
  float nearF=smoothstep(.06,.55,w);
  if(kind<2.5){
    float f=mix(1.,.55+.7*focusG,u_focusAmt);
    if(u_light>.5)ax*=clamp(f,0.,1.);else bright*=f;
    coreR*=(1.+.4*focusG*u_focusAmt)*(1.+1.25*ex);
    float prox=exp(-pow(w/.5,2.))*ex;
    coreR*=1.+1.6*prox+.5*u_burst;
    if(u_light<.5)bright*=1.+.9*prox;
    if(kind>.5){
      float sa=atan(s.y-u_center.y,s.x-u_center.x);
      float beam=pow(.5+.5*cos(sa-u_beam),14.);
      float tw=.82+.18*sin(u_time*(1.1+a_seed*2.4)+a_seed*40.);
      if(u_light>.5){coreR*=1.+.55*beam*(1.-.6*ex);ax*=.88+.12*tw;}   // 纸色：亮度翻不上去，扫光改成「点胀大一圈」
      else{bright*=(1.+.9*beam*(1.-.6*ex))*u_gold;bright*=tw;}
    }
  }
  gl_PointSize=clamp(2.*coreR*mult*sc*u_dpr,1.,300.);
  v_col=u_light>.5?vec4(col,alpha*ax*fog*nearF*u_fade):vec4(col*bright,alpha*fog*nearF*u_fade);
}`

const FS=`#version 300 es
precision mediump float;
uniform highp float u_light;uniform vec3 u_cInk;   // u_light 在顶点与片元两个阶段都用到，精度必须一致（顶点着色器是 highp）
in vec4 v_col;in float v_kind;in float v_core;
out vec4 o;
void main(){
  if(v_kind>2.5){o=vec4(v_col.rgb*v_col.a,v_col.a);return;}
  vec2 q=gl_PointCoord*2.-1.;float d=length(q);
  if(d>1.)discard;
  if(v_kind>.5&&v_kind<1.5){
    if(u_light>.5){
      // 纸色：金点是一枚实心的琥珀圆，深金描边收住轮廓，外面一圈暖黄的晕（像水彩晕开），全部用正常的预乘 alpha 混合
      float core=smoothstep(v_core,v_core*.62,d);
      float rim=smoothstep(v_core*.5,v_core*.9,d)*(1.-smoothstep(v_core*.9,v_core*1.12,d));
      float halo=exp(-d*d*5.5)*.22;
      vec3 cc=mix(v_col.rgb,u_cInk,rim*.5);
      vec3 hc=mix(vec3(1.,.82,.36),v_col.rgb,.35);
      float a=max(core,halo)*v_col.a;
      o=vec4(mix(hc,cc,core)*a,a);
    }else{
      float core=smoothstep(v_core,v_core*.6,d);
      float glow=exp(-d*d*6.)*.26;
      vec3 c=(v_col.rgb*(core+glow)+vec3(1.,.95,.8)*core*.18)*v_col.a;
      o=vec4(c,clamp(max(c.r,max(c.g,c.b)),0.,1.));
    }
  }else if(v_kind>1.5){
    if(u_light>.5){float a=exp(-d*d*4.5)*v_col.a;o=vec4(v_col.rgb*a,a);}
    else{
      vec3 c=v_col.rgb*exp(-d*d*4.5)*v_col.a;
      o=vec4(c,clamp(max(c.r,max(c.g,c.b)),0.,1.));
    }
  }else{
    float a=smoothstep(1.,.78,d)*v_col.a;
    o=vec4(v_col.rgb*a,a);
  }
}`

/* ── 3×3 矩阵（列主序，与着色器里的 mat3 一致），只用于鼠标拾取 ───────────────────── */
type M3=number[]
const rotX=(a:number):M3=>{const c=Math.cos(a),s=Math.sin(a);return [1,0,0,0,c,s,0,-s,c]}
const rotY=(a:number):M3=>{const c=Math.cos(a),s=Math.sin(a);return [c,0,-s,0,1,0,s,0,c]}
const mul=(a:M3,b:M3):M3=>{const o=new Array(9).fill(0);for(let j=0;j<3;j++)for(let i=0;i<3;i++)for(let k=0;k<3;k++)o[j*3+i]+=a[k*3+i]*b[j*3+k];return o}
const apply=(m:M3,v:number[]):number[]=>[m[0]*v[0]+m[3]*v[1]+m[6]*v[2],m[1]*v[0]+m[4]*v[1]+m[7]*v[2],m[2]*v[0]+m[5]*v[1]+m[8]*v[2]]
const transpose=(m:M3):M3=>[m[0],m[3],m[6],m[1],m[4],m[7],m[2],m[5],m[8]]
const norm=(c:RGB|undefined,fb:RGB)=>(c||fb).map(v=>v/255) as RGB

const UNIFORMS=['u_res','u_center','u_dpr','u_time','u_intro','u_ext','u_tilt','u_yaw','u_camZ','u_focal','u_N','u_r0','u_dr','u_zstep',
  'u_focus','u_focusAmt','u_beam','u_fade','u_burst','u_still','u_dustA','u_dustZ0','u_dustZ1','u_fog','u_gold','u_light','u_rad','u_cGrey','u_cGold','u_cLine','u_cDust','u_cInk']

export class HeroGL implements HeroLike{
  readonly kind='gl' as const
  introProgress=0
  private gl:WebGL2RenderingContext
  private prog!:WebGLProgram;private vao!:WebGLVertexArrayObject;private buf!:WebGLBuffer
  private U:Record<string,WebGLUniformLocation|null>={}
  private range4={dust:[0,0],line:[0,0],grey:[0,0],gold:[0,0]}
  private N:number;private years:number[];private dr:number
  private rad=new Float32Array(MAXN)
  private W=0;private H=0;private dpr=1;private dprScale=1
  private cx=0;private cy=0;private outer=300;private focal=900
  private top=0;private trackRange=1
  private t=0;private pp=0;private ext=0;private camZ=D0;private tilt=TILT0;private yaw=0
  private px=0;private py=0;private tx=0;private ty=0
  private pointerX=0;private pointerY=0;private lastPointer=-1e9;private pointerIn=false
  private focusF=0;private focusAmt=0;private hoverIdx=-1;private voyIdx=-1;private fade=1;private burst=0
  private emaDt=0.016;private slow=0;private dustZ0=-20;private dustZ1=2.5
  private lost=false;private still=false;private dirty=true
  private roll?:YearRoll
  private off:(()=>void)[]=[]
  private last={copy:'',ro:-1,voy:-1,bloom:-1}
  private colTone=-9;private light=false;private cols:{grey:RGB;gold:RGB;line:RGB;dust:RGB;ink:RGB}={grey:[0,0,0],gold:[0,0,0],line:[0,0,0],dust:[0,0,0],ink:[0,0,0]}

  constructor(private el:HeroEls,private eds:Edition[],private theme:Theme){
    const gl=createGL(el.cv)
    if(!gl)throw new Error('当前环境没有 WebGL2')
    if(eds.length>MAXN)throw new Error('届数超过了着色器的上限')
    this.gl=gl
    this.N=eds.length;this.years=eds.map(e=>e.year);this.dr=(1-R_INNER)/(this.N-1)
    // 隧道里圈的半径：按到场代表团数变宽，越新的一届越宽
    const maxN=Math.max(...eds.map(e=>e.nocs))
    eds.forEach((e,i)=>{this.rad[i]=0.46+0.86*Math.sqrt(e.nocs/maxN)})
    this.setup()
    const cv=el.cv
    const lost=(e:Event)=>{e.preventDefault();this.lost=true}
    const restored=()=>{try{this.setup();this.lost=false;this.dirty=true}catch{this.lost=true}}
    cv.addEventListener('webglcontextlost',lost);cv.addEventListener('webglcontextrestored',restored)
    this.off.push(()=>{cv.removeEventListener('webglcontextlost',lost);cv.removeEventListener('webglcontextrestored',restored)})
  }

  /** 编译着色器、把每个粒子的静态属性一次写进显存。上下文丢失后恢复时也走这里。 */
  private setup(){
    const gl=this.gl
    this.prog=makeProgram(gl,VS,FS)
    this.U=locate(gl,this.prog,UNIFORMS)
    const rings=buildRingDots(this.eds),N=this.N,rnd=rng(20241123)
    let nGrey=0,nGold=0
    for(const r of rings){nGrey+=r.grey.length;nGold+=r.gold.length}
    const nLine=N*SEG*2,total=NDUST+nLine+nGrey+nGold
    const data=new Float32Array(total*STRIDE)
    let o=0
    const put=(ring:number,theta:number,jit:number,kind:number,seed:number)=>{data[o++]=ring;data[o++]=theta;data[o++]=jit;data[o++]=kind;data[o++]=seed}
    // 绘制顺序：尘（加色）→ 细线 → 灰点 → 金点（加色）
    let at=0
    for(let k=0;k<NDUST;k++)put(0,0,0,2,rnd())
    this.range4.dust=[at,NDUST];at+=NDUST
    for(let i=0;i<N;i++)for(let s=0;s<SEG;s++){put(i,s/SEG*TAU,0,3,0);put(i,(s+1)/SEG*TAU,0,3,0)}
    this.range4.line=[at,nLine];at+=nLine
    rings.forEach((r,i)=>{for(const d of r.grey)put(i,d.a,d.j,0,rnd())})
    this.range4.grey=[at,nGrey];at+=nGrey
    rings.forEach((r,i)=>{for(const d of r.gold)put(i,d.a,d.j,1,rnd())})
    this.range4.gold=[at,nGold]
    this.vao=gl.createVertexArray()!;gl.bindVertexArray(this.vao)
    this.buf=gl.createBuffer()!;gl.bindBuffer(gl.ARRAY_BUFFER,this.buf);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW)
    ;['a_ring','a_theta','a_jit','a_kind','a_seed'].forEach((n,i)=>{
      const loc=gl.getAttribLocation(this.prog,n)
      if(loc<0)return
      gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,1,gl.FLOAT,false,STRIDE*4,i*4)
    })
    gl.bindVertexArray(null)
  }

  init(){
    const {stage}=this.el
    this.still=motion.still
    this.roll=this.el.vy?new YearRoll(this.el.vy):undefined
    this.el.n.textContent='0';this.el.w.textContent='0'
    this.showEdition(this.N-1,true)
    if(!this.still){
      const move=(e:PointerEvent)=>this.pointer(e)
      const leave=()=>{this.tx=0;this.ty=0;this.pointerIn=false}
      stage.addEventListener('pointermove',move);stage.addEventListener('pointerdown',move);stage.addEventListener('pointerleave',leave)
      this.off.push(()=>{stage.removeEventListener('pointermove',move);stage.removeEventListener('pointerdown',move);stage.removeEventListener('pointerleave',leave)})
    }else{this.introProgress=1}
    this.dirty=true
  }

  reset(){
    const {copy,ro,voyage,bloom,cue}=this.el
    for(const e of [copy,ro,voyage,bloom,cue])if(e){e.style.opacity='';e.style.transform=''}
    this.last={copy:'',ro:-1,voy:-1,bloom:-1}
  }

  destroy(){
    this.off.forEach(f=>f());this.off=[]
    const gl=this.gl
    try{
      gl.deleteBuffer(this.buf);gl.deleteVertexArray(this.vao);gl.deleteProgram(this.prog)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }catch{/* 上下文已经没了 */}
  }

  /** 量出画布、年轮中心与大小、滚动轨道；尺寸、字体或布局变化后调用。 */
  resize(){
    const {stage,cv,ro,copy}=this.el,r=stage.getBoundingClientRect()
    this.W=r.width;this.H=r.height
    this.dpr=Math.min(2,window.devicePixelRatio||1)*this.dprScale
    cv.width=Math.max(1,Math.round(this.W*this.dpr));cv.height=Math.max(1,Math.round(this.H*this.dpr))
    const hdr=headerHeight(stage),gut=Math.min(104,Math.max(20,S.vw*0.054))
    if(S.narrow){
      const bottom=copy.offsetTop+copy.offsetHeight+8,avail=Math.max(120,this.H-bottom-14)
      this.outer=Math.max(70,Math.min(this.W*0.44,avail/1.28))
      this.cx=this.W/2;this.cy=bottom+avail/2
    }else{
      this.outer=Math.max(150,Math.min(this.W*0.28,(this.H-hdr)*0.44))
      this.cx=this.W-gut-this.outer*1.04;this.cy=hdr+(this.H-hdr)*0.5
    }
    this.focal=this.outer*D0
    const hole=R_INNER*this.outer,st=ro.style
    st.setProperty('--rx',this.cx+'px');st.setProperty('--ry',this.cy+'px')
    st.setProperty('--rw',Math.max(110,hole*1.7)+'px');st.setProperty('--ryr',Math.min(78,hole*0.62)+'px')
    ro.classList.toggle('is-tight',hole<(S.narrow?92:46))
    this.el.stage.style.setProperty('--hx',this.cx+'px');this.el.stage.style.setProperty('--hy',this.cy+'px')
    this.el.stage.style.setProperty('--ho',this.outer+'px')
    const sec=stage.parentElement!
    this.top=sec.getBoundingClientRect().top+scrollY;this.trackRange=Math.max(1,sec.offsetHeight-S.vh)
    this.dirty=true
  }

  private pointer(e:PointerEvent){
    const r=this.el.stage.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top
    this.tx=(x/Math.max(1,this.W)-0.5)*2;this.ty=(y/Math.max(1,this.H)-0.5)*2
    this.pointerX=x;this.pointerY=y;this.lastPointer=performance.now();this.pointerIn=true
  }

  /** 把屏幕上的一点射到年轮平面上，返回落在第几圈（不在年轮上返回 -1）。 */
  private pick(px:number,py:number):number{
    const R=mul(rotX(-this.tilt),rotY(this.yaw)),n=apply(R,[0,0,1])
    const sx=px-this.cx,sy=py-this.cy,f=this.focal
    const den=n[2]-n[0]*sx/f+n[1]*sy/f
    if(Math.abs(den)<1e-4)return -1
    const t=n[2]*this.camZ/den
    if(t<=0)return -1
    const m=apply(transpose(R),[sx*t/f,-sy*t/f,this.camZ-t])
    const idx=(Math.hypot(m[0],m[1])-R_INNER)/this.dr
    return idx<-0.8||idx>this.N-1+0.8?-1:clamp(Math.round(idx),0,this.N-1)
  }

  /** 年轮中心的读数：当前聚焦的是哪一届。 */
  private showEdition(i:number,silent=false){
    if(i===this.hoverIdx)return
    this.hoverIdx=i
    const e=this.eds[i]
    this.el.yr.textContent=String(e.year);this.el.ct.textContent=e.city
    if(silent){tween(this.el.n,e.nocs,1100);tween(this.el.w,e.winners,1300)}
    else{tween(this.el.n,e.nocs,500);tween(this.el.w,e.winners,500)}
  }

  frame(now:number,dt:number){
    if(S.compact||this.lost)return
    if(this.still){
      if(!this.dirty)return
      this.dirty=false;this.step(0,now);this.draw();return
    }
    // 离开首屏轨道很远时不画，省下 GPU
    if(S.y>this.top+this.trackRange+S.vh*0.3||S.y<this.top-S.vh*1.5)return
    this.step(dt,now);this.draw()
    // 帧耗时持续偏高：降一档分辨率
    this.emaDt=lerp(this.emaDt,dt,0.05)
    this.slow=this.emaDt>0.026?this.slow+1:Math.max(0,this.slow-1)
    if(this.slow>90&&this.dprScale>0.56){this.dprScale*=0.82;this.slow=0;this.resize()}
  }

  /** 时间线：由滚动位置 p 得到这一帧的相机、拉伸、聚焦与各层透明度。 */
  private step(dt:number,now:number){
    const still=this.still
    this.t+=dt
    this.introProgress=still?1:clamp(this.introProgress+dt/3.8)
    const target=still?0:clamp((S.y-this.top)/this.trackRange)
    const pp=this.pp=still?0:damp(this.pp,target,0.1,dt)
    this.px=damp(this.px,this.tx,0.22,dt);this.py=damp(this.py,this.ty,0.22,dt)
    const exT=clamp((pp-0.05)/0.4),flyT=clamp((pp-0.1)/0.66),flyE=easeInOut(flyT)
    this.ext=easeInOut(exT)
    const tilt0=S.narrow?TILT_N:TILT0
    this.tilt=lerp(tilt0,0,smooth(0.04,0.46,pp))+(still?0:Math.sin(this.t*0.17)*0.022+this.py*0.07)*(1-exT)
    this.yaw=(still?0:this.px*0.16+Math.sin(this.t*0.12)*0.05)*(1-exT)
    // 镜头停在最后一圈（2024）前 STOP 个单位：整圈亮在眼前，停一停，再向外爆散
    const zEnd=-(this.N-1)*ZSTEP+STOP
    this.camZ=lerp(D0*(1+0.42*(1-easeOut(this.introProgress))),zEnd,flyE)
    const iPass=clamp(-this.camZ/(ZSTEP*Math.max(this.ext,0.001)),0,this.N-1)
    // 读数报的是「眼前那一圈」：越到后面越往前看，终点正好是 2024
    const iF=clamp(iPass+(STOP/ZSTEP)*smooth(0.35,0.9,flyE),0,this.N-1)
    // 聚焦：年轮阶段跟着鼠标，隧道阶段跟着镜头
    let ft=this.N-1,fa=0
    if(pp<0.12){
      const live=this.pointerIn&&now-this.lastPointer<4000
      const picked=live?this.pick(this.pointerX,this.pointerY):-1
      if(picked>=0){ft=picked;fa=1}
      this.showEdition(picked>=0?picked:this.N-1)
    }else{ft=iF;fa=smooth(0.1,0.3,pp)}
    this.focusF=damp(this.focusF,ft,0.12,dt);this.focusAmt=damp(this.focusAmt,fa,0.2,dt)
    this.fade=1-smooth(0.9,0.99,pp);this.burst=smooth(0.84,0.99,pp)
    this.layers(pp,iF,dt)
  }

  /** 文案、中心读数、隧道读数与泛光层：只改 opacity / transform。 */
  private layers(pp:number,iF:number,dt:number){
    const {copy,ro,voyage,bloom,cue}=this.el
    const gate=smooth(0.32,0.7,this.introProgress)          // 年轮展开到三成多，文案才进场（由 scene 触发 .in）
    const co=1-smooth(0.03,0.2,pp)
    const cs=`translate3d(0,${(-smooth(0,0.22,pp)*90).toFixed(1)}px,0)`
    if(this.last.copy!==cs+co.toFixed(3)){this.last.copy=cs+co.toFixed(3);copy.style.opacity=co.toFixed(3);copy.style.transform=cs;copy.style.pointerEvents=co<0.1?'none':''}
    const roO=gate*(1-smooth(0.02,0.12,pp))
    if(cue)cue.style.opacity=(gate*(1-smooth(0.01,0.07,pp))).toFixed(3)
    if(Math.abs(roO-this.last.ro)>0.004){this.last.ro=roO;ro.style.opacity=roO.toFixed(3)}
    const voy=smooth(0.16,0.27,pp)*(1-smooth(0.88,0.95,pp))
    if(voyage&&Math.abs(voy-this.last.voy)>0.004){this.last.voy=voy;voyage.style.opacity=voy.toFixed(3);voyage.style.transform=`translate3d(0,${((1-voy)*26).toFixed(1)}px,0)`}
    if(voy>0.01&&this.roll){
      const i0=Math.floor(iF),i1=Math.min(this.N-1,i0+1),fr=iF-i0
      this.roll.set(Math.round(lerp(this.years[i0],this.years[i1],easeInOut(fr))),dt)
      const ni=Math.round(iF)
      if(ni!==this.voyIdx&&this.el.vc&&this.el.vn&&this.el.vw){
        this.voyIdx=ni;const e=this.eds[ni]
        this.el.vc.textContent=e.city;tween(this.el.vn,e.nocs,600);tween(this.el.vw,e.winners,600)
      }
    }
    const bl=(0.3+0.7*easeOut(this.introProgress))*(1-smooth(0.82,0.97,pp))
    if(bloom&&Math.abs(bl-this.last.bloom)>0.004){this.last.bloom=bl;bloom.style.opacity=bl.toFixed(3)}
  }

  private draw(){
    const {gl,U}=this
    gl.viewport(0,0,this.el.cv.width,this.el.cv.height)
    gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)
    if(this.fade<0.004||this.introProgress<=0)return
    if(this.colTone!==this.theme.tone){   // 颜色只在色调变了才重算：首页的色调恒定（默认纸色，备用的夜色主题另算），几乎不会变
      const L=this.theme.live,P=this.theme.tone<0.5?this.theme.p0:this.theme.p1
      this.colTone=this.theme.tone;this.light=this.theme.tone<0.5
      const mix=(a:RGB|undefined,b:RGB|undefined,k:number,fb:RGB)=>{const x=a||fb,y=b||fb;return [0,1,2].map(i=>x[i]+(y[i]-x[i])*k) as RGB}
      // 纸色：点要比文字令牌更「实」——灰点向墨色靠一点，金点向亮琥珀靠一点，再用深金描边收住轮廓
      this.cols=this.light
        ?{grey:norm(mix(L.rec,L.fg,0.38,P.rec),P.rec),gold:norm(mix(L.gold,[240,186,48],0.38,P.gold),P.gold),line:norm(L.fg,P.fg),dust:norm(mix(L.gold,L.fg,0.2,P.gold),P.gold),ink:norm(L.goldink,P.goldink)}
        :{grey:norm(L.rec,P.rec),gold:norm(L.gold,P.gold),line:norm(L.fg,P.fg),dust:norm(L.mute,P.mute),ink:norm(L.goldink,P.goldink)}
    }
    const {grey,gold,line,dust,ink}=this.cols
    gl.useProgram(this.prog);gl.bindVertexArray(this.vao)
    gl.uniform2f(U.u_res,this.W,this.H);gl.uniform2f(U.u_center,this.cx,this.cy)
    gl.uniform1f(U.u_dpr,this.dpr);gl.uniform1f(U.u_time,this.t)
    gl.uniform1f(U.u_intro,this.introProgress);gl.uniform1f(U.u_ext,this.ext)
    gl.uniform1f(U.u_tilt,this.tilt);gl.uniform1f(U.u_yaw,this.yaw);gl.uniform1f(U.u_camZ,this.camZ)
    gl.uniform1f(U.u_focal,this.focal);gl.uniform1f(U.u_N,this.N);gl.uniform1f(U.u_r0,R_INNER);gl.uniform1f(U.u_dr,this.dr);gl.uniform1f(U.u_zstep,ZSTEP)
    gl.uniform1f(U.u_focus,this.focusF);gl.uniform1f(U.u_focusAmt,this.focusAmt)
    gl.uniform1f(U.u_beam,this.t*0.55);gl.uniform1f(U.u_fade,this.fade);gl.uniform1f(U.u_burst,this.burst);gl.uniform1f(U.u_still,this.still?1:0)
    gl.uniform1f(U.u_dustA,this.light?0.15:0.34);gl.uniform1f(U.u_dustZ0,-(this.N-1)*ZSTEP-3.5);gl.uniform1f(U.u_dustZ1,this.dustZ1)
    gl.uniform1f(U.u_fog,0.055);gl.uniform1f(U.u_gold,1);gl.uniform1f(U.u_light,this.light?1:0)
    gl.uniform1fv(U.u_rad,this.rad)
    gl.uniform3fv(U.u_cGrey,grey);gl.uniform3fv(U.u_cGold,gold);gl.uniform3fv(U.u_cLine,line);gl.uniform3fv(U.u_cDust,dust);gl.uniform3fv(U.u_cInk,ink)
    gl.enable(gl.BLEND)
    const {dust:d,line:l,grey:g,gold:o}=this.range4
    // 夜色里尘与金点用加色混合叠出发光；纸色里「发光」会被浅底洗掉，改用正常的预乘 alpha 混合
    const stack=this.light?gl.ONE_MINUS_SRC_ALPHA:gl.ONE
    gl.blendFunc(gl.ONE,stack);gl.drawArrays(gl.POINTS,d[0],d[1])
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.drawArrays(gl.LINES,l[0],l[1]);gl.drawArrays(gl.POINTS,g[0],g[1])
    gl.blendFunc(gl.ONE,stack);gl.drawArrays(gl.POINTS,o[0],o[1])
    gl.bindVertexArray(null)
  }
}
