import React,{useState} from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import {Link} from './router'
import {Button,Icon} from './ui'
import club from '../vendor/club-mark.svg?url'
import './journal.css'

const places=[['Home','/'],['Team','/team.html'],['Gallery','/gallery.html']]
export function Header({onSearch,tone='dark'}){
 const [open,setOpen]=useState(false)
 return <header className={'jr-header jr-header-'+tone}>
  <a className="jr-brand" href="/" aria-label="AWS Student Builder Group, VIT Vellore: back to the home page"><img src={club} alt="" width="34" height="34"/><span>AWS SBG <i>/</i> VIT Vellore</span></a>
  {onSearch&&<button type="button" className="jr-find" onClick={onSearch}><Icon name="search"/>Search</button>}
  <nav aria-label="Site">{places.map(([n,u])=><a key={u} href={u}>{n}</a>)}<Link to="/journal" aria-current="page">Blogs</Link></nav>
  <Dialog.Root open={open} onOpenChange={setOpen}>
   <Dialog.Trigger className="jr-menu"><Icon name="list"/>Menu</Dialog.Trigger>
   <Dialog.Portal><Dialog.Content className="jr-sheet" aria-describedby={undefined}><Dialog.Title className="sr">Menu</Dialog.Title><Dialog.Close className="jr-menu"><Icon name="close"/>Close</Dialog.Close>
    <nav aria-label="Site">{places.map(([n,u])=><a key={u} href={u}>{n}</a>)}<Link to="/journal" aria-current="page" onClick={()=>setOpen(false)}>Blogs</Link></nav></Dialog.Content></Dialog.Portal>
  </Dialog.Root>
 </header>
}
export const Footer=()=><footer className="jr-footer"><p><b>SBG Journal</b> is a preview. The stories, bylines and interview it opened with are sample writing made to test the format.</p><p><a href="/">AWS Student Builder Group · VIT Vellore</a></p></footer>
export const Loading=({label='Loading'})=><main className="jr-state" aria-busy="true"><p role="status">{label}…</p></main>
export const Problem=({missing,what='page',retry})=><main className="jr-state"><h1>{missing?'This '+what+' isn’t here.':'That didn’t load.'}</h1><p>{missing?'It may have moved, or the address may have a typo in it.':'Check your connection, then try again.'}</p><p>{!missing&&retry&&<Button plain onClick={retry}>Try again</Button>}<Button quiet={!missing} to="/journal">Go to SBG Journal</Button></p></main>
