import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { CurrentPassword } from '../../src/admin/CurrentPassword'
import { SignInHelp } from '../../src/unit/SignInHelp'
function App() { const [unit,setUnit]=useState('101'); return <><button onClick={()=>setUnit('102')}>Switch</button><CurrentPassword unitId={unit} csrf="csrf" version={1} hasPassword /><SignInHelp /></> }
createRoot(document.getElementById('root')!).render(<App />)
