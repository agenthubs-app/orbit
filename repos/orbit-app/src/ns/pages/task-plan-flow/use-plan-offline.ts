// PF-APP3 · 見直し / 手動で編集 的断网判断（画板 69 / 72）：同 NsTaskDetailScreen，用客户端的可达记录（serverReachability）。
// 连回来时调 onBack 一次（页面给「接続しました」toast）。
import {useEffect,useRef,useState} from 'react';
import {useOrbitApiBaseUrl} from '../../../api/ApiBaseUrlProvider';
import {serverReachability,type ServerReachabilityState} from '../../../api/server-reachability';

export function usePlanOffline(onBack?:()=>void):boolean{
 const server=useOrbitApiBaseUrl(),url=server.baseUrl.trim().replace(/\/+$/u,'');
 const [reach,setReach]=useState<ServerReachabilityState>(()=>serverReachability.state(url));
 const back=useRef(onBack);back.current=onBack;
 useEffect(()=>{
  setReach(serverReachability.state(url));
  return serverReachability.subscribe((u,state,previous)=>{if(u!==url)return;setReach(state);if(previous==='unreachable'&&state==='reachable')back.current?.();});
 },[url]);
 return reach==='unreachable';
}
