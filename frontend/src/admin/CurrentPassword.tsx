import { useEffect, useRef, useState } from 'react'
import { revealCurrentPassword } from '../api/currentPassword'
type Props = { unitId:string; csrf:string; version:number; hasPassword:boolean }
export function CurrentPassword({unitId,csrf,version,hasPassword}:Props) {
 const [visible,setVisible]=useState<{key:string;password:string}|null>(null)
 const [status,setStatus]=useState('')
 const [retrieving,setRetrieving]=useState(false)
 const generation=useRef(0), pending=useRef<AbortController|null>(null)
 const key=JSON.stringify([unitId,csrf,version,hasPassword]); const currentKey=useRef(key); currentKey.current=key
 useEffect(()=>{generation.current++; pending.current?.abort(); setVisible(null); setStatus(''); setRetrieving(false); return ()=>{generation.current++; pending.current?.abort()}},[key])
 function hide(){generation.current++; pending.current?.abort(); setVisible(null); setStatus(''); setRetrieving(false)}
 async function fetchPassword(copy:boolean){
  const request=++generation.current; pending.current?.abort(); const controller=new AbortController(); pending.current=controller; setVisible(null); setStatus(''); setRetrieving(true)
  try { const password=await revealCurrentPassword(unitId,version,csrf,controller.signal); if(request!==generation.current || key!==currentKey.current)return
   if(!copy){setVisible({key,password});return}
   try {await navigator.clipboard.writeText(password); if(request===generation.current && key===currentKey.current)setStatus('Password copied.')}
   catch {if(request===generation.current && key===currentKey.current)setStatus('Unable to copy password.')}
  } catch {if(request===generation.current && key===currentKey.current){setVisible(null);setStatus('Unable to retrieve password.')}}
  finally {if(request===generation.current)setRetrieving(false)}
 }
 if(!hasPassword)return null
 return <section><h3>Current password</h3>{visible?.key===key ? <><output>{visible.password}</output><button type="button" onClick={hide}>Hide</button></> : <><span>••••••••</span><button type="button" disabled={retrieving} onClick={()=>void fetchPassword(false)}>Show</button></>}<button type="button" disabled={retrieving} onClick={()=>void fetchPassword(true)}>Copy</button>{retrieving && <p role="status">Retrieving password…</p>}{status && <p role="status">{status}</p>}</section>
}
