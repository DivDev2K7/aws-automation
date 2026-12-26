import React,{useEffect,useMemo,useRef} from 'react'
import {Canvas,useFrame,useThree} from '@react-three/fiber'
import * as THREE from 'three'
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js'
import club from './vendor/club-mark.svg?url'
import {breath} from './hero/pulse'

// Every SWEEP_EVERY seconds a light crosses the emblem in SWEEP_TIME seconds; the first pass comes about a
// second after it appears.
const SWEEP_EVERY=8.5,SWEEP_TIME=1.5,SWEEP_LEAD=7.6

// `exit`: what the hero's scroll-away does to the emblem. 'fly' sends the four pieces to the screen edges;
// 'shrink' keeps it whole and scales it down.
function Emblem({still,motion,flyEnd=.6,exit='fly'}){
 const shrink=exit==='shrink'
 const group=useRef(),sweep=useRef(),pieces=useRef([]),pose=useRef(-.18),hover=useRef(0),journey=useRef(0),{gl,scene,camera,size}=useThree()

 const geometry=useMemo(()=>{
  const outline=[[-2.5,4.5],[-1.5,4.5],[-1.5,3.5],[-.5,3.5],[-.5,4.5],[.5,4.5],[.5,3.5],[1.5,3.5],[1.5,4.5],[2.5,4.5],[2.5,2.5],[-2.5,2.5]]
  const shape=new THREE.Shape();outline.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));shape.closePath()
  const g=new THREE.ExtrudeGeometry(shape,{depth:.66,bevelEnabled:true,bevelThickness:.065,bevelSize:.055,bevelSegments:4,steps:1,curveSegments:1})
  g.translate(0,0,-.33);g.computeVertexNormals();return g
 },[])

 const materials=useMemo(()=>[
   new THREE.MeshStandardMaterial({color:'#ff8208',emissive:'#ff4d00',emissiveIntensity:.06,metalness:.42,roughness:.26,envMapIntensity:.78}),
   new THREE.MeshStandardMaterial({color:'#963d05',metalness:.48,roughness:.32,envMapIntensity:.82})
 ],[])
 useEffect(()=>()=>{geometry.dispose();materials.forEach(m=>m.dispose())},[geometry,materials])
 useEffect(()=>{
   const pmrem=new THREE.PMREMGenerator(gl),room=new RoomEnvironment()
   const target=pmrem.fromScene(room,.04);scene.environment=target.texture
   return()=>{scene.environment=null;target.dispose();room.dispose();pmrem.dispose()}
 },[gl,scene])
 useEffect(()=>{camera.zoom=Math.min(size.width*.064,size.height*.052);camera.updateProjectionMatrix()},[camera,size])
 useFrame(({clock},dt)=>{
   if(!group.current)return
   const t=clock.elapsedTime
   const d=Math.min(dt,.05),j=journey.current=THREE.MathUtils.damp(journey.current,still?0:motion?.current?.scroll||0,5,d),h=hover.current=THREE.MathUtils.damp(hover.current,still?0:motion?.current?.hover||0,5,d)
   const align=Math.min(1,j*3.6),pointer=motion?.current,px=pointer?.x||0,py=pointer?.y||0
   const yaw=THREE.MathUtils.clamp(.28*Math.sin(t*.37)+px*h*.15,-.349,.349)*(1-align)
   pose.current=THREE.MathUtils.damp(pose.current,still?-.18:yaw,3.8,d)
   const pitch=.075+.045*Math.sin(t*.31)*(1-align)+py*h*.075*(1-align)
   group.current.rotation.set(still?.075:pitch,pose.current,still?0:-.015*(1-align))
   group.current.scale.setScalar(shrink?1-j*.45:1+j*.42)
   // A warm inner light that breathes with the rest of the hero, and the passing sweep.
   materials[0].emissiveIntensity=still?.07:.02+.11*breath()
   if(sweep.current){const k=((t+SWEEP_LEAD)%SWEEP_EVERY)/SWEEP_TIME;if(still||k>1)sweep.current.intensity=0;else{sweep.current.position.set(-9+18*k,3.5-7*k,6);sweep.current.intensity=Math.sin(k*Math.PI)*110}}
   // Each piece flies outward along its own axis and has fully left the viewport by `flyEnd`
   // of the hero exit, sized from the visible half-width/height so it works at any aspect ratio.
   // Piece 0 points up, 1 left, 2 down, 3 right; its inner edge sits 2.5 units from the centre.
   const endScale=1+flyEnd*.42,halfW=size.width/2/camera.zoom,halfH=size.height/2/camera.zoom
   const k=Math.min(1,j/flyEnd),fly=shrink?0:k*k+Math.max(0,j-flyEnd)*2
   pieces.current.forEach((mesh,i)=>{if(!mesh)return;const a=i*Math.PI/2,reach=((i%2?halfW:halfH)*1.12+.6)/endScale-2.5,spread=h*.10*(1-align)+fly*reach;mesh.position.set(-Math.sin(a)*spread,Math.cos(a)*spread,shrink?0:Math.sin(j*Math.PI)*.42*(i%2?1:-1));mesh.rotation.z=a+(shrink?0:(i%2?1:-1)*j*.12)})
   group.current.position.y=still?0:Math.sin(t*.36)*.035*(1-align)
 })
 return <><group ref={group} rotation={[.1,-.18,-.025]}>{[0,1,2,3].map(i=><mesh key={i} ref={el=>{pieces.current[i]=el}} rotation={[0,0,i*Math.PI/2]} geometry={geometry} material={materials}/>)}</group><pointLight ref={sweep} color="#ffe2b8" intensity={0} distance={34} decay={2}/></>
}
export default function SolidClubLogo({still,motion,active=true,flyEnd,exit}){


 const fallback=<img className="solid-logo-fallback" src={club} alt="AWS Student Builder Group emblem"/>
 return <div className="solid-hero" role="img" aria-label="Solid orange AWS Student Builder Group emblem">
   <Canvas orthographic dpr={[1,1.75]} gl={{alpha:true,antialias:true}} camera={{position:[0,0,20],zoom:55,near:.1,far:100}} frameloop={still||!active?'demand':'always'} fallback={fallback}>
    <ambientLight intensity={.30}/>
    <directionalLight color="#fff4db" position={[-6,8,10]} intensity={1.65}/>
    <directionalLight color="#fba14c" position={[7,-3,5]} intensity={.75}/>
    <directionalLight color="#d2e5ff" position={[4,4,-7]} intensity={1.65}/>
    <Emblem still={still} motion={motion} flyEnd={flyEnd} exit={exit}/>
   </Canvas>
 </div>
}
