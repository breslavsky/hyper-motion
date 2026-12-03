// A Glass scene owns one texture source. The preview decoder follows its
// paused timeline. Offline, HyperFrames injects its FFmpeg-decoded frame
// next to the declared input and re-dispatches hf-seek before capture.
// Media from another origin (our CDN) is asked for with CORS: without it the
// frame taints the canvas and WebGL refuses it as a texture.
const foreign=(url,doc)=>{try{return new URL(url,doc.baseURI).origin!==doc.defaultView.location.origin&&/^https?:/.test(new URL(url,doc.baseURI).protocol);}catch{return false;}};
export async function loadGlassBackground(context,id){
  const {K,ps,stage,options}=context;
  const source=ps.scene.background;
  if(!source)return null;
  if(source.clip)return loadClipSource(context,source.clip);
  const doc=stage.ownerDocument;
  const path=source.image??source.video;
  const url=options.assetUrls?.[path]??path;
  if(source.image){
    const element=doc.createElement('img');
    element.alt='';if(foreign(url,doc))element.crossOrigin='anonymous';element.src=url;
    try{await element.decode();}
    catch(error){throw new Error(`Could not decode Glass background image ${path}`,{cause:error});}
    return {kind:'image',element,width:element.naturalWidth,height:element.naturalHeight};
  }

  return loadVideoSource(context,{path,inputId:'pk-background-'+id,
    width:K.W*K.previewScale,height:K.H*K.previewScale,label:'Glass background video'});
}

// One video of a scene as a canvas that holds its frame at the scene's moment,
// cropped to cover `width` x `height`; with `whole`, the canvas takes the video's
// own shape instead (its longer side the longer of the two) and nothing is cut,
// for a scene that crops the picture itself, to one box and then to another. `inputId` names the <video> the film's
// page declares for it (build.cjs), which is what HyperFrames decodes offline.
// A video is asked for a little past the film's moment. A moment of the film is most often the very border of
// two frames of the video, and a number a hair short of it shows the frame before: a frame seen twice, the next
// never. A scene's start is written to a ten thousandth of a second; the same lead as HyperFrames' own, that long.
const LEAD=1e-4;
export async function loadVideoSource(context,{path,inputId,width,height,whole=false,label='Scene video'}){
  const {K,stage,options}=context;
  const doc=stage.ownerDocument;
  const url=options.assetUrls?.[path]??path;
  const input=doc.getElementById(inputId);
  const declared=input?.dataset.pkBackground===path?input:null;
  const win=doc.defaultView;
  const held=declared&&win.__HF_RENDER_FRAME_VIDEO_IDS?.includes(declared.getAttribute('data-hf-render-id')||declared.id);
  const element=doc.createElement('canvas');
  element.width=Math.max(1,Math.round(width));
  element.height=Math.max(1,Math.round(height));
  const ctx=element.getContext('2d',{alpha:false});
  const abort=new AbortController();
  // A detached decoder has no independent transport. Changes to the native
  // content variable can choose a different source from the compiled input.
  const decoder=held?null:doc.createElement('video');
  let wanted=0,painted=-1,pending=null,repaint,injectedSrc;
  let shaped=!whole;
  function blit(frame,width,height){
    if(!shaped&&width&&height){
      shaped=true;const long=Math.max(element.width,element.height);
      element.width=Math.max(1,Math.round(width>=height?long:long*width/height));
      element.height=Math.max(1,Math.round(width>=height?long*height/width:long));
    }
    const scale=Math.max(element.width/width,element.height/height);
    const w=scale*width,h=scale*height;
    ctx.drawImage(frame,(element.width-w)/2,(element.height-h)/2,w,h);
    repaint?.();
  }
  function waitFor(name){
    return new Promise((resolve,reject)=>{
      const done=()=>{
        decoder.removeEventListener(name,ready);
        decoder.removeEventListener('error',failed);
        abort.signal.removeEventListener('abort',ready);
      };
      const ready=()=>{done();resolve();};
      const failed=()=>{done();reject(new Error(`Could not decode ${label} ${path}: ${decoder.error?.message??name}`));};
      decoder.addEventListener(name,ready,{once:true});
      decoder.addEventListener('error',failed,{once:true});
      abort.signal.addEventListener('abort',ready,{once:true});
    });
  }
  function injectedFrame(){
    const frame=declared?.nextElementSibling;
    if(!frame?.classList.contains('__render_frame__')||!frame.complete||!frame.naturalWidth)return false;
    if(frame.src!==injectedSrc){
      injectedSrc=frame.src;
      blit(frame,frame.naturalWidth,frame.naturalHeight);
    }
    return true;
  }
  async function decode(){
    while(!abort.signal.aborted&&painted!==wanted){
      const time=wanted;
      if(decoder.seeking||Math.abs(decoder.currentTime-time)>1e-6){
        const ready=waitFor('seeked');
        decoder.currentTime=time;
        await ready;
      }
      if(abort.signal.aborted)return;
      painted=time;
      if(!injectedFrame())blit(decoder,decoder.videoWidth,decoder.videoHeight);
    }
  }
  function seek(time){
    if(abort.signal.aborted||injectedFrame()||held)return;
    wanted=(time+LEAD)%decoder.duration;
    if(pending||painted===wanted)return;
    pending=decode().finally(()=>{pending=null;});
    K.waitFrame(pending);
  }
  // Timeline setters run synchronously; registered async work must finish
  // before the renderer screenshots the WebGL canvas or the widget backdrop.
  const afterSeek=event=>{
    injectedFrame();
    event.detail.waitUntil?.(Promise.resolve().then(()=>Promise.all([...context.frameWaits])));
  };
  K.onDispose(()=>{
    abort.abort();win.removeEventListener('hf-seek',afterSeek);
    if(decoder){decoder.removeAttribute('src');decoder.load();}
    repaint=null;
  });
  if(decoder){
    decoder.muted=true;decoder.playsInline=true;decoder.preload='auto';
    if(foreign(url,doc))decoder.crossOrigin='anonymous';
    // Ready is when it can play to its end as fast as it is asked for, or the browser has fetched all it will: at its
    // first frame alone the picture would stand still while the rest comes.
    const ready=Promise.all([waitFor('loadeddata'),Promise.race([waitFor('canplaythrough'),waitFor('loadeddata').then(()=>waitFor('suspend'))])]);
    // Safari on a phone fetches no picture of a video nobody has played: one without sound may be played for a moment.
    decoder.addEventListener('suspend',()=>{if(decoder.readyState<2)decoder.play().then(()=>decoder.pause(),()=>{});},{once:true});
    decoder.src=url;decoder.load();await ready;
    if(!Number.isFinite(decoder.duration)||decoder.duration<=0)throw new Error(`${label} has no finite duration: ${path}`);
    blit(decoder,decoder.videoWidth,decoder.videoHeight);painted=0;
  }
  win.addEventListener('hf-seek',afterSeek);
  return {kind:'video',element,width:element.width,height:element.height,seek,onRepaint(callback){repaint=callback;}};
}

// The film's own footage as a scene's picture: the clip that plays under a
// scene laid over it (`over`), named by its id on the film's page. The scene
// sees it as the page shows it at this moment: the same frame (in a render,
// the frame HyperFrames decoded for the clip), in the clip's own box, fit and
// position, so what the glass bends lies exactly over what is under it,
// through every reframe and zoom of the film. A turned, masked or rounded
// clip is not followed: only its place, its size, its fit, its filter and its
// opacity.
export async function loadClipSource(context,id){
  const {K,stage}=context,doc=stage.ownerDocument,win=doc.defaultView;
  const clip=doc.getElementById(id);
  if(!clip||clip.tagName!=='VIDEO')throw new Error(`Glass over footage: the film's page has no <video id="${id}">`);
  const element=doc.createElement('canvas');
  element.width=Math.max(1,Math.round(K.W*K.previewScale));element.height=Math.max(1,Math.round(K.H*K.previewScale));
  const ctx=element.getContext('2d',{alpha:false}),abort=new AbortController();
  let repaint=null,last='';
  const share=(value,fallback)=>{const n=Number.parseFloat(value);return Number.isFinite(n)&&String(value).trim().endsWith('%')?n/100:fallback;};
  const held=()=>{const frame=clip.nextElementSibling;return frame?.classList.contains('__render_frame__')&&frame.complete&&frame.naturalWidth?frame:null;};
  function paint(){
    if(abort.signal.aborted)return;
    const frame=held(),source=frame??clip,sw=frame?frame.naturalWidth:clip.videoWidth,sh=frame?frame.naturalHeight:clip.videoHeight;
    if(!sw||!sh)return;
    const page=stage.getBoundingClientRect(),box=clip.getBoundingClientRect(),style=win.getComputedStyle(clip);
    if(!(page.width>0&&box.width>0))return;
    const mark=[frame?frame.src:clip.currentTime,box.left-page.left,box.top-page.top,box.width,box.height,style.objectFit,style.objectPosition,style.filter,style.opacity].join('|');
    if(mark===last)return;
    last=mark;
    const k=element.width/page.width,bx=(box.left-page.left)*k,by=(box.top-page.top)*k,bw=box.width*k,bh=box.height*k;
    const fit=style.objectFit,[px,py]=String(style.objectPosition).split(/\s+/);
    const scale=fit==='contain'?Math.min(bw/sw,bh/sh):fit==='cover'?Math.max(bw/sw,bh/sh):null;
    const dw=scale===null?bw:sw*scale,dh=scale===null?bh:sh*scale;
    ctx.fillStyle='#000';ctx.fillRect(0,0,element.width,element.height);
    ctx.save();ctx.beginPath();ctx.rect(bx,by,bw,bh);ctx.clip();
    // The film's own grade of the clip (a CSS filter) and its opacity: the glass sees the clip as the viewer does.
    if(style.filter&&style.filter!=='none')ctx.filter=style.filter;
    ctx.globalAlpha=Math.max(0,Math.min(1,Number(style.opacity)||0));
    ctx.drawImage(source,bx+(bw-dw)*share(px,.5),by+(bh-dh)*share(py,.5),dw,dh);
    ctx.restore();
    repaint?.();
  }
  // In a render every seek brings a new decoded frame; wait for its picture, then take it.
  const afterSeek=event=>{
    const frame=clip.nextElementSibling;
    const ready=frame?.classList.contains('__render_frame__')&&frame.decode?frame.decode().catch(()=>{}):Promise.resolve();
    const taken=ready.then(paint);
    K.waitFrame?.(taken);event.detail?.waitUntil?.(taken.then(()=>Promise.all([...context.frameWaits])));
  };
  // A panel that is not on the screen is left alone: a film has many of them over one clip, and each would draw its
  // whole world at every frame of it. The film's own clock draws a panel as it comes on.
  const shownNow=()=>win.getComputedStyle(stage).visibility!=='hidden';
  const changed=()=>{if(shownNow())paint();};
  clip.addEventListener('loadeddata',paint,{signal:abort.signal});
  for(const name of ['seeked','timeupdate'])clip.addEventListener(name,changed,{signal:abort.signal});
  // A playing clip gives a frame at a time.
  if(clip.requestVideoFrameCallback){const every=()=>{if(abort.signal.aborted)return;changed();clip.requestVideoFrameCallback(every);};clip.requestVideoFrameCallback(every);}
  win.addEventListener('hf-seek',afterSeek,{signal:abort.signal});
  K.onDispose(()=>{abort.abort();repaint=null;});
  paint();
  return {kind:'video',element,width:element.width,height:element.height,seek:paint,onRepaint(callback){repaint=callback;}};
}
