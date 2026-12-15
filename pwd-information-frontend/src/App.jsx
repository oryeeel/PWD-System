import ActivityLogs from './pages/ActivityLogs'
import React, {useEffect,useState} from 'react'
import {apiFetch,serverAuthEnabled} from './utils/apiFetch'
import { Routes,Route,Navigate,useLocation } from 'react-router-dom'
import Layout from './components/Layout'
import Login from './pages/Login'
import ChangeTemporaryPassword from './pages/ChangeTemporaryPassword'
import Dashboard from './pages/Dashboard'
import StaffDashboard from './pages/StaffDashboard'
import Records from './pages/Records'
import AddRecord from './pages/AddRecord'
import RecordDetails from './pages/RecordDetails'
import EditRecord from './pages/EditRecord'
import IdCard from './pages/IdCard'
import Reports from './pages/Reports'
import Users from './pages/Users'
import Messages from './pages/Messages'
import { getSession,setSession,clearSession } from './utils/storage'

function Protected({children,role}){
 const location=useLocation()
 const session = getSession()
 if(!session) return <Navigate to="/login" state={{from:location}} replace/>
 if(serverAuthEnabled && session.mustChangePassword && location.pathname !== '/change-password') return <Navigate to="/change-password" replace/>
 if(role && session.role !== role) return <Navigate to="/" replace/>
 return <Layout>{children}</Layout>
}
function RoleDashboard(){
 const role = getSession()?.role
 if(role === 'Admin') return <Dashboard/>
 if(role === 'Staff') return <StaffDashboard/>
 return <Navigate to="/login" replace/>
}
export default function App(){
 const [checking,setChecking] = useState(serverAuthEnabled)
 const [sessionError,setSessionError] = useState('')
 const [attempt,retry] = useState(0)
 useEffect(() => {
   if (!serverAuthEnabled) return
   const controller = new AbortController()
   let timer
   setSessionError('')
   async function checkSession(failures = 0){
     let message = 'Could not reach the server.'
     try {
       const response = await apiFetch('/api/auth/me',{signal:controller.signal})
       if (controller.signal.aborted) return
       if (response.status === 401) clearSession()
       else if (response.ok) {
         const user = await response.json()
         if (controller.signal.aborted) return
         setSession(user)
       } else {
         if (response.status < 500) {
           setSessionError('Could not verify your session.')
           return
         }
         if (response.status === 503) message = 'The service is temporarily unavailable.'
         throw new Error(message)
       }
       setChecking(false)
     } catch {
       if (controller.signal.aborted) return
       const seconds = Math.min(30, 3 * 2 ** failures)
       setSessionError(message + ' Retrying in ' + seconds + ' seconds.')
       timer = setTimeout(() => checkSession(failures + 1),seconds * 1000)
     }
   }
   checkSession()
   return () => {clearTimeout(timer);controller.abort()}
 },[attempt])
 if (checking) return <main style={{padding:'2rem',textAlign:'center'}}>
   <p role="status">{sessionError || 'Checking session...'}</p>
   {sessionError && <button className="primary" onClick={() => retry(n => n + 1)}>Retry now</button>}
 </main>
 return <Routes>
   <Route path="/login" element={<Login/>}/>
   <Route path="/change-password" element={<ChangeTemporaryPassword/>}/>
   <Route path="/" element={<Protected><RoleDashboard/></Protected>}/>
   <Route path="/records" element={<Protected><Records/></Protected>}/>
   <Route path="/records/:id" element={<Protected><RecordDetails/></Protected>}/>
   <Route path="/records/:id/edit" element={<Protected role="Staff"><EditRecord/></Protected>}/>
   <Route path="/records/:id/id" element={<Protected role="Staff"><IdCard/></Protected>}/>
   <Route path="/archive" element={<Navigate to="/records?view=archived" replace/>}/>
   <Route path="/recycle-bin" element={<Navigate to="/records?view=archived" replace/>}/>
   <Route path="/add" element={<Protected role="Staff"><AddRecord/></Protected>}/>
   <Route path="/reports" element={<Protected><Reports/></Protected>}/>
   <Route path="/activity-logs" element={<Protected role="Admin"><ActivityLogs/></Protected>}/>
   <Route path="/users" element={<Protected role="Admin"><Users/></Protected>}/>
   <Route path="/messages" element={<Protected role="Staff"><Messages/></Protected>}/>
   <Route path="*" element={<Navigate to="/" replace/>}/>
 </Routes>
}
