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
 const [authState,setAuthState] = useState(serverAuthEnabled ? 'checking' : 'ready')
 const [sessionNotice,setSessionNotice] = useState('')
 useEffect(() => {
   if (authState !== 'checking') return
   const controller = new AbortController()
   const slow = setTimeout(() => setSessionNotice('The server is taking longer than usual. You can sign in below.'),4000)
   const timeout = setTimeout(() => controller.abort(),60000)
   let active = true
   async function restoreSession(){
     try {
       const response = await apiFetch('/api/auth/me',{signal:controller.signal})
       if (!active) return
       if (response.status === 401) {
         clearSession()
         setSessionNotice('')
         setAuthState('login')
         return
       }
       if (!response.ok) throw new Error()
       const user = await response.json()
       if (!active) return
       setSession(user)
       setAuthState('ready')
     } catch {
       if (!active) return
       setSessionNotice('Could not restore your session. Please sign in again.')
       setAuthState('login')
     }
   }
   restoreSession()
   return () => {
     active = false
     clearTimeout(slow)
     clearTimeout(timeout)
     controller.abort()
   }
 },[authState])
 // Keep the form mounted while the server checks its cookie, even on a 401.
 if (authState !== 'ready') return <Login sessionNotice={sessionNotice}
   onLoginStart={() => {setAuthState('login');setSessionNotice('')}}
   onAuthenticated={() => setAuthState('ready')}/>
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
