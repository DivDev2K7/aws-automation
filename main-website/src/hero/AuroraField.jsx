import React,{useEffect,useMemo,useRef} from 'react'
import {Canvas,useFrame,useThree} from '@react-three/fiber'
import {AdditiveBlending,BufferGeometry,Color,Float32BufferAttribute,MathUtils,Plane,Raycaster,ShaderMaterial,Vector2,Vector3} from 'three'
import vertexShader from './aurora.vert?raw'
import fragmentShader from './aurora.frag?raw'
import {breath} from './pulse'

// The hero's aurora: three grids of points, displaced on the GPU into flowing terrain (aurora.vert).
// Back to front: a dim violet mesh for depth, the violet wave that rises on the right, and the orange
// wave that rises on the left and runs brightest under the emblem. Nothing here is pre-rendered.
// liftL / liftR: how high the layer climbs at the left and right edge. flat: how much of the wave
// survives in the middle valley. density scales the point count of that layer.
const LAYERS=[
 {a:'#3a1c78',b:'#7c4fd6',density:.55,speed:.10,amp:.30,freq:.55,liftL:1.3,liftR:1.55,phase:4.1,offset:[0,-.28,-2.2],size:3.2,base:.42,centre:0,flat:.55},
 {a:'#A855F7',b:'#CBA6FF',density:1,speed:.22,amp:.38,freq:.72,liftL:.82,liftR:1.78,phase:1.3,offset:[0,0,-.6],size:4.3,base:.8,centre:.1,flat:.45},
 {a:'#FF6A00',b:'#FF9900',density:1,speed:.30,amp:.36,freq:.85,liftL:1.32,liftR:.52,phase:0,offset:[0,-.05,0],size:4.6,base:.9,centre:.95,flat:.6},
]
const CAMERA={position:[0,1.6,6],fov:30,near:.1,far:60},LOOK_AT=[0,.9,0],Z_FAR=-7,Z_NEAR=3.4
const ease=t=>t*t*(3-2*t)

function grid(cols,rows,half){
 const count=cols*rows,position=new Float32Array(count*3),seed=new Float32Array(count)
 let k=0,s=1234567
 const rand=()=>(s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296
 for(let r=0;r<rows;r++){
  const z=Z_FAR+(Z_NEAR-Z_FAR)*r/(rows-1)
  for(let c=0;c<cols;c++){position[k*3]=-half+2*half*c/(cols-1);position[k*3+2]=z;seed[k++]=rand()}
 }
 const geometry=new BufferGeometry()
 geometry.setAttribute('position',new Float32BufferAttribute(position,3))
 geometry.setAttribute('aSeed',new Float32BufferAttribute(seed,1))
 return geometry
}

function Waves({pointer,still,compact}){
 const {camera,gl,size}=useThree()
 // Far rows span more of the world than near ones, so the grid is wider than the near view. Rounded so a
 // window drag does not rebuild the grids on every pixel.
 const half=Math.round(MathUtils.clamp(size.width/Math.max(1,size.height)*3.7,4.2,11)*2)/2
 const layers=useMemo(()=>LAYERS.map(layer=>{
  const step=(compact?.115:.078)/Math.sqrt(layer.density),rows=Math.round((compact?52:78)*Math.sqrt(layer.density))
  const geometry=grid(Math.round(2*half/step),rows,half)
  const values={uTime:0,uSpeed:layer.speed,uAmp:layer.amp,uFreq:layer.freq,uLiftL:layer.liftL,uLiftR:layer.liftR,uPhase:layer.phase,uFlat:layer.flat,uBase:layer.base,uCentre:layer.centre,uSize:layer.size,uPx:1,uGlow:.5,uIntro:still?1:0,uMouseK:0,uEdge:half,uMouse:new Vector2(),uOffset:new Vector3(...layer.offset),uColorA:new Color(layer.a),uColorB:new Color(layer.b)}
  const material=new ShaderMaterial({uniforms:Object.fromEntries(Object.entries(values).map(([key,value])=>[key,{value}])),vertexShader,fragmentShader,transparent:true,depthWrite:false,depthTest:false,blending:AdditiveBlending})
  return {geometry,material}
 }),[half,compact,still])
 useEffect(()=>()=>layers.forEach(layer=>{layer.geometry.dispose();layer.material.dispose()}),[layers])
 const state=useRef({time:0,born:performance.now(),x:0,z:0,k:0}),bounds=useRef(null)
 const tools=useMemo(()=>({ray:new Raycaster(),ndc:new Vector2(),hit:new Vector3(),ground:new Plane(new Vector3(0,1,0),-.35)}),[])
 useEffect(()=>{camera.lookAt(...LOOK_AT);camera.updateProjectionMatrix();bounds.current=gl.domElement.getBoundingClientRect()},[camera,gl,size])
 useFrame((_,delta)=>{
  const s=state.current,dt=Math.min(delta,.05),p=pointer?.current,box=bounds.current
  if(!still)s.time+=dt
  // Where the cursor's ray meets the terrain; ripples spread from there.
  let over=0
  if(!still&&p?.active&&box){
   tools.ndc.set((p.clientX-box.left)/box.width*2-1,1-(p.clientY-box.top)/box.height*2)
   tools.ray.setFromCamera(tools.ndc,camera)
   if(tools.ray.ray.intersectPlane(tools.ground,tools.hit)&&tools.hit.z>Z_FAR-2){over=1;s.x=MathUtils.damp(s.x,tools.hit.x,7,dt);s.z=MathUtils.damp(s.z,tools.hit.z,7,dt)}
  }
  s.k=MathUtils.damp(s.k,over,3.5,dt)
  // The waves rise out of a flat field over the first couple of seconds.
  const glow=still?.5:breath(),px=gl.getPixelRatio()*size.height/460,intro=still?1:ease(Math.min(1,(performance.now()-s.born)/2600))
  for(const {material} of layers){
   const u=material.uniforms
   u.uTime.value=still?14:s.time;u.uIntro.value=intro;u.uGlow.value=glow;u.uPx.value=px;u.uMouseK.value=s.k;u.uMouse.value.set(s.x,s.z)
  }
 })
 return layers.map((layer,i)=><points key={i} geometry={layer.geometry} material={layer.material} frustumCulled={false}/>)
}

// `active` pauses rendering once the hero has scrolled away. Phones and low-core machines get fewer points.
export default function AuroraField({active=true,still=false,pointer}){
 const compact=useMemo(()=>matchMedia('(max-width: 700px)').matches||(navigator.hardwareConcurrency||8)<=4,[])
 return <Canvas flat dpr={compact?[1,1.25]:[1,1.5]} frameloop={still?'demand':active?'always':'never'} gl={{alpha:true,antialias:false,powerPreference:'high-performance'}} camera={CAMERA} resize={{scroll:false}}>
  <Waves pointer={pointer} still={still} compact={compact}/>
 </Canvas>
}
