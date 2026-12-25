import * as T from 'three'
export class Finish {
  private scene=new T.Scene()
  private camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
  private target=new T.WebGLRenderTarget(1,1,{samples:2,depthBuffer:true})
  private uniforms={frame:{value:this.target.texture},pixel:{value:new T.Vector2()}}
  constructor(){
    const material=new T.ShaderMaterial({
      uniforms:this.uniforms,
      vertexShader:`varying vec2 v;
        void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader:`
      uniform sampler2D frame;
      uniform vec2 pixel;
      varying vec2 v;
      vec3 bright(vec2 o){return max(texture2D(frame,v+pixel*o).rgb-.74,vec3(0.));}
      void main(){
        vec3 scene=texture2D(frame,v).rgb;
        vec3 glow=bright(vec2(3.,-2.))+bright(vec2(-3.,2.))+bright(vec2(1.,4.))+bright(vec2(-1.,-4.));
        scene+=glow*vec3(.094,.081,.065);
        scene=mix(vec3(dot(scene,vec3(.23,.66,.11))),scene,1.08);
        scene=scene*vec3(1.008,1.018,1.04)+vec3(.001,.003,.008);
        vec2 p=v-.5;
        scene*=1.04-.35*dot(p,p);
        gl_FragColor=vec4(scene,1.);
        #include <colorspace_fragment>
      }`,
      depthTest:false,depthWrite:false
    })
    this.scene.add(new T.Mesh(new T.PlaneGeometry(2,2),material))
  }
  render(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.Camera){
    const {width,height}=renderer.domElement
    this.target.setSize(width,height)
    this.uniforms.pixel.value.set(1/width,1/height)
    renderer.setRenderTarget(this.target)
    renderer.render(scene,camera)
    renderer.setRenderTarget(null)
    renderer.render(this.scene,this.camera)
  }
}
