import React,{createContext,useContext,useState,useEffect} from 'react';
import {api} from '../shared/api.js';
import {useRequest} from '../shared/useRequest.js';
const AuthContext=createContext(null);
export function AuthProvider({children}){
 const [token,setToken]=useState(()=>sessionStorage.getItem('garden-token')||'');
 const [user,setUser]=useState(null);const [checking,setChecking]=useState(Boolean(token));const request=useRequest();
 useEffect(()=>{if(!token){setChecking(false);return;}let active=true;api('/auth/me',{token}).then(data=>{if(active)setUser(data.user);}).catch(()=>{if(active){sessionStorage.removeItem('garden-token');setToken('');setUser(null);}}).finally(()=>{if(active)setChecking(false);});return()=>{active=false;};},[token]);
 async function authenticate(mode,body){const data=await request.run(()=>api('/auth/'+mode,{method:'POST',body}));if(data){sessionStorage.setItem('garden-token',data.token);setToken(data.token);setUser(data.user);}return data;}
 function logout(){sessionStorage.removeItem('garden-token');setToken('');setUser(null);location.hash='#/';}
 return React.createElement(AuthContext.Provider,{value:{user,token,checking,authenticate,logout,request}},children);
}
export function useAuth(){return useContext(AuthContext);}