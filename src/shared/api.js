export async function api(path,{method='GET',body,token,signal}={}){
 const response=await fetch('/api'+path,{method,signal,headers:{Accept:'application/json',...(body?{'Content-Type':'application/json'}:{}),...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})});
 const data=await response.json();if(!response.ok){const error=new Error(data.message||'Error HTTP');error.status=response.status;throw error;}return data;
}