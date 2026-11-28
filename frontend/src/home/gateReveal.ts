import {clamp,damp} from './util'

/** 章节入口的悬停预览：光标停在哪一行，那一章的插画就跟着光标浮出来（带一点惯性，并随水平速度微微倾斜）。
 *  只在有鼠标的设备上启用；位置写进容器的 --gx / --gy / --gr，样式在 home.css 的 .hm-chapter-art。 */
export class GateReveal{
  private x=0;private y=0;private tx=0;private ty=0;private rot=0
  private on=false;private settled=true;private enabled:boolean

  constructor(private box:HTMLElement){
    this.enabled=matchMedia('(hover: hover) and (pointer: fine)').matches
    if(!this.enabled)return
    box.addEventListener('pointermove',this.move,{passive:true})
    box.addEventListener('pointerleave',this.leave)
  }

  destroy(){
    this.box.removeEventListener('pointermove',this.move)
    this.box.removeEventListener('pointerleave',this.leave)
  }

  private move=(e:PointerEvent)=>{
    this.tx=e.clientX;this.ty=e.clientY
    if(!this.on){this.on=true;this.x=this.tx;this.y=this.ty}
    this.settled=false
  }
  private leave=()=>{this.on=false}

  frame(dt:number){
    if(!this.enabled||this.settled)return
    const px=this.x
    this.x=damp(this.x,this.tx,0.085,dt);this.y=damp(this.y,this.ty,0.085,dt)
    const vx=(this.x-px)/Math.max(dt,0.001)
    this.rot=damp(this.rot,clamp(vx/90,-9,9),0.12,dt)
    const st=this.box.style
    st.setProperty('--gx',this.x.toFixed(1)+'px');st.setProperty('--gy',this.y.toFixed(1)+'px');st.setProperty('--gr',this.rot.toFixed(2)+'deg')
    if(!this.on&&Math.abs(this.x-this.tx)<0.5&&Math.abs(this.y-this.ty)<0.5&&Math.abs(this.rot)<0.05)this.settled=true
  }
}
