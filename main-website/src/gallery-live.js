// Photos changed in AWS SBG Studio (admin-page/) go over the built-in ones: a replaced photo is painted onto its place in
// the wall's combined picture, and an added one gets the next place. If the Studio cannot be reached, the wall stays as built.
const LIVE='/gallery-live/',COLS=8,CELL_W=384,CELL_H=240,MOST=132 // 132: every photo keeps a tile of its own (12 rows of 12, from the second row)
const ID=/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
const picture=(src,patience=8000)=>new Promise((done,fail)=>{
 const image=new Image(),timer=setTimeout(()=>{image.src='';fail(Error('slow'))},patience)
 image.onload=()=>{clearTimeout(timer);done(image)};image.onerror=()=>{clearTimeout(timer);fail(Error('missing'))};image.src=src
})
async function build(own){
 const stop=new AbortController(),timer=setTimeout(()=>stop.abort(),2500);let index
 try{const r=await fetch(LIVE+'index.json',{signal:stop.signal});if(!r.ok)return own;index=await r.json()}finally{clearTimeout(timer)}
 const count=own.photos.length,ok=id=>typeof id==='string'&&ID.test(id)
 const changes=[...Object.entries(index?.replaced||{}).filter(([spot,id])=>/^\d+$/.test(spot)&&+spot<count&&ok(id)).map(([spot,id])=>({spot:+spot,id})),...(Array.isArray(index?.added)?index.added:[]).filter(ok).slice(0,MOST-count).map(id=>({id}))]
 if(!changes.length)return own
 // A picture that does not arrive is left out, so no tile is ever blank.
 const [base,...small]=await Promise.all([picture(own.atlasUrl,30000),...changes.map(c=>picture(LIVE+c.id+'-s').catch(()=>null))])
 const photos=[...own.photos],draw=[]
 changes.forEach(({spot,id},i)=>{if(!small[i])return;const at=spot??photos.length;photos[at]=LIVE+id;draw.push([small[i],at])})
 const grid=[COLS,Math.max(own.grid[1],Math.ceil(photos.length/COLS))],canvas=document.createElement('canvas')
 canvas.width=COLS*CELL_W;canvas.height=grid[1]*CELL_H
 const pen=canvas.getContext('2d');pen.drawImage(base,0,0)
 for(const [image,at] of draw)pen.drawImage(image,at%COLS*CELL_W,Math.floor(at/COLS)*CELL_H,CELL_W,CELL_H)
 const blob=await new Promise(done=>canvas.toBlob(done,'image/webp',.9));canvas.width=0
 return blob?{atlasUrl:URL.createObjectURL(blob),grid,photos}:own
}
let wall
export const loadWall=own=>wall??=build(own).catch(()=>own)
