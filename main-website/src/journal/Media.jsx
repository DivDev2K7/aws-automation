import React,{createContext,useContext,useState} from 'react'
export const MediaLibrary=createContext({})
// A picture by its id in the media library. A missing file leaves a quiet panel with the description,
// so a page never shows the browser's broken-image icon.
export default function Media({id,sizes='100vw',eager,className='',style,decorative,reveal}){
 const item=useContext(MediaLibrary)[id],[failed,setFailed]=useState(false)
 if(!item||failed)return <span className={'media media-missing '+className} style={style}>{!decorative&&<span>{item?.alt||'This picture is unavailable.'}</span>}</span>
 return <img data-reveal={reveal?"picture":undefined} className={'media '+className} src={item.src} srcSet={item.small?item.small+' 560w, '+item.src+' '+item.width+'w':undefined} sizes={sizes} width={item.width} height={item.height} alt={decorative?'':item.alt} loading={eager?'eager':'lazy'} decoding="async" draggable="false" onError={()=>setFailed(true)} style={{objectPosition:item.focus,...style}}/>
}
