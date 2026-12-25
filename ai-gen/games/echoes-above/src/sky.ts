import * as T from 'three'

export function random(seed:number){
  return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
}

// Each texel represents a column of water vapour. Build the large billows,
// their scalloped rims, and the smaller wisps once, in a tileable field.
function cloudMap(){
  const rand=random(5871)
  const size=512, mask=size-1
  const field=new Float32Array(size*size)
  const noise=new Float32Array(field.length)
  const index=(x:number,z:number)=>((z&mask)*size+(x&mask))
  const at=(x:number,z:number)=>field[index(x,z)]
  const puff=(x:number,z:number,r:number,h:number)=>{
    const rx=r*(1+rand()*.34), rz=r*(.74+rand()*.36)
    for(let j=Math.floor(z-rz);j<=z+rz;++j){
      const v=(j-z)/rz
      for(let i=Math.floor(x-rx);i<=x+rx;++i){
        const u=(i-x)/rx
        const q=1-u*u-v*v
        if(q<=0)continue
        const k=index(i,j)
        const newH=h*Math.sqrt(q)
        const d=Math.max(0,1-Math.abs(newH-field[k])/5)
        field[k]=Math.max(newH,field[k])+d*d*1.25
      }
    }
  }
  for(let i=0;i<560;++i)puff(rand()*size,rand()*size,10+rand()*23,4+rand()*14)
  for(let i=0;i<97;++i){
    const x=rand()*size, z=rand()*size, r=18+rand()*26, h=17+rand()*29
    puff(x,z,r,h)
    for(let j=0;j<10;++j){
      const angle=j*2.4, range=r*(.4+rand()*.8)
      puff(x+Math.sin(angle)*range,z+Math.cos(angle)*range,r*(.27+.49*rand()),h*(.45+rand()*.53))
    }
  }

  // Periodic value noise, also used for the upper layer of cirrus clouds.
  for(let stride=64;stride>=2;stride/=2){
    const n=size/stride
    const knots=Float32Array.from({length:n*n},()=>rand()-.5)
    const blend=(t:number)=>t*t*(3-2*t)
    const weight=.72*Math.pow(stride/64,.48)
    for(let z=0;z<size;++z){
      const y0=Math.floor(z/stride),y1=(y0+1)%n, f=blend(z/stride-y0)
      for(let x=0;x<size;++x){
        const x0=Math.floor(x/stride),x1=(x0+1)%n, g=blend(x/stride-x0)
        const a=knots[y0*n+x0]*(1-g)+knots[y0*n+x1]*g
        const b=knots[y1*n+x0]*(1-g)+knots[y1*n+x1]*g
        noise[z*size+x]+=(a*(1-f)+b*f)*weight
      }
    }
  }

  const rgba=new Uint8ClampedArray(size*size*4)
  for(let z=0;z<size;++z)for(let x=0;x<size;++x){
    const i=index(x,z), h=field[i]
    const dx=(at(x+2,z)-at(x-2,z))*.19, dz=(at(x,z+2)-at(x,z-2))*.19
    const light=(.68+.57*dx+.46*dz)/Math.sqrt(1+dx*dx+dz*dz)
    const shade=Math.max(0,at(x-8,z-6)-h-4,at(x-19,z-14)-h-11)
    rgba[4*i]=h*5.3
    rgba[4*i+1]=255*(.12+.44*light+h*.012-shade*.011)
    rgba[4*i+2]=127+noise[i]*255
    rgba[4*i+3]=255
  }
  const texture=new T.DataTexture(new Uint8Array(rgba.buffer),size,size)
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.generateMipmaps=true
  texture.magFilter=T.LinearFilter
  texture.minFilter=T.LinearMipmapLinearFilter
  texture.needsUpdate=true
  return texture
}

export function sky(scene:T.Scene){
  const uniforms={ vapor:{value:cloudMap()}, clockTime:{value:0} }
  const common=`
    uniform sampler2D vapor;
    uniform float clockTime;
    const vec3 horizon = vec3(.94,.856,.698);
    const vec3 sun = vec3(-.525,.277,-.805);
  `
  const dome=new T.Mesh(new T.SphereGeometry(650,32,16),new T.ShaderMaterial({
    uniforms,side:T.BackSide,depthWrite:false,
    vertexShader:`
    varying vec3 ray;
    void main(){
      ray=position;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`
    varying vec3 ray;
    `+common+`
    void main(){
      vec3 d=normalize(ray);
      float h=max(0.,d.y);
      vec3 sky=mix(horizon,vec3(.148,.571,.89),smoothstep(-.032,.218,h));
      sky=mix(sky,vec3(.012,.148,.42),smoothstep(.125,.81,h));

      // Project long wisps onto a high, thin sheet above the viewer.
      vec2 u=d.xz/(h+.055)*vec2(.042,.129);
      u.x-=clockTime*.00088;
      float coarse=texture2D(vapor,u).b;
      float detail=texture2D(vapor,u*2.66+vec2(0.,coarse*.14)).b;
      float silk=smoothstep(.52,.91,.66*coarse+.34*detail)*smoothstep(.042,.235,h);
      sky=mix(sky,vec3(1.,.972,.94),silk*.59);

      // A second, distant bank rises above the vanishing point of the sea.
      float angle=atan(d.z,d.x)*.31830989;
      vec2 uv=vec2(angle-clockTime*.00084,h*1.8+.23);
      vec3 bank=texture2D(vapor,uv).rgb;
      float density=bank.r-h*5.5+.09*(bank.b-.5);
      vec3 lit=mix(vec3(.71,.814,.91),vec3(1.05,.987,.884),
        smoothstep(.23,.94,bank.g+.27));
      lit=mix(horizon,lit,smoothstep(.0,.066,h));
      sky=mix(sky,lit,.94*smoothstep(-.11,.18,density));

      float r=length(d-sun);
      float glare=.66*exp(-r*7.)+1.2*exp(-r*22.);
      sky=mix(sky,vec3(1.,.785,.482),.34*exp(-r*r*5.5));
      sky+=vec3(1.,.755,.44)*glare;
      sky=mix(sky,vec3(1.,.996,.849),1.-smoothstep(.042,.044,r));
      sky=mix(horizon,sky,smoothstep(-.012,.024,d.y));
      gl_FragColor=vec4(sky,1.);
      #include <colorspace_fragment>
    }`
  }))
  // The near sea is a continuous surface. Its sample density falls with
  // distance, so even the far horizon is covered by a single modest mesh.
  const grid=new T.PlaneGeometry(144,144,144,144).rotateX(-Math.PI/2)
  const sea=new T.Mesh(grid,new T.ShaderMaterial({
    uniforms,
    vertexShader:common+`
    varying vec3 wp;
    varying vec2 uvSea;
    void main(){
      vec2 node=position.xz;
      vec2 outer=max(abs(node)-34.,vec2(0.));
      vec2 offset=node*.83+sign(node)*outer*outer*.205;
      vec2 pos=floor(cameraPosition.xz/.83)*.83+offset;
      uvSea=(pos-vec2(clockTime*.44,clockTime*.08))*.003125;
      float level=log2(1.+.55*max(outer.x,outer.y));
      float h=textureLod(vapor,uvSea,level).r;
      float y=mix(-37.+h*25.,-8.,smoothstep(132.,330.,length(offset)));
      wp=vec3(pos.x,y,pos.y);
      gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
    }`,
    fragmentShader:common+`
    varying vec3 wp;
    varying vec2 uvSea;
    void main(){
      vec3 ray=wp-cameraPosition;
      vec3 d=normalize(ray);
      vec3 mass=texture2D(vapor,uvSea).rgb;
      vec3 curl=texture2D(vapor,uvSea*3.42+vec2(clockTime*.00074,mass.b*.028)).rgb;
      float value=.84*mass.g+.16*curl.g+.085*(mass.b-.5);
      vec3 c=mix(vec3(.244,.502,.726),vec3(.655,.791,.907),smoothstep(.024,.56,value));
      c=mix(c,vec3(1.065,1.003,.9),smoothstep(.41,.91,value));
      c+=vec3(.157,.096,.037)*smoothstep(.47,1.,dot(sun,d));
      c=mix(c,horizon,smoothstep(76.,307.,length(ray)));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`
  }))
  sea.frustumCulled=false
  sea.renderOrder=20
  dome.renderOrder=21
  scene.add(dome,sea)
  return (camera:T.Camera,t:number)=>{
    dome.position.copy(camera.position)
    uniforms.clockTime.value=t
  }
}
