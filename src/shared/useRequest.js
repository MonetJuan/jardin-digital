import {useState,useCallback,useRef} from 'react';
export function useRequest(){
 const [state,setState]=useState({status:'idle',error:'',data:null});const sequence=useRef(0);
 const run=useCallback(async(task)=>{const id=++sequence.current;setState({status:'loading',error:'',data:null});try{const data=await task();if(id===sequence.current)setState({status:'success',error:'',data});return data;}catch(e){if(id===sequence.current)setState({status:'error',error:e.message,data:null});return null;}},[]);
 return {...state,run};
}