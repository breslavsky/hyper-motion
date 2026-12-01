// Lifecycle rendezvous only. Components remain independently clocked by HyperFrames.
const instances=new Map(),failures=new Map(),listeners=new Set(),mounting=new Set();
const notify=()=>{for(const fn of listeners)fn();};
// A scene that has begun to mount is waited for however long its files take.
export function announceScene(id){failures.delete(id);mounting.add(id);notify();}
export function registerScene(id,instance) {
  if(instances.has(id))throw new Error(`Duplicate mounted component id: ${id}`);
  failures.delete(id);
  instances.set(id,instance);
  if(typeof window!=='undefined'){window.__pkScenes??={};window.__pkScenes[id]=instance;}
  notify();
}
export function rejectScene(id,error){failures.set(id,error);notify();}
export function unregisterScene(id,instance){
  if(instances.get(id)!==instance)return;instances.delete(id);mounting.delete(id);
  if(typeof window!=='undefined'&&window.__pkScenes?.[id]===instance)delete window.__pkScenes[id];
}
export function waitForScenes(ids,timeout=15000){
  return new Promise((resolve,reject)=>{
    let timer;
    const cleanup=()=>{listeners.delete(check);clearTimeout(timer);};
    const check=()=>{
      const failed=ids.find(id=>failures.has(id));
      if(failed){cleanup();reject(failures.get(failed));return;}
      if(ids.every(id=>instances.has(id))){cleanup();resolve(ids.map(id=>instances.get(id)));}
    };
    listeners.add(check);
    // The limit is for a scene that never begins: its composition is not on the page.
    const late=()=>{
      const missing=ids.filter(id=>!instances.has(id)&&!mounting.has(id));
      if(missing.length){cleanup();reject(new Error(`Components did not become ready: ${missing.join(', ')}`));}
    };
    timer=setTimeout(late,timeout);
    check();
  });
}
