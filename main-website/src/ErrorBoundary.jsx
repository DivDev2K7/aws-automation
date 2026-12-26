import React from 'react'
import './error-screen.css'

// Full-page message for failures the page cannot recover from by itself, such as a script chunk that
// did not download. A reload is the real fix: browsers may cache a failed module, and after a new
// deployment only a fresh page knows the new file names.
export function ErrorScreen(){
 return <div className="error-screen" role="alert">
  <p className="error-kicker">AWS Student Builder Group · VIT Vellore</p>
  <h1>Something didn’t load<span>.</span></h1>
  <p>Check your connection, then reload the page.</p>
  <div className="error-actions"><button type="button" onClick={()=>location.reload()}>Reload page</button><a href="https://www.instagram.com/awsbuilder_vit" target="_blank" rel="noopener noreferrer">Find us on Instagram <span aria-hidden="true">↗</span></a></div>
 </div>
}

// `onError` lets a parent swap in its own alternative; `fallback` is what shows in place of the children.
export default class ErrorBoundary extends React.Component{
 state={failed:false}
 static getDerivedStateFromError(){return {failed:true}}
 componentDidCatch(error){this.props.onError?.(error)}
 render(){return this.state.failed?(this.props.fallback===undefined?<ErrorScreen/>:this.props.fallback):this.props.children}
}
