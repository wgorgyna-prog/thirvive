import {createBrowserRouter} from 'react-router'
import Shell from '../shell/Shell.tsx'
const ops=async()=>({Component:(await import('../views/Ops.tsx')).default})
const lab=async()=>({Component:(await import('../views/Lab.tsx')).LabRoute})
const workspace=async()=>({Component:(await import('../views/WorkspacePage.tsx')).default})
export const router=createBrowserRouter([{path:'/',Component:Shell,children:[
 {path:'workspace/data',lazy:workspace},{path:'lab',lazy:lab},{path:'ops/:panel',lazy:ops}
]}],{basename:'/professional'})
