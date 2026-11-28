/** WebGL2 的几个小工具：拿上下文、编译链接着色器。首屏的粒子年轮（heroGL.ts）用。 */

export function createGL(canvas:HTMLCanvasElement):WebGL2RenderingContext|null{
  try{
    return canvas.getContext('webgl2',{
      alpha:true,premultipliedAlpha:true,antialias:true,depth:false,stencil:false,
      powerPreference:'high-performance',preserveDrawingBuffer:false,
    }) as WebGL2RenderingContext|null
  }catch{return null}
}

export function makeProgram(gl:WebGL2RenderingContext,vs:string,fs:string):WebGLProgram{
  const compile=(type:number,src:string)=>{
    const s=gl.createShader(type)!
    gl.shaderSource(s,src);gl.compileShader(s)
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const log=gl.getShaderInfoLog(s);gl.deleteShader(s);throw new Error('着色器编译失败：'+log)}
    return s
  }
  const v=compile(gl.VERTEX_SHADER,vs),f=compile(gl.FRAGMENT_SHADER,fs),p=gl.createProgram()!
  gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p)
  gl.deleteShader(v);gl.deleteShader(f)
  if(!gl.getProgramParameter(p,gl.LINK_STATUS)){const log=gl.getProgramInfoLog(p);gl.deleteProgram(p);throw new Error('着色器链接失败：'+log)}
  return p
}

export function locate(gl:WebGL2RenderingContext,p:WebGLProgram,names:string[]){
  const out:Record<string,WebGLUniformLocation|null>={}
  for(const n of names)out[n]=gl.getUniformLocation(p,n)
  return out
}
