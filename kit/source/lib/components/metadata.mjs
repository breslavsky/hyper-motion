// Canonical component metadata and action timing. Browser metadata.mjs is generated from this file.
const spread=(n,from,to)=>Array.from({length:n},(_,i)=>n<2?from:from+(to-from)*i/(n-1));
// A scene's sounding moments stand on the film's beats (`beat` is a beat in the scene's own clock):
// each definition reckons them once, in its `times(scene, len, beat)`, for its picture and its sounds.
// Where a moment stands on the beats is said with components/beat-grid.cjs.
import {onBeat, nearBeat, lastBeat} from './beat-grid.mjs';
// Media sources resolve against the project's source/ directory in both the
// native composition and the preview.
function projectPathProblems(path,field){
  if(typeof path!=='string')return [`${field} must be text`];
  let decoded;try{decoded=decodeURIComponent(path);}catch{return [`${field} must be a valid project-relative path`];}
  if(/[\\\x00-\x1f]/.test(decoded))return [`${field} contains an invalid character`];
  decoded=decoded.trim();
  return !decoded||/^(?:[a-z][a-z0-9+.-]*:|\/)/i.test(decoded)||decoded.split('/').includes('..')
    ? [`${field} must be project-relative, without a scheme, absolute path or parent traversal`] : [];
}
// A video may also be one of ours on the public CDN, as every file of a component is, and the clips of a film that shows
// the library; it is served with CORS, so it can be a texture.
const PUBLIC_VIDEO=/^https:\/\/motion-fab-share\.b-cdn\.net\/components\/(?:[\w-]+\/)+[\w-]+\.(?:mp4|webm)$/;
// A picture of ours on the public CDN, as the examples' are: a scene may take one beside the project's.
const PUBLIC_PICTURE=/^https:\/\/motion-fab-share\.b-cdn\.net\/components\/(?:[\w-]+\/)+[\w-]+\.(?:jpe?g|png|webp|avif)$/;
const videoPathProblems=(path,field)=>PUBLIC_VIDEO.test(path)?[]:projectPathProblems(path,field);
// What a device's screen shows (a laptop's, a tablet's): the film's picture or
// video, or a module that draws it (drawn-screen.mjs), one of them.
const SCREEN_MEDIA=[['image',/\.(jpe?g|png|webp|avif|gif|svg)$/i,'a picture (jpg, png, webp, avif, gif, svg)'],['video',/\.(mp4|mov|m4v|webm)$/i,'a video (mp4, mov, m4v, webm)'],['draw',/\.mjs$/i,'a module (.mjs) that exports draw']];
const screenPaths=s=>SCREEN_MEDIA.flatMap(([field])=>s[field]===undefined?[]:(field==='video'?videoPathProblems:projectPathProblems)(s[field],`${field} path`));
function screenProblems(s){
  const given=SCREEN_MEDIA.filter(([field])=>s[field]!==undefined);
  return [
    ...(given.length>1?['give the screen an image, a video or a module that draws it, not both']:[]),
    ...given.flatMap(([field,pattern,kinds])=>typeof s[field]==='string'&&!pattern.test(s[field].split(/[?#]/,1)[0])?[`${field} must be ${kinds}`]:[])];
}
// A dock of apps and the launched one's own icon: of dock-launch, and of a device whose screen shows it.
const DOCK_APPS=["notes","photo","voice","paint","cube","chat","map","spark","film","clock","code","globe","compass","music","chart","heart","folder","palette","rocket","bolt","mail","calendar","pen","record","play","image","terminal"];
const DOCK_PLACES=['middle','bottom'];
// What may lie on a desktop beside the file that is opened (desk.mjs).
const DESK_KINDS=['folder','image','doc'];
// The kit's drawn faces (avatars.mjs): long hair, and short hair, some with a beard.
const CHAT_FACES=[...Array.from({length:12},(_,i)=>`w${i+1}`),...Array.from({length:12},(_,i)=>`m${i+1}`)];
const DOCK_FIELDS={
  "apps":{"kind":"array","min":4,"max":10,"optional":true,"of":{"kind":"enum","values":DOCK_APPS}},
  "open":{"kind":"number","min":0,"max":9,"optional":true},
  "tile":{"kind":"enum","values":["glass","full"],"optional":true},
  "stands":{"kind":"enum","values":DOCK_PLACES,"optional":true}
};
const dockIconProblems=s=>s.image===undefined?[]:[...projectPathProblems(s.image,'image path'),...(typeof s.image==='string'&&!/\.(jpe?g|png|webp|avif|svg)$/i.test(s.image.split(/[?#]/,1)[0])?['image must be a picture (svg, png, jpg, webp, avif)']:[])];
function dockProblems(s){
  const errors=dockIconProblems(s),count=Array.isArray(s.apps)?s.apps.length:10;
  if(Array.isArray(s.apps)&&new Set(s.apps).size!==s.apps.length)errors.push('apps: every icon once');
  if(Number.isFinite(s.open)&&!Number.isInteger(s.open))errors.push(`open: ${s.open}; a whole number`);
  if(Number.isFinite(s.open)&&s.open>=count)errors.push(`open: ${s.open}; the dock has ${count} apps, counted from 0`);
  if(s.tile&&!s.image)errors.push('tile: how the picture stands in its tile; give image');
  return errors;
}
// How a device with a screen ends (`exit`), and the dock its screen may show: the same on every device.
const deviceFields=exits=>({
  "exit":{"kind":"enum","values":exits,"optional":true},
  "dock":{"kind":"bool","optional":true},
  ...DOCK_FIELDS,
  "comesTo":{"kind":"enum","values":DOCK_PLACES,"optional":true},
  "full":{"kind":"number","min":1,"max":32,"optional":true}
});
const deviceGround=s=>s.dock?'kinetic':undefined;
const deviceStill=s=>s.exit==='into';
function deviceProblems(s){
  const errors=[],into=s.exit==='into';
  if(Number.isFinite(s.full)){
    if(!into)errors.push('full: the beat the screen is the whole frame on; give exit "into"');
    else if(Number.isFinite(s.beats)&&s.full>s.beats)errors.push(`full: ${s.full}; the scene has ${s.beats} beats`);
  }
  if(!s.dock)return [...errors,...[...Object.keys(DOCK_FIELDS),'comesTo'].filter(field=>s[field]!==undefined).map(field=>`${field}: the dock's; give dock: true`)];
  return [...errors,
    ...(s.video||s.draw?['dock: the screen shows a dock; give no video and no draw']:[]),
    ...(s.comesTo&&!into?['comesTo: where the dock comes as the picture goes into the screen; give exit "into"']:[]),
    ...dockProblems(s)];
}
// A phone's home screen: its icons and the app that opens.
function menuProblems(s,menu,into){
  const errors=[];
  if(Number.isFinite(s.full)){
    if(!into)errors.push('full: the beat the screen is the whole frame on; give exit "into"');
    else if(Number.isFinite(s.beats)&&s.full>s.beats)errors.push(`full: ${s.full}; the scene has ${s.beats} beats`);
  }
  if(!menu)return [...errors,...['apps','icon','tile','tap'].filter(field=>s[field]!==undefined).map(field=>`${field}: the home screen's; give menu: true`)];
  errors.push(...dockIconProblems(s));
  if(Array.isArray(s.apps)&&new Set(s.apps).size!==s.apps.length)errors.push('apps: every icon once');
  if(s.icon&&s.image)errors.push('the middle app has one icon: give image or icon');
  if(s.tile&&!s.image)errors.push('tile: how the picture stands in its tile; give image');
  return errors;
}
// A device the picture goes into and the dock launched after it are one dock: what either says of it, both
// have, and the second goes on where the first ended. [this scene, the next] as they are played.
const DOCK_SHARED=['apps','open','image','tile'];
function devicePair(s,next){
  if(s.exit!=='into'||next?.type!=='dock-launch'||s.video||s.draw||(s.image&&!s.dock))return null;
  const shared=Object.fromEntries(DOCK_SHARED.map(field=>[field,s[field]??next[field]]).filter(([,value])=>value!==undefined));
  return [{...s,dock:true,...shared},{...next,...shared,enter:'stood',in:'cut',stands:s.comesTo??'middle'}];
}
// A laptop the picture goes into and the document or the browser opened after it are one desktop: the laptop's
// screen shows what the second scene begins on. [this scene, the next] as they are played.
const DESK_SHARED=['file','beside','apps','clock'];
function deskPair(s,next){
  if(s.exit!=='into'||!['doc-open','browser-open'].includes(next?.type)||s.video||s.draw||s.image||s.dock)return null;
  const browser=next.type==='browser-open'&&next.launch!==false?{browser:next.browser??'safari'}:{};
  return [{...s,desk:{...Object.fromEntries(DESK_SHARED.map(field=>[field,next[field]]).filter(([,value])=>value!==undefined)),...browser}},{...next,enter:'stood',in:'cut'}];
}
const deviceNote=(s,next)=>s.dock&&s.exit==='into'&&next?.type!=='dock-launch'?'its screen shows a dock and the picture goes into it: make the next scene dock-launch, which launches it':'';
const DEVICE_GUIDE='"into": the picture goes into the screen until the screen is the whole frame, and the next scene begins there: the same picture or video as footage, or what the app does next. When the next scene is dock-launch, the screen shows its dock by itself, at the foot of the screen, and it has come to the middle when the frame is full: nothing to repeat, the two scenes share apps, open, image and tile. dock: true without such a scene: the screen just shows a dock. stands: where the dock stands on the screen, "bottom" (default) or "middle"; comesTo: where it is in the full frame, "middle" (default) or "bottom". full, with "into": the beat from the scene\'s start the screen is the whole frame on (any number; by default as the scene ends).';
const registryMediaProblems=paths=>{
  if(!Array.isArray(paths))return ['images must be a list of project-relative paths'];
  return paths.flatMap((path,i)=>projectPathProblems(path,`image path ${i+1}`));
};
function glassBackgroundProblems({background,over}){
  if(background===undefined)return [];
  if(!background||typeof background!=='object'||Array.isArray(background))return ['background must contain either an image or a video'];
  const keys=Object.keys(background),kind=keys[0];
  // A scene laid over the film's own footage (`over`) has no picture of its own. It may name the clip
  // under it, to bend that footage in its glass: the id of the <video> on the film's page.
  if(kind==='clip'&&keys.length===1){
    if(!over)return ['background.clip: only a scene laid over the film\'s footage (over = true) looks at a clip of the film'];
    return typeof background.clip==='string'&&/^[A-Za-z][\w-]*$/.test(background.clip)?[]:['background.clip must be the id of the footage\'s <video> on the film\'s page'];
  }
  if(over)return ['over: a scene laid over the film\'s own footage takes no picture of its own; name the clip under it as background.clip, or give no background'];
  if(keys.length!==1||!['image','video'].includes(kind))return ['background must contain exactly one of image or video'];
  const src=background[kind];
  // A fragment or query on its own refers to the composition HTML.
  const path=typeof src==='string'?src.split(/[?#]/,1)[0]:src;
  return projectPathProblems(path,`background.${kind}`);
}
function hasAuthoredTiming(scene){
  return (scene.speed != null && scene.speed !== 1) || Object.keys(scene.timing ?? {}).length > 0;
}
// The editable text renderer counts code points. Reveal complete graphemes
// together so combining marks and joined emoji appear on one keystroke.
function typingKeys(text,marks){
  const events=[];
  let count=0,weight=0;
  for(const {segment} of new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(text)){
    if(events.length)weight+=1;
    count+=[...segment].length;
    events.push({count,weight});
  }
  return events.map(key=>({count:key.count,at:marks.type+(marks.typed-marks.type)*key.weight/(weight||1)}));
}
function cueTypingKeys(keys,cue){
  // Keep long inputs musical while placing each tap on a visible keystroke.
  const taps=Math.min(14,keys.length);
  for(let i=0;i<taps;i++){
    const key=keys[Math.round(i*(keys.length-1)/Math.max(1,taps-1))];
    cue(key.at,'type',.35);
  }
}
// Stops pair a time in the original choreography with a time on the local
// timeline. Rendering and sound use opposite directions of the same map.
function retimeGlass(definition,scene,len,beat){
  const timing=scene.timing===undefined?{}:scene.timing;
  const speed=scene.speed===undefined?1:scene.speed;
  if(!Number.isFinite(speed)||speed<.25||speed>4)throw new Error('speed must be a number from 0.25 to 4');
  if(!timing||typeof timing!=='object'||Array.isArray(timing))throw new Error('timing must be an object of beat positions');
  const entries=Object.entries(timing);
  if(!entries.length&&speed===1)return null;
  if(!(len>0&&Number.isFinite(len))||(entries.length&&!(beat>0&&Number.isFinite(beat))))throw new Error('timing needs a positive scene duration and beat length');
  const marks=entries.length?definition.anchors(scene,len):{};
  const stops=[];
  function pin(name,origin,position){
    if(!Number.isFinite(position)||position<0||position*beat>len+1e-9)throw new Error(`timing.${name} needs a beat from 0 to ${Number((len/beat).toFixed(6))}`);
    stops.push({name,origin,target:Math.min(len,position*beat)});
  }
  for(const [name,value] of entries){
    if(!Object.hasOwn(marks,name))throw new Error(`timing.${name} is not an action supported by ${scene.type}`);
    const origin=marks[name];
    if(origin===undefined)throw new Error(`timing.${name} requires its action to be enabled on ${scene.type}`);
    if(Array.isArray(origin)){
      if(!Array.isArray(value)||value.length!==origin.length)throw new Error(`timing.${name} needs one beat for each of its ${origin.length} actions`);
      origin.forEach((time,i)=>pin(`${name}[${i}]`,time,value[i]));
    }else pin(name,origin,value);
  }
  stops.sort((a,b)=>a.origin-b.origin);
  for(let i=1;i<stops.length;i++){
    const previous=stops[i-1],next=stops[i];
    if(previous.origin===next.origin||previous.target>=next.target)throw new Error(`timing.${next.name} must follow timing.${previous.name} in choreography order`);
  }
  const first=stops[0],last=stops.at(-1);
  if(!first||first.target>0)stops.unshift({origin:0,target:0});
  if(last&&speed===1&&last.target<len&&last.origin<len)stops.push({origin:len,target:len});
  // A short slot can explicitly pull a normally clipped completion into view.
  const sourceEnd=last&&last.origin>len ? last.origin+(len-last.target)*speed : len;
  function map(value,from,to,tailSlope){
    for(let i=1;i<stops.length;i++){
      const a=stops[i-1],b=stops[i];
      if(value===b[from])return b[to];
      if(value<b[from])return a[to]+(value-a[from])/(b[from]-a[from])*(b[to]-a[to]);
    }
    const tail=stops.at(-1);
    return tail[to]+(value-tail[from])*tailSlope;
  }
  return {
    motionTime:time=>Math.max(0,Math.min(sourceEnd,map(time,'target','origin',speed))),
    cueTime:time=>time>sourceEnd+1e-9?Infinity:map(time,'origin','target',1/speed),
  };
}
// Where a Glass panel stands over the picture and how large it is: the names
// of glass/grid.mjs (GLASS_PLACES, GLASS_SIZES). A scene that is not one panel
// seen by a camera at rest has neither (`placed:false`): one laid out by the
// page, one whose camera travels, one whose text is not on the glass.
const GLASS_PLACES=['top-left','top','top-right','left','middle','right','bottom-left','bottom','bottom-right'];
const GLASS_SIZES=['normal','small'];
// A small panel is the whole panel at six tenths, laid out as the normal one:
// nothing in it can run off that does not run off at full size. What a small
// panel loses is size of type, so a scene may give measured limits for it
// (`small`: a field's characters, a list's count and characters). Only what a
// scene has measured is refused: a guess would refuse panels that are fine.
function smallGlassProblems(definition,scene){
  if(scene.size!=='small'||!definition.small)return [];
  const errors=[];
  for(const [name,limit] of Object.entries(definition.small)){
    const value=scene[name];if(value===undefined)continue;
    if(typeof limit==='number'){
      if(typeof value==='string'&&[...value].length>limit)errors.push(`${name}: ${[...value].length} characters; a small panel takes ${limit} at most`);
    }else if(Array.isArray(value)){
      if(value.length>limit.count)errors.push(`${name}: ${value.length} of them; a small panel takes ${limit.count} at most`);
      value.forEach((text,k)=>{if(typeof text==='string'&&[...text].length>limit.chars)errors.push(`${name}[${k}]: ${[...text].length} characters; a small panel takes ${limit.chars} at most`);});
    }
  }
  return errors;
}
function glassComponent(definition){
  const path={kind:'string',min:1,optional:true};
  const beat={kind:'number',min:0,optional:true};
  const actions=Object.entries(definition.anchors(definition.sample,4)).map(([key,mark])=>[
    key,Array.isArray(mark)?{kind:'array',of:{kind:'number',min:0},optional:true}:beat,
  ]);
  const names=actions.map(([key,spec])=>key+(spec.kind==='array'?'[]':''));
  const placed=definition.placed!==false;
  const guidePlace=`place = where the panel stands in the frame: ${GLASS_PLACES.join(' | ')} (default middle). size = normal (default) or small.`;
  // The signature ends at the first "}: "; the fields go before `background?` or at its end.
  const signed=guide=>{
    const end=guide.indexOf('}: '),head=guide.slice(0,end),rest=guide.slice(end);
    return head.includes('background?')?head.replace('background?','place?, size?, background?')+rest:head+', place?, size?'+rest;
  };
  const guideTiming=`Optional speed (0.25–4×) and action positions in local beats from 0. timing supports ${names.join(', ')}.`;
  return {...definition,
    // A placed scene says so in its signature and in a line of its guide.
    guide:(placed?signed(definition.guide):definition.guide)
      .replace(/(\d+(?:-\d+)? beats\.)$/,(placed?guidePlace+' ':'')+guideTiming+' $1'),
    hasAuthoredTiming,
    fields:{...definition.fields,background:{kind:'object',optional:true,fields:{image:path,video:path,clip:path}},over:{kind:'bool',optional:true},
      ...(definition.placed===false?{}:{place:{kind:'enum',values:GLASS_PLACES,optional:true},size:{kind:'enum',values:GLASS_SIZES,optional:true}}),
      timing:{kind:'object',optional:true,fields:Object.fromEntries(actions)},speed:{kind:'number',min:.25,max:4,optional:true}},
    retime(scene,len,beat){return retimeGlass(definition,scene,len,beat);},
    sounds(scene,len,cue,beat){
      const clock=retimeGlass(definition,scene,len,beat);
      if(!clock)return definition.sounds(scene,len,cue,beat);
      definition.sounds(scene,len,(at,...sound)=>{
        const time=clock.cueTime(at);
        if(time>=-1e-9&&time<=len+1e-9)cue(Math.max(0,Math.min(len,time)),...sound);
      },beat);
    },
    validateMedia:glassBackgroundProblems,
    validate(scene){return [...glassBackgroundProblems(scene),...(definition.placed===false?[]:smallGlassProblems(definition,scene)),...(definition.validate?.(scene)??[])];},
  };
}
const definitions={
  'thinking-orb': {
    opener:true,
    signature:true,
    copyFields:['title','body'],
    previewVariants:['state'],
    fields:{
      state:{kind:'enum',values:['working','searching','solving','listening','connecting','weaving','composing','breathing','shaping']},
      title:{kind:'string',min:1,max:48,optional:true},
      body:{kind:'string',min:1,max:100,optional:true},
      orbSpeed:{kind:'number',min:0,max:4,optional:true},
      size:{kind:'number',min:.25,max:1,optional:true},
      tint:{kind:'colour',optional:true},
    },
    guide:'thinking-orb {state, title?, body?, orbSpeed?, size?, tint?}: the original Thinking Orbs particle motion for an AI assistant or process, with optional supplied title (48 characters) and body (100). Choose the semantic action: working = processing, searching = research, solving = reasoning, listening = voice input, connecting = linking, weaving = synthesis, composing = writing/music, breathing = idle/ready, shaping = creation. Use when that action belongs in the story, not as generic decoration or evidence that a task really ran. orbSpeed = 0-4 (default 1); size = .25-1 of available space (default 1); tint = palette name or opaque #RGB/#RRGGBB (default brand accent). 4-6 beats.',
    sample:{type:'thinking-orb',state:'searching',title:'Find the signal',body:'One question. Connected answers.',beats:5},
    validate(s){
      const errors=[];
      if(!this.fields.state.values.includes(s.state))errors.push('state must name one of the nine Thinking Orbs states');
      for(const [key,min,max] of [['orbSpeed',0,4],['size',.25,1]])if(s[key]!==undefined&&!(Number.isFinite(s[key])&&s[key]>=min&&s[key]<=max))errors.push(`${key} must be from ${min} to ${max}`);
      const colors=['paper','ink','lime','sage','peach','electric','coral','sky','lilac','butter','brand','brand2'];
      if(s.tint!==undefined&&!(colors.includes(s.tint)||typeof s.tint==='string'&&/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(s.tint)))errors.push('tint must be a palette name or opaque #RGB/#RRGGBB');
      return errors;
    },
    validateResolved(s,{palette,accent}){
      const color=s.tint===undefined?accent:(palette[s.tint]??s.tint);
      return typeof color==='string'&&/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(color)?[]:[
        `tint resolves to ${JSON.stringify(color)}; use an opaque #RGB/#RRGGBB in tint or its palette/brand.colors source`,
      ];
    },
    // The orb is there with the cut; the title arrives a quarter of a beat in and the body on the half beat.
    times(s,len,beat){return {orb:0,title:beat/4,body:beat/2,arrival:Math.min(.4,len*.3)};},
    sounds(s,len,cue,beat){
      const t=this.times(s,len,beat);cue(t.orb,'pop',.35);
      if(s.title)cue(t.title,'tick',.3);
      if(s.body)cue(t.body,'tick',.22);
    },
  },
"glass-island":glassComponent({
anchors(s,len){
  const collapse=s.exit==='collapse';
  const open=.3*(hasAuthoredTiming(s)?Math.min(1,len/1.25):1);
  return {open,opened:Math.min(1.16,len*.52),collapse:collapse?len*.72:undefined,exit:collapse?len*.89:undefined};
},
"opener":true,
"copyFields":["title","body","icon"],
"previewVariants":["camera","exit"],
validate(s){return [['camera',['static','orbit']],['exit',['hold','collapse']]].flatMap(([key,values])=>s[key]!==undefined&&!values.includes(s[key])?[`${key} must be ${values.join(' or ')}`]:[]);},
"fields":{
  "camera":{"kind":"enum","values":["static","orbit"],"optional":true},
  "exit":{"kind":"enum","values":["hold","collapse"],"optional":true},
  "title": {
    "kind": "string",
    "min": 1,
    "max": 36
  },
  "body": {
    "kind": "string",
    "min": 1,
    "max": 70,
    "optional": true
  },
  "icon": {
    "kind": "string",
    "min": 1,
    "max": 24,
    "optional": true
  }
},
"guide":"glass-island {title, body?, icon?, camera?, exit?, background?}: an optical glass capsule opens into a dimensional card; its editable title follows the surface. camera = orbit (default: gentle push and arc) or static. exit = hold (default) or collapse (fold to a capsule and leave the frame). Optional icon uses a monochrome SVG: check, info, alert, close, plus, star, heart, bell, sparkles, or arrow-right. Existing emoji input remains supported. Glass, Dark Glass and Metal share the same layout and camera. 3-4 beats.",
"sample":{
  "type": "glass-island",
  "beats": 4,
  "title": "Class is full",
  "body": "12 of 12 booked, 3 on the waitlist",
  "icon": "check",
  "camera":"orbit",
  "exit":"hold"
},
"sounds":function sounds(s, len, cue) {
			const {open}=this.anchors(s,len);
			cue(open, "pop", 0.9);
			cue(0.75*(open/.3), "chime", 0.8);
		}
}),
"glass-steps":glassComponent({
// A glass panel that explains a process in numbered steps (glass/components.mjs).
anchors(s,len){
  const count=s.items.length,open=.05,title=Math.min(.38,len*.12);
  // 0.34 s between steps: the family's `between` (glass/grid.mjs GLASS_TIME).
  const first=Math.min(.62,len*.2),last=Math.min(len*.58,first+(count-1)*.34);
  const items=spread(count,first,last);
  // A collapsing panel leaves in the scene's last quarter: the steps hop, then it folds.
  const wave=Math.max(items.at(-1)+.6,len*.74),collapse=Math.max(wave+.18,len*.84);
  return {open,title,items,wave,collapse};
},
// A step must be read before the scene ends (or the panel folds): half a
// second and three tenths a word from when it comes in. In beats at 120 bpm.
needs(s){
  const marks=this.anchors(s,60),leaves=(s.exit??'hold')==='collapse'?.84:1;
  const seconds=Math.max(...s.items.map((text,i)=>marks.items[i]+.1+.5+.3*String(text).trim().split(/\s+/u).filter(Boolean).length))/leaves;
  return Math.ceil(seconds/.5);
},
validate(s){
  if(!Array.isArray(s.items)||!s.items.every(text=>typeof text==='string'))return [];
  const errors=[];
  s.items.forEach((text,i)=>{const words=text.trim().split(/\s+/u).filter(Boolean).length;if(words>8)errors.push(`items[${i}]: ${words} words; a step is a phrase of 8 words at most`);});
  const needs=this.needs(s);
  if(!errors.length&&Number.isFinite(s.beats)&&s.beats<needs)errors.push(`beats: these steps need at least ${needs} beats to be read (shorter phrases need fewer)`);
  return errors;
},
"signature":true,
"copyFields":["title","items"],
// In a small panel: three steps of 32 characters and a title of 24.
"small":{"title":24,"items":{"count":3,"chars":32}},
"fields":{
  "items":{"kind":"array","of":{"kind":"string","min":1,"max":48},"min":2,"max":4},
  "title":{"kind":"string","min":1,"max":32,"optional":true},
  "camera":{"kind":"enum","values":["orbit","static"],"optional":true},
  "exit":{"kind":"enum","values":["hold","collapse"],"optional":true}
},
"previewVariants":["camera","exit"],
"guide":"glass-steps {items[2-4], title?, camera?, exit?, background?}: an optical glass panel explains a process: it grows out of a pill, its title comes in, then the steps one after another, each a numbered badge that pops and a line that settles under it (\"Upload your footage\", \"Pick a style\", \"Export in 4K\"). items: what happens at each step, a short phrase of up to 48 characters and 8 words, in order; the numbers are drawn for you. Columns in a wide frame, rows in a square or tall one, and rows too when the phrases are long. camera = orbit (default) or static. exit = hold (default) or collapse (the steps hop in a wave and the panel folds away). Keep a step to a few words: every step must be read before the scene ends, about a beat for each two words after the last step comes in, and a scene too short for its steps is refused with the beats it needs. Over a photo or a video of the user's it is a slide of a presentation or an overlay for b-roll. 6-12 beats.",
"sample":{"type":"glass-steps","beats":8,"title":"How it works","items":["Upload your footage","Pick a style","Export in 4K"],"camera":"orbit","exit":"hold"},
"sounds":function sounds(s,len,cue){
      const marks=this.anchors(s,len);
      cue(marks.open,"pop",.8);
      marks.items.forEach((at,i)=>cue(at,"tick",i===marks.items.length-1?.7:.55));
      if((s.exit??"hold")==="collapse")cue(marks.collapse,"whoosh",.5);
      else cue(marks.items.at(-1)+.42,"chime",.6);
    }
}),
"glass-stepper":glassComponent({
// A long process walked step by step down a line of glass marks and pills, the camera with it (glass/components.mjs).
placed:false,
// How many steps the walk takes: all of them, or up to the one it stops on.
taken(s){return Math.min(s.items.length,Number.isInteger(s.current)?s.current:s.items.length);},
anchors(s,len){
  // `all`: no step is named to stop on, so the last one is ticked too.
  const taken=this.taken(s),open=.05,first=Math.min(.7,len*.15),stops=s.current===undefined;
  // A step is done in up to a second; the last one is ticked a step later unless the walk stops on it.
  const gap=Math.min(1,Math.max(.2,(len*.92-first)/(stops?taken:Math.max(1,taken-1))));
  const items=Array.from({length:taken},(_,i)=>first+i*gap);
  return {open,items,finish:stops?items.at(-1)+gap:undefined};
},
// Half a second a step, after the panel opens, and a moment on the last one. In beats at 120 bpm.
needs(s){return Math.ceil((.7+this.taken(s)*.5+.6)/.5);},
validate(s){
  if(!Array.isArray(s.items))return [];
  const errors=[];
  if(s.current!==undefined&&(!Number.isInteger(s.current)||s.current>s.items.length))errors.push(`current: ${s.current}; it is the number of the step the walk stops on, 1 to ${s.items.length}`);
  const needs=this.needs(s);
  if(!errors.length&&Number.isFinite(s.beats)&&s.beats<needs)errors.push(`beats: these steps need at least ${needs} beats to be walked (fewer steps need fewer)`);
  return errors;
},
"signature":true,
"copyFields":["items"],
"fields":{
  "items":{"kind":"array","of":{"kind":"string","min":1,"max":32},"min":2,"max":10},
  "current":{"kind":"number","min":1,"max":10,"optional":true}
},
"guide":"glass-stepper {items[2-10], current?, background?}: a long process walked step by step, up to ten steps down a line with no panel behind them: each is a glass pill with its name and a round glass mark with its number over the pill's left end (\"Cart review\", \"Shipping info\", \"Payment method\"). The steps are taken one after another: the one being done is lit, the ones before it are ticked, and the camera goes down the line with it, so the step being done is always in the middle of the frame, a little larger than its neighbours, and a long list never runs out of it. items: the names of the steps in order, up to 32 characters each; the numbers are drawn for you. current = the number of the step the walk stops on, lit and not ticked (\"we are here\"); leave it out and every step is ticked. Use glass-steps for two to four steps read at once on one panel, and glass-stepper when there are more or when the point is how far along somebody is. About a beat a step: a scene too short for its steps is refused with the beats it needs. 6-32 beats.",
"sample":{"type":"glass-stepper","beats":14,"items":["Cart review","Shipping info","Payment method","Billing address","Confirmation","Receipt"]},
"sounds":function sounds(s,len,cue){
      const marks=this.anchors(s,len);
      cue(marks.open,"pop",.7);
      marks.items.forEach((at,i)=>cue(at,"tick",i===marks.items.length-1?.7:.55));
      if(marks.finish!==undefined)cue(marks.finish,"chime",.6);
    }
}),
"glass-checklist":glassComponent({
// A glass panel that ticks a list off, item by item (glass/components.mjs).
anchors(s,len){
  const count=s.items.length,open=.05,title=Math.min(.38,len*.12);
  const wordsOf=text=>String(text).trim().split(/\s+/u).filter(Boolean).length;
  // An item is read at 0.07 s a word, then ticked; the next comes 0.46 s after it.
  const first=Math.min(.62,len*.2),last=Math.min(len*.6,first+(count-1)*.46);
  const items=spread(count,first,last);
  const ticks=items.map((at,i)=>at+.16+Math.min(.5,.07*wordsOf(s.items[i])));
  // A folding panel leaves in the scene's last quarter: its rows go, then it folds.
  // In a scene too short for its list (refused by `needs`) the marks still keep their order.
  const leave=Math.min(len*.86,Math.max(ticks.at(-1)+.6,len*.76)),collapse=Math.min(len*.95,Math.max(leave+.18,len*.84));
  return {open,title,items,ticks,leave,collapse};
},
// The last tick must land and be seen before the scene ends (or the panel
// folds): six tenths of a second after it. In beats at 120 bpm.
needs(s){
  const marks=this.anchors(s,60),leaves=(s.exit??'hold')==='collapse'?.76:1;
  return Math.ceil((marks.ticks.at(-1)+.2+.6)/leaves/.5);
},
validate(s){
  if(!Array.isArray(s.items)||!s.items.every(text=>typeof text==='string'))return [];
  const errors=[];
  s.items.forEach((text,i)=>{const words=text.trim().split(/\s+/u).filter(Boolean).length;if(words>7)errors.push(`items[${i}]: ${words} words; an item is a phrase of 7 words at most`);});
  if(s.done!==undefined&&(!Number.isInteger(s.done)||s.done>s.items.length))errors.push(`done: ${s.done}; it is how many of the ${s.items.length} items are ticked, from the top`);
  const needs=this.needs(s);
  if(!errors.length&&Number.isFinite(s.beats)&&s.beats<needs)errors.push(`beats: this list needs at least ${needs} beats to be ticked off (fewer or shorter items need fewer)`);
  return errors;
},
"signature":true,
"copyFields":["title","items"],
// In a small panel: four items of 28 characters and a title of 24.
"small":{"title":24,"items":{"count":4,"chars":28}},
"fields":{
  "items":{"kind":"array","of":{"kind":"string","min":1,"max":40},"min":2,"max":5},
  "title":{"kind":"string","min":1,"max":32,"optional":true},
  "done":{"kind":"number","min":0,"max":5,"optional":true},
  "camera":{"kind":"enum","values":["orbit","static"],"optional":true},
  "exit":{"kind":"enum","values":["hold","collapse"],"optional":true}
},
"previewVariants":["camera","exit"],
"guide":"glass-checklist {items[2-5], title?, done?, camera?, exit?, background?}: an optical glass panel ticks a list off: it grows out of a pill, its title comes in, then the items one after another, each an empty box, a line read word by word and a tick drawn into the box (\"Brief approved\", \"Footage uploaded\", \"Captions checked\"). items: what is done, a short phrase of up to 40 characters and 7 words each, in order. done = how many of them are ticked, from the top (default: all); the rest keep an empty box, for a list still in progress. camera = orbit (default) or static. exit = hold (default) or collapse (the rows go and the panel folds away). The scene is as long as its list: about a beat an item plus a beat for the last tick, and a scene too short for its list is refused with the beats it needs. For a process in numbered steps use glass-steps. Over a photo or a video of the user's it is a slide of a presentation or an overlay for b-roll. 6-12 beats.",
"sample":{"type":"glass-checklist","beats":9,"title":"Launch checklist","items":["Brief approved","Footage uploaded","Captions checked","Music licensed"],"camera":"orbit","exit":"hold"},
"sounds":function sounds(s,len,cue){
      const marks=this.anchors(s,len),done=s.done??s.items.length;
      cue(marks.open,"pop",.8);
      marks.ticks.forEach((at,i)=>{if(i<done)cue(at,"tick",i===done-1?.7:.55);});
      if((s.exit??"hold")==="collapse")cue(marks.collapse,"whoosh",.5);
      else if(done===s.items.length)cue(marks.ticks.at(-1)+.3,"chime",.6);
    }
}),
"glass-like":glassComponent({
// A glass button somebody presses (glass/components.mjs).
anchors(s,len){
  const open=.05,reach=Math.min(.7,len*.2);
  // The pointer needs half a second to come up; the click is before the scene's middle.
  const click=Math.max(reach+.5,Math.min(len*.45,1.7));
  const collapse=Math.min(len*.95,Math.max(click+1,len*.84));
  return {open,reach,click,collapse};
},
// The pressed button is seen for eight tenths of a second before the scene
// ends (or the pill folds). In beats at 120 bpm.
needs(s){
  const folds=(s.exit??'hold')==='collapse';
  for(let beats=3;beats<=16;beats++){
    const len=beats*.5,marks=this.anchors(s,len);
    if(marks.click+.8<=(folds?marks.collapse:len))return beats;
  }
  return 16;
},
validate(s){
  const needs=this.needs(s);
  return Number.isFinite(s.beats)&&s.beats<needs?[`beats: the button needs at least ${needs} beats to be pressed and seen`]:[];
},
"signature":true,
"copyFields":["text"],
"fields":{
  "text":{"kind":"string","min":1,"max":12},
  "icon":{"kind":"enum","values":["like","heart","star","bell","save","plus","check"],"optional":true},
  "camera":{"kind":"enum","values":["static","orbit"],"optional":true},
  "exit":{"kind":"enum","values":["hold","collapse"],"optional":true}
},
"previewVariants":["icon","exit"],
"guide":"glass-like {text, icon?, camera?, exit?, background?}: an optical glass button is pressed: a pill grows out of a round seed with an icon and a word, a pointer comes up and clicks the icon, a ripple runs the pill and the icon fills with colour. text = the word on the button, up to 12 characters (\"Like\", \"Follow\", \"Subscribe\", \"Save\"); it does not change when pressed. icon = like (default: a thumb), heart, star, bell, save (a bookmark), plus or check; pressed, it turns a clear green. camera = static (default) or orbit. exit = hold (default) or collapse (the pill folds back into its seed and goes). Over a video of the user's it is the call to like, follow or subscribe laid on the footage: say where it stands with place and size. 4-8 beats.",
"sample":{"type":"glass-like","beats":6,"text":"Like","icon":"like","camera":"static","exit":"hold"},
"sounds":function sounds(s,len,cue){
      const marks=this.anchors(s,len);
      cue(marks.open,"pop",.8);
      cue(marks.click,"click",.9);
      cue(marks.click+.14,"chime",.55);
      if((s.exit??"hold")==="collapse")cue(marks.collapse,"whoosh",.5);
    }
}),
"glass-rating":glassComponent({
// A glass panel that gives a rating in five stars (glass/components.mjs).
anchors(s,len){
  const open=.05,title=Math.min(.38,len*.12);
  // The stars fill one after another, 0.16 s apart, the first after the question is up.
  const first=Math.min(.7,len*.22),last=Math.min(len*.6,first+4*.16);
  const stars=spread(5,first,last);
  const caption=stars.at(-1)+.3;
  // A folding panel leaves in the scene's last quarter.
  const collapse=Math.min(len*.95,Math.max(caption+.7,len*.84));
  return {open,title,stars,caption,collapse};
},
// The rating is seen for eight tenths of a second after its last star (or its
// line of words) before the scene ends or the panel folds. In beats at 120 bpm.
needs(s){
  const folds=(s.exit??'hold')==='collapse';
  for(let beats=3;beats<=16;beats++){
    const len=beats*.5,marks=this.anchors(s,len);
    if((s.caption?marks.caption+.26:marks.stars.at(-1)+.18)+.8<=(folds?marks.collapse:len))return beats;
  }
  return 16;
},
validate(s){
  const errors=[];
  if(s.stars!==undefined&&Number.isFinite(s.stars)&&Math.round(s.stars*2)!==s.stars*2)errors.push(`stars: ${s.stars}; a rating is whole or half stars, 0 to 5`);
  const needs=this.needs(s);
  if(!errors.length&&Number.isFinite(s.beats)&&s.beats<needs)errors.push(`beats: the rating needs at least ${needs} beats to be given and seen`);
  return errors;
},
"signature":true,
"copyFields":["title","caption"],
// A small panel takes the same texts: at their limits both stay in the first
// step of their role in every frame shape (measured in the native browser).
"fields":{
  "title":{"kind":"string","min":1,"max":40,"optional":true},
  "stars":{"kind":"number","min":0,"max":5,"optional":true},
  "caption":{"kind":"string","min":1,"max":36,"optional":true},
  "camera":{"kind":"enum","values":["orbit","static"],"optional":true},
  "exit":{"kind":"enum","values":["hold","collapse"],"optional":true}
},
"previewVariants":["camera","exit"],
"guide":"glass-rating {title?, stars?, caption?, camera?, exit?, background?}: an optical glass panel gives a rating: it grows out of a pill, its question or name comes in, then five stars fill with gold one after another up to the rating, and a line under them says it in words. title = what is rated or the question asked, up to 40 characters (\"How was your stay?\", \"Nook for iPhone\"). stars = the rating, 0 to 5 in whole or half stars (default 5; 4.5 fills the fifth star to its middle). caption = one line under the stars, up to 36 characters, for the number and where it is from (\"4.8 out of 5 from 1,240 reviews\"); state only a rating the user gave you. camera = orbit (default) or static. exit = hold (default) or collapse (the panel folds away). Over a photo or a video of the user's it is a review laid on the footage: say where it stands with place and size. 4-8 beats.",
"sample":{"type":"glass-rating","beats":7,"title":"How was your stay?","stars":4.5,"caption":"4.8 out of 5 from 1,240 reviews","camera":"orbit","exit":"hold"},
"sounds":function sounds(s,len,cue){
      const marks=this.anchors(s,len),rating=s.stars??5;
      cue(marks.open,"pop",.8);
      marks.stars.forEach((at,i)=>{if(rating>i)cue(at,"tick",.5+.05*i);});
      if((s.exit??"hold")==="collapse")cue(marks.collapse,"whoosh",.5);
      else if(rating>0)cue(marks.stars[Math.min(4,Math.ceil(rating)-1)]+.2,"chime",.6);
    }
}),
"glass-message":glassComponent({
// A glass panel that is a message arriving (glass/components.mjs).
anchors(s,len){
  const open=.05,name=Math.min(.42,len*.14),text=name+.14;
  // A folding panel leaves in the scene's last quarter.
  const collapse=Math.min(len*.95,Math.max(text+1,len*.84));
  return {open,name,text,collapse};
},
// The message is read before the scene ends (or the panel folds): half a
// second and a quarter of a second a word from when it comes in. In beats at 120 bpm.
needs(s){
  const folds=(s.exit??'hold')==='collapse',words=String(s.text??'').trim().split(/\s+/u).filter(Boolean).length;
  for(let beats=3;beats<=24;beats++){
    const len=beats*.5,marks=this.anchors(s,len);
    if(marks.text+.5+.25*words<=(folds?marks.collapse:len))return beats;
  }
  return 24;
},
validate(s){
  const needs=this.needs(s);
  return Number.isFinite(s.beats)&&s.beats<needs?[`beats: this message needs at least ${needs} beats to be read (a shorter message needs fewer)`]:[];
},
"signature":true,
"copyFields":["name","text","time"],
"fields":{
  "name":{"kind":"string","min":1,"max":18},
  "text":{"kind":"string","min":1,"max":60},
  "time":{"kind":"string","min":1,"max":8,"optional":true},
  "image":{"kind":"string","min":1,"max":300,"optional":true},
  "camera":{"kind":"enum","values":["orbit","static"],"optional":true},
  "exit":{"kind":"enum","values":["hold","collapse"],"optional":true}
},
"previewVariants":["camera","exit"],
"guide":"glass-message {name, text, time?, image?, camera?, exit?, background?}: an optical glass panel is a message arriving: it grows out of a pill with the picture of who it is from, their name, when it came and what it says. name = who writes, up to 18 characters. text = the message, up to 60 characters, as they would write it. time = when it came, up to 8 characters (\"now\", \"2m ago\", \"9:41\"). image = their picture, a photo of the user's by its path; without one the first letters of the name stand in its place. camera = orbit (default) or static. exit = hold (default) or collapse (the panel folds away). The scene is as long as the message takes to read, about a beat for each two words, and a scene too short for it is refused with the beats it needs. Over a video of the user's it is a notification laid on the footage: say where it stands with place (top is where a phone shows one) and size. 5-12 beats.",
"sample":{"type":"glass-message","beats":8,"name":"Maya Chen","text":"The cut looks great. Can we post it today?","time":"now","camera":"orbit","exit":"hold"},
"sounds":function sounds(s,len,cue){
      const marks=this.anchors(s,len);
      cue(marks.open,"pop",.8);
      cue(marks.name,"chime",.6);
      if((s.exit??"hold")==="collapse")cue(marks.collapse,"whoosh",.5);
    }
}),
"glass-follow":glassComponent({
// A glass panel that says where to follow somebody (glass/components.mjs).
anchors(s,len){
  const open=.05,handle=Math.min(.42,len*.14),reach=Math.min(.8,len*.24);
  // The pointer needs half a second to come up; the press is before the scene's middle.
  const click=Math.max(reach+.5,Math.min(len*.48,1.8));
  const collapse=Math.min(len*.95,Math.max(click+1,len*.84));
  return {open,handle,reach,click,collapse};
},
// The pressed button is seen for eight tenths of a second before the scene
// ends (or the panel folds). In beats at 120 bpm.
needs(s){
  const folds=(s.exit??'hold')==='collapse';
  for(let beats=3;beats<=16;beats++){
    const len=beats*.5,marks=this.anchors(s,len);
    if(marks.click+.8<=(folds?marks.collapse:len))return beats;
  }
  return 16;
},
validate(s){
  const needs=this.needs(s);
  return Number.isFinite(s.beats)&&s.beats<needs?[`beats: the button needs at least ${needs} beats to be pressed and seen`]:[];
},
"signature":true,
"copyFields":["handle","text"],
"fields":{
  "network":{"kind":"enum","values":["tiktok","youtube","instagram","x","facebook","threads","twitch","snapchat","pinterest","telegram","whatsapp","discord","reddit","vk","bluesky","spotify","patreon","substack"]},
  "handle":{"kind":"string","min":1,"max":20},
  "text":{"kind":"string","min":1,"max":12,"optional":true},
  "camera":{"kind":"enum","values":["orbit","static"],"optional":true},
  "exit":{"kind":"enum","values":["hold","collapse"],"optional":true}
},
"previewVariants":["network","exit"],
"guide":"glass-follow {network, handle, text?, camera?, exit?, background?}: an optical glass panel says where to follow somebody: it grows out of a pill with the mark of a network on its own colour, a handle and a button, and a pointer comes up and presses the button. network = tiktok, youtube, instagram, x, facebook, threads, twitch, snapchat, pinterest, telegram, whatsapp, discord, reddit, vk, bluesky, spotify, patreon or substack: only one the user named, never a guess. handle = their name there as they gave it, up to 20 characters (\"@nookstudio\"); never make one up. text = the word on the button, up to 12 characters (default: Follow, or the network's own word: Subscribe on YouTube and Substack, Join on Telegram, Discord and Patreon, Message on WhatsApp). camera = orbit (default) or static. exit = hold (default) or collapse (the panel folds away). One scene names one network; for several, use one scene each. Over a video of the user's it is the call to follow laid on the footage: say where it stands with place and size. 5-8 beats.",
"sample":{"type":"glass-follow","beats":7,"network":"tiktok","handle":"@nookstudio","camera":"orbit","exit":"hold"},
"sounds":function sounds(s,len,cue){
      const marks=this.anchors(s,len);
      cue(marks.open,"pop",.8);
      cue(marks.click,"click",.9);
      cue(marks.click+.14,"chime",.55);
      if((s.exit??"hold")==="collapse")cue(marks.collapse,"whoosh",.5);
    }
}),
"glass-call":glassComponent({
// A glass panel that is a call coming in (glass/components.mjs).
anchors(s,len){
  const open=.05,name=Math.min(.42,len*.14),reach=Math.min(1,len*.28);
  // The call rings before it is taken: the pointer needs half a second to come up.
  const answer=Math.max(reach+.5,Math.min(len*.45,2));
  const collapse=Math.min(len*.95,Math.max(answer+1.2,len*.86));
  // It rings every 0.6 s from when the name is up: until it is taken, or,
  // if nobody takes it, until the panel goes. The halo and the sound share these marks.
  const until=(s.answer??true)?answer-.15:((s.exit??'hold')==='collapse'?collapse:len)-.3;
  const rings=[];
  for(let at=name+.1;at<=until&&rings.length<12;at+=.6)rings.push(at);
  return {open,name,reach,answer,rings,collapse};
},
// A call that is taken is seen to run for a second and two tenths; one that
// only rings, to ring for that long. In beats at 120 bpm.
needs(s){
  const folds=(s.exit??'hold')==='collapse',answers=s.answer??true;
  for(let beats=3;beats<=16;beats++){
    const len=beats*.5,marks=this.anchors(s,len);
    if((answers?marks.answer:marks.name)+1.2<=(folds?marks.collapse:len))return beats;
  }
  return 16;
},
validate(s){
  const needs=this.needs(s);
  return Number.isFinite(s.beats)&&s.beats<needs?[`beats: the call needs at least ${needs} beats to ring${(s.answer??true)?' and be taken':''}`]:[];
},
"signature":true,
"copyFields":["name","status"],
"fields":{
  "name":{"kind":"string","min":1,"max":16},
  "status":{"kind":"string","min":1,"max":14,"optional":true},
  "image":{"kind":"string","min":1,"max":300,"optional":true},
  "answer":{"kind":"bool","optional":true},
  "camera":{"kind":"enum","values":["orbit","static"],"optional":true},
  "exit":{"kind":"enum","values":["hold","collapse"],"optional":true}
},
"previewVariants":["camera","exit"],
"guide":"glass-call {name, status?, image?, answer?, camera?, exit?, background?}: an optical glass panel is a call coming in: it grows out of a pill with the picture of who calls, their name and a line under it, a red button to decline and a green one to accept, from which a halo leaves on every ring of the call; a pointer comes up and accepts, the accept button goes, the line counts the call's seconds and a soft glow along the panel's lower edge rises and falls with the voice. name = who calls, up to 16 characters (\"Maya Chen\", \"Mum\", \"Unknown\"). status = the line under the name while it rings, up to 14 characters (default \"Incoming call\"). image = their picture, a photo of the user's by its path; without one a figure stands in its place. answer = true (default: the call is taken) or false (it only rings). camera = orbit (default) or static. exit = hold (default) or collapse (the panel folds away). Over a video of the user's it is a call laid on the footage: say where it stands with place (top is where a phone shows one) and size. 6-12 beats.",
"sample":{"type":"glass-call","beats":10,"name":"Maya Chen","camera":"orbit","exit":"hold"},
"sounds":function sounds(s,len,cue){
      const marks=this.anchors(s,len),answers=s.answer??true;
      cue(marks.open,"pop",.8);
      // Each ring of the call, on the mark its halo leaves the button.
      for(const at of marks.rings)cue(at,"chime",.6);
      if(answers)cue(marks.answer,"click",.9);
      if((s.exit??"hold")==="collapse")cue(marks.collapse,"whoosh",.5);
    }
}),
"glass-widgets":glassComponent({
// A glass panel of figures that count up (glass/components.mjs).
anchors(s,len){
  // The panel opens, then the figures come in one after another and count up to `settled`.
  const first=hasAuthoredTiming(s)?Math.min(.15,len*.3):Math.min(.45,len*.15);
  const items=spread(s.items.length,first,Math.max(first,Math.min(len*.45,first+s.items.length*.16)));
  return {open:.05,items,settled:items.at(-1)+.1+Math.min(1.1,len*.5)};
},
"copyFields":["title","items"],
// In a small panel: three figures and a title of 24.
"small":{"title":24,"items":{"count":3}},
"fields":{
  "items": {
    "kind": "array",
    "of": {
      "kind": "object",
      "fields": {
        "label": {
          "kind": "string",
          "min": 1,
          "max": 20
        },
        "value": {
          "kind": "string",
          "min": 1,
          "max": 10
        }
      }
    },
    "min": 2,
    "max": 4
  },
  "title": {
    "kind": "string",
    "min": 1,
    "max": 32,
    "optional": true
  },
  "camera":{"kind":"enum","values":["orbit","static"],"optional":true}
},
"previewVariants":["camera"],
"guide":"glass-widgets {items[{label, value} x2-4], title?, camera?, background?}: an optical glass panel of key figures: it grows out of a pill, its title comes in, then the figures one after another, each a label and a big number that counts up (\"Bookings\" \"1,240\", \"Rating\" \"4.9\", \"Faster\" \"3x\"). ONLY real figures the user gave. value: the figure as it is written, up to 10 characters, with its sign or unit (\"$12,400\", \"98%\"); label: what it counts, up to 20 characters. Columns in a wide frame, rows in a square or tall one, and rows too when the figures are long. camera = orbit (default) or static. Over a photo or a video of the user's it is a slide of a presentation or an overlay for b-roll. 4-8 beats.",
"sample":{
  "type": "glass-widgets",
  "beats": 4,
  "title": "This week",
  "items": [
    {
      "label": "Bookings",
      "value": "1,240"
    },
    {
      "label": "Rating",
      "value": "4.9"
    },
    {
      "label": "No-shows",
      "value": "2%"
    }
  ],
  "camera": "orbit"
},
"sounds":function sounds(s, len, cue) {
			const marks=this.anchors(s,len);
			marks.items.forEach((at) => cue(at, "pop", 0.8));
			cue(s.timing?.settled === undefined ? Math.min(len*.8,1.5) : marks.settled,"ping",.7);
		}
}),
"glass-controls":glassComponent({
anchors(s,len){
  const slider=s.slider?Math.max(.7,len*.66):undefined;
  return {open:.02,toggles:this.times(s,len),slider,sliderEnd:slider===undefined?undefined:slider+.7};
},
"copyFields":["title","toggles","slider"],
"previewVariants":["camera"],
validate(s){return s.camera!==undefined&&!['static','orbit'].includes(s.camera)?['camera must be static or orbit']:[];},
"fields":{
  "camera":{"kind":"enum","values":["static","orbit"],"optional":true},
  "title": {
    "kind": "string",
    "min": 1,
    "max": 30,
    "optional": true
  },
  "toggles": {
    "kind": "array",
    "of": {
      "kind": "string",
      "min": 1,
      "max": 24
    },
    "min": 2,
    "max": 4
  },
  "slider": {
    "kind": "string",
    "min": 1,
    "max": 24,
    "optional": true
  }
},
"guide":"glass-controls {title?, toggles[2-4], slider?, camera?, background?}: an optical glass control panel whose switches turn on one after another and whose slider fills. Its title, labels and controls follow the same 3D surface, with the shared card typography, padding and gaps used by glass-island. camera = orbit (default: gentle push and arc) or static. Glass, Dark Glass and Metal use the same control geometry and timing. 4 beats.",
"sample":{
  "type": "glass-controls",
  "beats": 4,
  "title": "Autopilot",
  "toggles": [
    "Reminders",
    "Waitlist",
    "Payments"
  ],
  "slider": "Capacity",
  "camera": "orbit"
},
"times":(s, len) => spread(s.toggles.length, 0.5, Math.max(0.6, len * 0.62)),
"sounds":function sounds(s, len, cue) {
			this.times(s, len).forEach((at) => cue(at, "click", 0.8));
			if (s.slider) cue(Math.max(0.7, len * 0.66), "sparkle", 0.6);
		}
}),
"glass-ask":glassComponent({
anchors(s,len){
  const marks=this.times(s,len);
  // The panel folds back into its drop over the scene's last half second.
  return {open:.32,...marks,reply:s.reply?marks.reply:undefined,collapse:(s.exit??'drop')==='drop'?Math.max(marks.send+.3,len-.5):undefined};
},
"opener":true,
"signature":true,
"copyFields":["text","reply"],
"previewVariants":["camera","exit"],
validate(s){return s.camera!==undefined&&!['static','orbit'].includes(s.camera)?['camera must be static or orbit']:[];},
"from":"0670c6b0-25b8-4082-b7e3-15910602e1af-1-3",
"fields":{
  "camera":{"kind":"enum","values":["static","orbit"],"optional":true},
  "exit":{"kind":"enum","values":["drop","hold"],"optional":true},
  "text": {
    "kind": "string",
    "min": 1,
    "max": 60
  },
  "reply": {
    "kind": "string",
    "min": 1,
    "max": 80,
    "optional": true
  }
},
"guide":"glass-ask {text, reply?, camera?, exit?, background?}: somebody asks a question and gets an answer. A clear round drop of glass opens into a 3D prompt bar headed by a question mark. The question types (\"When is my next class?\"), the send button presses and the same panel expands below the prompt for an optional reply, the answer (\"Tuesday at 6 pm. One spot is left.\"). Both texts follow the panel. The camera defaults to orbit and can also be static. exit = drop (default: over its last half second the panel folds back into the drop it came out of, so the next glass scene can grow from it) or hold (the panel stays open). Give a reply time to be read before the fold: about a beat for each three words after it opens. 6-10 beats.",
"sample":{
  "type": "glass-ask",
  "beats": 8,
  "camera":"orbit",
  "exit":"drop",
  "text": "When is my next class?",
  "reply": "Tuesday at 6 pm. One spot is left."
},
"times":function times(s, len) {
			// A one-beat slot may end before the original keyboard starts. Keep
			// a real typing interval for the clock to land on each authored beat.
			const typingLimit = hasAuthoredTiming(s) ? Math.max(len * .5, .55) : len * .5;
			const typed = Math.min(typingLimit, 0.5 + [...s.text].length / 27);
			return { type: 0.5, typed, send: typed + 0.2, reply: typed + 0.45 };
		},
"sounds":function sounds(s, len, cue) {
			const t = this.times(s, len);
			cue(0.2, "click", 0.8);
			cue(0.32, "pop", 0.9);
			const n = [...s.text].length;
			for (let c = 0; c < n; c += 2) cue(t.type + ((t.typed - t.type) * c) / n, "type", 0.8);
			cue(t.send, "click", 0.9);
			if (s.reply) cue(t.reply + (s.timing?.reply === undefined ? .1 : 0), "chime", 0.8);
			const fold = this.anchors(s, len).collapse;
			if (fold !== undefined) cue(fold, "whoosh", 0.5);
		}
}),
"glass-lens":glassComponent({
// The headline is the page's own type behind the lens: only the lens would move.
placed:false,
anchors(s,len){return {sweep:len*.2,sweepEnd:len*.85};},
"copyFields":["text","sub"],
"previewVariants":["camera"],
validate(s){return s.camera!==undefined&&!['static','orbit'].includes(s.camera)?['camera must be static or orbit']:[];},
"signature":true,
"typeOnly":true,
"fields":{
  "camera":{"kind":"enum","values":["static","orbit"],"optional":true},
  "text": {
    "kind": "string",
    "min": 1,
    "max": 34
  },
  "sub": {
    "kind": "string",
    "min": 1,
    "max": 50,
    "optional": true
  }
},
"guide":"glass-lens {text, sub?, camera?, background?}: a lens glides across the fitted headline. Glass and Dark Glass refract the lettering. Dark Glass adds a smoked tint. Metal covers the lettering as it passes. camera = static (default) or orbit for a gentle changing angle. Copy stays editable through the component fields. 3-4 beats.",
"sample":{
  "type": "glass-lens",
  "beats": 4,
  "text": "Every class, full.",
  "sub": "Without the chasing",
  "camera":"static"
},
"sounds":function sounds(s, len, cue) {
			const marks=this.anchors(s,len);
			cue(s.timing?.sweep === undefined ? Math.max(.3,len*.22) : marks.sweep,"whoosh",.7);
			cue(s.timing?.sweepEnd === undefined ? len*.8 : marks.sweepEnd,"sparkle",.6);
		}
}),
'glass-search':glassComponent({
  opener:true,signature:true,copyFields:['query','placeholder'],
  fields:{
    query:{kind:'string',min:1,max:80},
    placeholder:{kind:'string',min:0,optional:true,default:'Search...'},
  },
  guide:'glass-search {query, placeholder?, background?, speed?, timing?}: use when a user enters and submits a search query. A clear round drop of glass opens into the field, and the scene ends on the same clear drop, so glass scenes can follow one another. The empty field displays "Search..." until typing begins. Set placeholder to your own hint or to an empty string to leave it blank. The cursor clicks the field, types the query and clicks Enter (↵) inside its right edge. Each click sends a light wave through the field that bends its glass and the text under it. A wave runs for up to 1.2 seconds: the first has left by the search beat and the second by checked, so pinning those sets its pace. A spinner turns while the field folds into the round button. Pin collapse to the start of the fold, collapsed to its end and checked to the beat when the spinner becomes a checkmark. The checkmark holds until clear, when it goes and leaves the clear drop the scene ends on. 4-8 beats.',
  sample:{type:'glass-search',beats:6,query:'Tuesday classes'},
  anchors(s,len){return {open:.02*len,focus:.22*len,type:.28*len,typed:.54*len,search:.68*len,collapse:.76*len,collapsed:.86*len,checked:.9*len,clear:.96*len};},
  keys(s,marks){return typingKeys(s.query,marks);},
  sounds(s,len,cue){
    const marks=this.anchors(s,len);
    cue(marks.open,'pop',.7);
    cue(marks.focus,'click',.65);
    cueTypingKeys(this.keys(s,marks),cue);
    cue(marks.search,'click',.9);
  },
}),
'glass-send-prompt':glassComponent({
// The camera stands close on the caret and pulls back: a moved picture is cut by the frame.
placed:false,
  opener:true,signature:true,copyFields:['text','chips'],
  fields:{
    text:{kind:'string',min:1,max:90},
    chips:{kind:'array',of:{kind:'string',min:1,max:18},max:3,optional:true},
  },
  guide:'glass-send-prompt {text, chips?[], background?, speed?, timing?}: a user types and sends a prompt. The camera tracks the caret and pulls back to reveal the glass composer. An @mention in the prompt is highlighted once it is typed. Use chips for up to three author-supplied context labels above the prompt, such as the sections covered by a report. Omit chips to show just the prompt and controls. Pin pull and landed to music beats to set the duration of the camera move. The send beat launches a distortion wave from the button. The wave clears the composer by sent. 6-14 beats.',
  sample:{type:'glass-send-prompt',beats:14,text:'Summarize sales in @Nook',chips:['Sales','Subscriptions']},
  anchors(s,len){
    // Hold the established typing and camera pace in a longer slot. Short
    // compositions reserve part of their duration for the wave as well.
    const approach=Math.min(len*8/(s.beats??8),len*.72);
    return {type:approach*.035,typed:approach*.395,pull:approach*.43,
      chips:s.chips?.length ? spread(s.chips.length,approach*.54,approach*.68) : undefined,
      landed:approach*.79,send:approach*.86,sent:len*.98};
  },
  mention(s){
    const match=/(?<![\p{L}\p{M}\p{N}_@])@[\p{L}\p{N}_][\p{L}\p{M}\p{N}_-]*(?:[ \t]+\p{Lu}[\p{L}\p{M}\p{N}_-]*)*/u.exec(s.text);
    if(!match)return null;
    const start=[...s.text.slice(0,match.index)].length;
    return {text:match[0],start,end:start+[...match[0]].length};
  },
  keys(s,marks){return typingKeys(s.text,marks);},
  sounds(s,len,cue){
    const marks=this.anchors(s,len),keys=this.keys(s,marks);
    cueTypingKeys(keys,cue);
    cue(marks.pull,'whoosh',.65);
    for(const at of marks.chips??[])cue(at,'pop',.42);
    cue(marks.send,'click',.9);
  },
}),
"glass-ride":glassComponent({
// Glass scenes one after another on one drop (glass/components.mjs glassRide).
placed:false,
// The scenes a ride can take, and those of them that begin and end on the
// family's clear drop: the drop leaps on to such a scene. Any other is where
// a ride ends: the drop stays behind and the camera goes on to it.
rideable:['glass-search','glass-ask','glass-send-prompt'],
drops:['glass-search','glass-ask'],
// What a step of each scene needs and what else it may carry.
stepFields:{'glass-search':[['query'],['placeholder']],'glass-ask':[['text'],['reply','exit']],'glass-send-prompt':[['text'],['chips']]},
// Two beats between two steps, while the drop leaps or the camera travels.
travel:2,
// Every step with its scene as the film would write it, when it starts, how
// long it runs and which way the camera goes to reach it.
plan(s,len){
  const beat=len/s.beats;let at=0;
  return s.steps.map((step,i)=>{
    const {beats,move,...scene}=step,drop=this.drops.includes(scene.type);
    // A question folds into the drop when the drop is to leap on; when the camera only travels on, it may stay open (exit: hold).
    const leaps=this.drops.includes(s.steps[i+1]?.type);
    const part={scene:{...scene,beats,...(scene.type==='glass-ask'&&leaps?{exit:'drop'}:{})},start:at*beat,dur:beats*beat,drop,move:move??(drop?'right':'down')};
    at+=beats+this.travel;return part;
  });
},
anchors(s,len){return {steps:this.plan(s,len).map(part=>part.start)};},
validate(s){
  if(!Array.isArray(s.steps)||!s.steps.every(step=>step&&typeof step==='object'))return [];
  const errors=[],all=[...new Set(Object.values(this.stepFields).flat(2))];
  s.steps.forEach((step,i)=>{
    if(!this.rideable.includes(step.type))return;
    const [needs,may]=this.stepFields[step.type];
    for(const name of needs)if(step[name]===undefined)errors.push(`steps[${i}].${name}: a ${step.type} step needs it`);
    for(const name of all)if(step[name]!==undefined&&!needs.includes(name)&&!may.includes(name))errors.push(`steps[${i}].${name}: not a field of ${step.type}`);
    if(step.type==='glass-ask'&&typeof step.text==='string'&&[...step.text].length>60)errors.push(`steps[${i}].text: ${[...step.text].length} characters; a question takes 60 at most`);
    if(i===0&&step.move!==undefined)errors.push('steps[0].move: the first step is where the ride begins; move belongs to the steps after it');
    if(step.type==='glass-ask'&&step.exit==='hold'&&this.drops.includes(s.steps[i+1]?.type))errors.push(`steps[${i}].exit: the next step grows out of the drop, so this one folds into it; hold is for the last step and for one the camera travels on from`);
    if(!this.drops.includes(step.type)&&step.place!==undefined)errors.push(`steps[${i}].place: ${step.type} fills the frame and takes no place`);
    if(!this.drops.includes(step.type)&&i<s.steps.length-1)errors.push(`steps[${i}]: ${step.type} does not end on the drop, so it can only be the last step of a ride`);
    if(!this.drops.includes(step.type)&&i===0)errors.push(`steps[0]: a ride begins with a scene that ends on the drop: ${this.drops.join(' or ')}`);
  });
  const needs=s.steps.reduce((sum,step)=>sum+(Number(step.beats)||0),0)+this.travel*(s.steps.length-1);
  if(!errors.length&&Number.isFinite(s.beats)&&s.beats!==needs)errors.push(`beats: a ride is as long as its steps and two beats of travel between them: ${needs} beats here`);
  return errors;
},
"signature":true,
"copyFields":["steps"],
"section":"Rides",
"fields":{
  "steps":{"kind":"array","min":2,"max":4,"of":{"kind":"object","fields":{
    "type":{"kind":"enum","values":["glass-search","glass-ask","glass-send-prompt"]},
    "beats":{"kind":"number","min":4,"max":16},
    "place":{"kind":"enum","values":GLASS_PLACES,"optional":true},
    "move":{"kind":"enum","values":["right","left","down","up"],"optional":true},
    "query":{"kind":"string","min":1,"max":80,"optional":true},
    "placeholder":{"kind":"string","min":0,"optional":true},
    "text":{"kind":"string","min":1,"max":90,"optional":true},
    "chips":{"kind":"array","of":{"kind":"string","min":1,"max":18},"max":3,"optional":true},
    "reply":{"kind":"string","min":1,"max":80,"optional":true},
    "exit":{"kind":"enum","values":["drop","hold"],"optional":true}
  }}}
},
"guide":"glass-ride {steps[{type, beats, move?, place?, ...the scene's own fields} x2-4], background?}: glass scenes one after another with no cut, on one clear drop of glass and under one camera: a step's scene grows out of the drop and folds back into it, the drop leaps to the next slide, stretched as it flies and squashed as it lands, the camera goes after it, and the next scene grows out of the drop in the middle of the frame. move = which way the next slide lies and the camera goes to reach this step: right (default; down for glass-send-prompt) | left | down | up; not on the first step. type = glass-search (with query, placeholder?), glass-ask (with text, reply?, exit?) or glass-send-prompt (with text, chips?[]). glass-send-prompt does not begin on the drop, so it can only be the last step: what stands before it stays where it is, the camera goes down past it and the composer comes into the frame. Give the glass-ask before it exit = hold and its panel stays open as the camera leaves, with no fold into the drop; before a step that grows out of the drop a question always folds. place = where the step's panel stands (top-left | top | top-right | left | middle | right | bottom-left | bottom | bottom-right; default middle). Over a photo or a video of the user's the camera travels the picture the same way; past its edge the picture goes on as its mirror image. beats of the ride = the steps' beats and two beats of travel between each two (6 + 2 + 8 + 2 + 10 = 28); another number is refused with the one needed. Use it for one thought in two or three moves: somebody searches, asks, then writes a prompt. 9-48 beats.",
"sample":{"type":"glass-ride","beats":28,"steps":[
  {"type":"glass-search","beats":6,"query":"Yoga classes near me"},
  {"type":"glass-ask","beats":8,"text":"When is my next class?","reply":"Tuesday at 6 pm. One spot is left.","exit":"hold"},
  {"type":"glass-send-prompt","beats":10,"text":"Book me in for @Tuesday","chips":["Classes","Bookings"]}]},
"sounds":function sounds(s,len,cue,beat){
      const parts=this.plan(s,len);
      parts.forEach((part,i)=>{
        definitions[part.scene.type].sounds(part.scene,part.dur,(at,...sound)=>cue(part.start+at,...sound),len/s.beats);
        if(i<parts.length-1)cue(part.start+part.dur,"whoosh",.4);
      });
    }
}),
"stack":{
"typeOnly":true,
"from":"ace667de-e7cf-4888-93b6-d40efe86f74d-1-1",
"fields":{
  "words": {
    "kind": "array",
    "of": {
      "kind": "string",
      "min": 1,
      "max": 14
    },
    "min": 2,
    "max": 4
  }
},
"guide":"stack {words[2-4]}: big single words stacked down the frame, one per beat; as each lands the ones above dim, so only the newest is lit (\"FASTER\", \"CALMER\", \"FULL\"). Three values, verbs or steps as a triad. 3-4 beats.",
"sample":{
  "type": "stack",
  "beats": 4,
  "words": [
    "FASTER",
    "CALMER",
    "FULL"
  ]
},
"times":(s, len, beat) => s.words.map((_, i) => 0.06 + i * Math.min(beat, (len * 0.8) / s.words.length)),
"sounds":function sounds(s, len, cue, beat) {
			this.times(s, len, beat).forEach((at, i, all) => cue(at, i === all.length - 1 ? "hit" : "tick", 1));
		}
},
"beatwords":{
"opener":true,
"typeOnly":true,
"from":"47117432-873c-4435-a2f1-674ea1498bd2-1-0",
"fields":{
  "words": {
    "kind": "array",
    "of": {
      "kind": "string",
      "min": 1,
      "max": 12
    },
    "min": 3,
    "max": 6
  }
},
"guide":"beatwords {words[3-6]}: one word a beat, each alone and filling the frame, the ground flipping on every cut and each word with another entrance (\"NO\", \"MORE\", \"EMPTY\", \"CLASSES\"). A hook or a slogan said one word at a time. One beat a word: 3-6 beats.",
"sample":{
  "type": "beatwords",
  "beats": 4,
  "words": [
    "NO",
    "MORE",
    "EMPTY",
    "CLASSES"
  ]
},
"sounds":function sounds(s, len, cue) {
			s.words.forEach((_, i, all) => cue((len * i) / all.length, i === all.length - 1 ? "hit" : "tick", 1));
		}
},
"underline":{
"typeOnly":true,
"from":"ef29a917-1518-4e1f-9df5-5fe7b6cf5052-1-0",
"fields":{
  "text": {
    "kind": "string",
    "min": 1,
    "max": 14
  },
  "tag": {
    "kind": "string",
    "min": 1,
    "max": 24,
    "optional": true
  }
},
"guide":"underline {text, tag?}: ONE word, huge; its letters rise from behind the baseline one after another and an underline draws under it; tag = a small label in brackets above it (\"FULL\", tag \"every class\"). The one-word punch after a build. 2-3 beats.",
"sample":{
  "type": "underline",
  "beats": 3,
  "text": "FULL",
  "tag": "every class"
},
// The word is whole on a half beat (`hit`): its last letter ends its rise there, the letters before
// it begin a fraction of a beat apart (`step`) from `rise`, and the underline draws from `rule`.
"times":function times(s, len, beat) {
			const n = [...s.text].length;
			const hit = onBeat(0.28 + (n - 1) * 0.02, beat / 2, len - 0.34);
			const step = Math.min(beat / 8, (hit - 0.28) / Math.max(1, n - 1));
			return { rise: hit - 0.24 - (n - 1) * step, step, rule: hit - 0.16, hit };
		},
"sounds":function sounds(s, len, cue, beat) {
			const t = this.times(s, len, beat);
			cue(t.rise, "whoosh", 0.6);
			cue(t.hit, "hit", 0.8);
		}
},
"rundown":{
"typeOnly":true,
"from":"ace667de-e7cf-4888-93b6-d40efe86f74d-1-5",
"fields":{
  "items": {
    "kind": "array",
    "of": {
      "kind": "string",
      "min": 1,
      "max": 26
    },
    "min": 2,
    "max": 5
  },
  "punch": {
    "kind": "string",
    "min": 1,
    "max": 22
  }
},
"guide":"rundown {items[2-5], punch}: a list builds one line a beat, each new line the only lit one, then the whole list steps back and a big punch line lands under it (\"Chasing invoices\", \"Copying numbers\", \"Fixing typos\" then \"All gone.\"). The busywork a product removes, or what comes in the box, with the verdict. 4-6 beats.",
"sample":{
  "type": "rundown",
  "beats": 5,
  "items": [
    "Chasing invoices",
    "Copying numbers",
    "Fixing typos"
  ],
  "punch": "All gone."
},
"times":function times(s, len, beat) {
			const step = Math.min(beat, (len * 0.62) / (s.items.length + 1));
			return { lines: s.items.map((_, i) => 0.08 + i * step), punch: 0.08 + s.items.length * step };
		},
"sounds":function sounds(s, len, cue, beat) {
			const at = this.times(s, len, beat);
			for (const t of at.lines) cue(t, "tick", 1);
			cue(at.punch, "hit", 1);
		}
},
"winner":{
"signature":true,
"from":"6b3f5087-1c64-4c05-869b-e87f8c4fe873-1-5",
"fields":{
  "title": {
    "kind": "string",
    "min": 1,
    "max": 30
  },
  "value": {
    "kind": "string",
    "min": 1,
    "max": 10
  },
  "options": {
    "kind": "array",
    "of": {
      "kind": "string",
      "min": 1,
      "max": 16
    },
    "min": 3,
    "max": 3
  },
  "pick": {
    "kind": "number",
    "int": true,
    "min": 1,
    "max": 3,
    "optional": true
  }
},
"guide":"winner {title, value, options[3], pick?}: a card counts its figure up and draws its curve, then three options rise under it and the product picks one: two fade, the winner lifts with a tick (title \"Best time to post\", value \"9:40\", options \"Mon 8:00\", \"Wed 9:40\", \"Fri 18:00\", pick 2). The product compares and chooses. ONLY a real figure. 5 beats.",
"sample":{
  "type": "winner",
  "beats": 5,
  "title": "Best time for a class",
  "value": "18:30",
  "options": [
    "Mon 8:00",
    "Wed 18:30",
    "Sat 11:00"
  ],
  "pick": 2
},
// The card comes in an eighth of a beat after the cut; the options rise an eighth of a beat apart
// from a half beat (`tiles`); the pick is made on a half beat, the two that lose a half and a quarter
// of a beat before it.
"times":function times(s, len, beat) {
			const first = nearBeat(len * 0.3, beat);
			const pick = Math.max(first + beat * 1.5, nearBeat(len * 0.66, beat));
			return { card: beat / 8, tiles: [0, 1, 2].map((i) => first + (i * beat) / 8), lose: [pick - beat / 2, pick - beat / 4], pick };
		},
"sounds":function sounds(s, len, cue, beat) {
			const t = this.times(s, len, beat);
			cue(t.card, "pop", 0.8);
			t.tiles.forEach((at) => cue(at, "tick", 0.9));
			t.lose.forEach((at) => cue(at, "click", 0.6));
			cue(t.pick, "chime", 1);
		}
},
"connect":{
"signature":true,
"from":"c8af3fb3-c765-49e9-b5d4-bd52713c3629-1-4",
"fields":{
  "sources": {
    "kind": "array",
    "of": {
      "kind": "string",
      "min": 1,
      "max": 18
    },
    "min": 2,
    "max": 4
  },
  "target": {
    "kind": "string",
    "min": 1,
    "max": 18
  }
},
"guide":"connect {sources[2-4], target}: pills on the left (what goes in) each joined to one tile on the right (the product) by a dotted curve that draws itself, with a light running along it (\"Instagram\", \"WhatsApp\", \"Email\" into \"Nook\"). Everything flows into one place. 4-5 beats.",
"sample":{
  "type": "connect",
  "beats": 5,
  "sources": [
    "Instagram",
    "WhatsApp",
    "Email"
  ],
  "target": "Nook"
},
// A light reaches the tile on a half beat for each source, half a beat apart (a quarter when the
// scene is short for it); its pill, its line and its run begin as long before as they take.
"times":(s, len, beat) => {
			const n = s.sources.length, first = onBeat(0.74, beat / 2);
			const every = [beat / 2, beat / 4].find((step) => first + (n - 1) * step <= len * 0.85) ?? beat / 4;
			return s.sources.map((_, i) => {
				const lands = first + i * every;
				return { pill: lands - 0.72, line: lands - 0.6, run: lands - 0.55, lands };
			});
		},
"sounds":function sounds(s, len, cue, beat) {
			for (const at of this.times(s, len, beat)) {
				cue(at.pill, "pop", 0.7);
				cue(at.lands, "ping", 0.6);
			}
		}
},
"chips":{
"opener":true,
"signature":true,
"from":"d9ab24e8-49da-47b9-9647-b56bdfd79d0f-1-6",
"fields":{
  "text": {
    "kind": "string",
    "min": 1,
    "max": 30
  },
  "chips": {
    "kind": "array",
    "of": {
      "kind": "string",
      "min": 1,
      "max": 14
    },
    "min": 5,
    "max": 12
  }
},
"guide":"chips {text, chips[5-12]}: a headline with labelled chips all around it at different depths; they come into focus one by one, then fly past the camera and clear the frame (\"All of it, handled\", chips \"Bookings\", \"Waitlist\", \"Payments\", \"Reminders\", \"Reviews\"...). Everything at once around one line. 4-5 beats.",
"sample":{
  "type": "chips",
  "beats": 5,
  "text": "All of it, *handled*",
  "chips": [
    "Bookings",
    "Waitlist",
    "Payments",
    "Reminders",
    "Reviews",
    "Refunds",
    "Calendar",
    "Messages"
  ]
},
// The chips come into focus an eighth of a beat apart from a quarter in (all of them within a beat
// and a quarter), and leave on the last half beat that leaves their flight its time.
"times":function times(s, len, beat) {
			const n = s.chips.length, every = Math.min(beat / 8, beat / n);
			return { pops: s.chips.map((_, i) => beat / 4 + i * every), leave: lastBeat(len - 0.26, beat) };
		},
"sounds":function sounds(s, len, cue, beat) {
			const t = this.times(s, len, beat);
			t.pops.forEach((at) => cue(at, "pop", 0.5));
			cue(t.leave, "whoosh", 1);
		}
},
"tabs":{
"from":"014039e9-ee0a-4ddb-a89c-12f506467809-1-4",
"signature":true,
"fields":{
  "items": {
    "kind": "array",
    "of": {
      "kind": "object",
      "fields": {
        "label": {
          "kind": "string",
          "min": 1,
          "max": 16
        },
        "value": {
          "kind": "string",
          "min": 1,
          "max": 8
        }
      }
    },
    "min": 3,
    "max": 3
  }
},
"guide":"tabs {items[{label, value} x3]}: a card with three figures in a row; a lit panel hops from one to the next, each figure counts up as it is reached and the chart under them bends into another shape (\"Booked\" \"92%\", \"Waitlist\" \"38\", \"Saved\" \"6h\"). Three numbers of a product in one shot. ONLY real figures. 5-6 beats.",
"sample":{
  "type": "tabs",
  "beats": 6,
  "items": [
    {
      "label": "Booked",
      "value": "92%"
    },
    {
      "label": "Waitlist",
      "value": "38"
    },
    {
      "label": "Saved a week",
      "value": "6h"
    }
  ]
},
// The lit panel reaches the first figure half a beat in and hops to the next two a whole number of
// half beats apart, the last about two thirds of the way through.
"times":(s, len, beat) => {
			const first = beat / 2, hop = Math.max(beat, nearBeat((len * 0.68 - first) / 2, beat));
			return [first, first + hop, first + 2 * hop];
		},
"sounds":function sounds(s, len, cue, beat) {
			// The card arrives with the cut.
			cue(beat / 8, "pop", 0.8);
			this.times(s, len, beat).forEach((at, i) => cue(at, i ? "click" : "tick", 0.9));
		}
},
"dial":{
"from":"6492ce46-c249-4634-887e-1ae334031c57-1-2",
"fields":{
  "label": {
    "kind": "string",
    "min": 1,
    "max": 30
  },
  "value": {
    "kind": "number",
    "min": 1,
    "max": 100
  },
  "unit": {
    "kind": "string",
    "max": 4,
    "optional": true
  }
},
"guide":"dial {label, value, unit?, timing?:{slide:{startBeat,endBeat}}}: a slider whose knob is dragged to a value out of 100 with a bubble above it counting as it moves; the ticks it passes light up (label \"Classes full\", value 92, unit \"%\"). timing.slide stretches the same gesture between musical beats counted from this scene's start; its arrival chime lands on endBeat. Without timing the original gesture is unchanged. One share or score, shown as something moved. ONLY a real figure, 1-100. 3-4 beats.",
"sample":{
  "type": "dial",
  "beats": 4,
  "label": "Classes full",
  "value": 92,
  "unit": "%"
},
// The bubble pops half a beat in and the knob is taken on the first beat. It goes off fast and slows
// (quartOut), so it looks arrived 0.7 of the way through its time: that moment (`settle`, the chime)
// stands on a half beat, and the slide ends as long after as that makes it. A slide a film gives in
// beats (timing.slide) ends with its chime.
"times":function times(s, len, beat) {
			if (!Number.isFinite(beat) || beat <= 0) throw new Error("dial needs a positive beat length");
			if (!s.timing?.slide) {
				const from = beat, settle = Math.max(from + beat / 2, nearBeat(from + (len * 0.72 - from) * 0.7, beat));
				return { bubble: beat / 2, from, to: from + (settle - from) / 0.7, settle };
			}
			const { startBeat, endBeat } = s.timing.slide;
			if (!Number.isFinite(startBeat) || startBeat < 0 || !Number.isFinite(endBeat) || endBeat <= startBeat) throw new Error("dial timing.slide requires a positive beat length and 0 <= startBeat < endBeat");
			return { bubble: Math.min(beat / 2, startBeat * beat), from: startBeat * beat, to: endBeat * beat, settle: endBeat * beat };
		},
"sounds":function sounds(s, len, cue, beat) {
			const t = this.times(s, len, beat);
			cue(t.bubble, "pop", 0.7);
			// A tick as the knob passes each sixth of its way.
			for (let i = 1; i <= 5; i++) cue(t.from + (t.to - t.from) * (1 - (1 - i / 6) ** 0.25), "tick", 0.5);
			cue(t.settle, "chime", 0.9);
		}
},
"gather":{
"signature":true,
"typeOnly":true,
"from":"c1dceba4-2b0f-49a5-8372-960b5f30bfff-1-4",
"fields":{
  "word": {
    "kind": "string",
    "min": 1,
    "max": 14
  }
},
"guide":"gather {word}: some fifteen hundred dots drifting over the frame fly together and become ONE big word (\"IDEAS\", \"Nook\"), it holds solid, then bursts: the word swells and every dot is flung clear of the frame. The name, or the one word the film is about; as an opener or right before the end card. One word, two short ones at most. 4-5 beats.",
"sample":{
  "type": "gather",
  "beats": 5,
  "word": "IDEAS"
},
// The dots have all landed and the word stands on a half beat (`word`), their flight begun as long
// before as it takes; the word bursts on the last half beat that leaves the burst its time.
"times":(s, len, beat) => {
			const word = onBeat(0.62, beat / 2);
			return { gather: word - 0.6, word, burst: Math.max(word + beat / 2, lastBeat(len - 0.3, beat)) };
		},
"sounds":function sounds(s, len, cue, beat) {
			const at = this.times(s, len, beat);
			cue(at.gather, "whoosh", 1);
			cue(at.word, "hit", 1);
			cue(at.burst, "whoosh", 1.2);
		}
},
"impact":{
"opener":true,
"signature":true,
"typeOnly":true,
"from":"7130241b-163d-4b81-8f55-a4d3bb3f9e33-1-5",
"fields":{
  "text": {
    "kind": "string",
    "min": 1,
    "max": 18
  },
  "lead": {
    "kind": "string",
    "min": 1,
    "max": 28,
    "optional": true
  }
},
"guide":"impact {text, lead?}: the drop. A ring of speed lines flies outward and the word slams in behind it, overshoots small and springs to rest (\"SHIPPED\", \"50% OFF\", the name). lead: a small line that waits before the drop (\"Introducing\", \"And now\"); without it the slam is the first thing seen. One or two words. As the opener, or for the one thing the film announces. 3-4 beats.",
"sample":{
  "type": "impact",
  "beats": 4,
  "lead": "Introducing",
  "text": "NOOK"
},
"times":(s, len, beat) => ({ drop: s.lead ? Math.min(Math.max(0.5, beat), len * 0.4) : 0.14 }),
"sounds":function sounds(s, len, cue, beat) {
			if (s.lead) cue(0.05, "tick", 0.8);
			cue(this.times(s, len, beat).drop, "hit", 1.2);
		}
},
"polar":{"from":"87cedc30-8f77-450e-a6cb-633a1934d9b0-1-3",
"signature":true,
"fields":{"shapes":{"kind":"array",
"of":{"kind":"enum",
"values":["circle","triangle","star","square"]},
"min":2,
"max":5,
"optional":true},
"label":{"kind":"string",
"min":1,
"max":28,
"optional":true},
"satellites":{"kind":"bool",
"optional":true}},
"guide":"polar {shapes?[circle|triangle|star|square x2-5], label?, satellites?}: one springy shape morphs through a sequence with turning echo outlines and smaller orbiting copies. A change of state or an abstract product identity. Optional label is the user's message; satellites defaults to true. 3-5 beats.",
"sample":{"type":"polar",
"beats":4,
"shapes":["circle","triangle","star","square"],
"label":"Made to adapt"},
"times":function times(s, len, beat) {
      const count = (s.shapes ?? ['circle', 'triangle', 'star', 'square']).length - 1;
      const logicalBeat = Number.isFinite(beat) && beat > 0 ? beat : len / 4;
      const gap = count > 1 ? len * 0.48 / (count - 1) : len * 0.48;
      const duration = Math.min(logicalBeat * 0.55, len * 0.13, gap * 0.62);
      return {
        reveal: Math.min(logicalBeat * 0.1, len * 0.03),
        grow: Math.min(logicalBeat * 0.7, len * 0.17),
        changes: Array.from({length: count}, (_, i) => ({at: len * 0.22 + i * gap, duration})),
      };
    },
"sounds":function sounds(s, len, cue, beat) {
      const schedule = this.times(s, len, beat);
      cue(schedule.reveal, 'pop', 0.7);
      for (const change of schedule.changes) {
        cue(change.at, 'whoosh', 0.45);
        cue(change.at + change.duration, 'tick', 0.75);
      }
    }},
"letterflip":{"from":"6491e897-ac71-41b4-b464-51f6113078d6-1-3",
"opener":true,
"typeOnly":true,
"fields":{"text":{"kind":"string",
"min":1,
"max":36}},
"guide":"letterflip {text}: a short headline reveals letter by letter, each turning 450 degrees in perspective and flashing the accent on its back before landing flat. The brand font is preserved; joined scripts turn as whole words. A punchy opener or feature name. 3-4 beats.",
"sample":{"type":"letterflip",
"beats":4,
"text":"A fresh turn"},
"times":function times(s, len, beat) {
      const joined = /[\u0590-\u08ff\u0900-\u0dff\ufb1d-\ufdff\ufe70-\ufeff]/u;
      const segmenter = new Intl.Segmenter('und', {granularity: 'grapheme'});
      const groups = String(s.text).trim().split(/\s+/u).filter(Boolean).map(word => joined.test(word) ? [word] : Array.from(segmenter.segment(word), part => part.segment));
      const count = groups.reduce((n, group) => n + group.length, 0);
      const logicalBeat = Number.isFinite(beat) && beat > 0 ? beat : len / 4;
      const start = Math.min(logicalBeat * 0.18, len * 0.06);
      const duration = Math.min(logicalBeat * 0.6, len * 0.22);
      const span = count < 2 ? 0 : Math.min(logicalBeat * 0.95, len * 0.25);
      const letters = Array.from({length: count}, (_, i) => ({at: start + (count < 2 ? 0 : i * span / (count - 1)), duration}));
      return {groups, letters, end: start + span + duration};
    },
"sounds":function sounds(s, len, cue, beat) {
      const schedule = this.times(s, len, beat);
      for (const letter of schedule.letters) cue(letter.at + letter.duration, 'tick', 0.42);
      cue(schedule.end, 'chime', 0.7);
    }},
"accordion":{"from":"dc2072ce-3dab-4322-bb56-56b13ffea542-1-3",
"fields":{"items":{"kind":"array",
"of":{"kind":"string",
"min":1,
"max":24},
"min":3,
"max":5},
"images":{"kind":"array",
"of":{"kind":"string",
"min":1},
"min":3,
"max":5,
"optional":true}},
"guide":"accordion {items, images?}: 3-5 named picture cards breathe like an accordion: a travelling focus enlarges each card, then a staggered wave moves the stack. Dashed bounds and curved tethers follow the real card handles. items: short feature or process names, up to 24 characters; optional local images replace the abstract artwork in order. A horizontal row in landscape, a vertical stack with side labels in square and portrait. 5-7 beats.",
"sample":{"type":"accordion",
"beats":6,
"items":["Discover","Arrange","Create","Review","Release"]},
"validate":function validate(s) {
      return s.images&&s.images.length!==s.items?.length?['images must contain exactly one local image for each item']:[];
    },
"times":function times(s,len,beat) {
      const start=len*.04, focusEnd=len*.42, waveEnd=len*.82, end=len*.96;
      const n=s.items.length;
      return {start,focusEnd,waveEnd,end,period:Math.max(.24,Math.min(beat>0?beat*1.5:len*.24,len*.35)),focus:s.items.map((_,i)=>start+(focusEnd-start)*(i+1.6)/(n+2.2))};
    },
"sounds":function sounds(s,len,cue,beat) {
      const t=this.times(s,len,beat);
      for(const at of t.focus)cue(at,'tick',.55);
      cue(t.focusEnd,'whoosh',.6);
      cue(t.end,'chime',.65);
    }},
"explode":{"from":"7dede976-cde5-4f3d-a8e0-83a125a9967b-1-5",
"fields":{"layers":{"kind":"array",
"of":{"kind":"string",
"min":1,
"max":24},
"min":3,
"max":5},
"title":{"kind":"string",
"min":1,
"max":36,
"optional":true}},
"guide":"explode {layers, title?}: one flat card tilts into depth and separates into 3-5 named planes, turns slowly while held apart, then closes into one card again. Flat labels and fine leaders explain each plane without tilting the words. layers: short names of actual parts or stages, up to 24 characters; title: optional heading. 5-7 beats.",
"sample":{"type":"explode",
"beats":6,
"title":"Built in layers",
"layers":["Foundation","Structure","Content","Interaction","Finish"]},
"times":function times(s,len) {
      return {tilt:len*.125,tilted:len*.2,spread:len*.1675,separated:len*.2425,hold:len*.65,collapse:len*.7,collapsed:len*.85,flat:len*.95};
    },
"sounds":function sounds(s,len,cue,beat) {
      const t=this.times(s,len,beat);
      cue(t.tilt,'whoosh',.65);
      cue(t.separated,'tick',.65);
      cue(t.collapse,'whoosh',.6);
      cue(t.flat,'pop',.75);
    }},
"scan":{"from":"c8af3fb3-c765-49e9-b5d4-bd52713c3629-1-6",
"signature":true,
"fields":{"items":{"kind":"array",
"min":3,
"max":6,
"of":{"kind":"object",
"fields":{"label":{"kind":"string",
"min":1,
"max":18},
"category":{"kind":"number",
"int":true,
"min":1,
"max":4,
"optional":true}}}},
"categories":{"kind":"array",
"min":2,
"max":4,
"of":{"kind":"string",
"min":1,
"max":24}},
"image":{"kind":"string",
"min":1,
"max":300,
"optional":true},
"title":{"kind":"string",
"min":1,
"max":48,
"optional":true},
"scanning":{"kind":"string",
"min":1,
"max":32,
"optional":true},
"complete":{"kind":"string",
"min":1,
"max":32,
"optional":true}},
"guide":"scan {items[{label, category?} x3-6], categories[2-4], image?, title?, scanning?, complete?}: a luminous band scans a sheet of objects; a label and corner brackets appear exactly when the band crosses each object, then the crops lift and fly into category cards, filling their badges. category is a 1-based index into categories; omit it to distribute objects in order. image is an optional supplied sheet/photo divided into the same object crops; without it, the objects are brand-coloured geometry. scanning and complete are optional user-written status lines. Use short 1-2-word item labels. At normal pace, allow more time for longer labels, longer status lines or faster music, and check readability after changing the timing. 7-9 beats.",
"sample":{"type":"scan",
"beats":7,
"title":"Everything in its place",
"categories":["Ideas","Tasks","Files"],
"items":[{"label":"Launch notes",
"category":1},{"label":"Follow up",
"category":2},{"label":"Moodboard",
"category":1},{"label":"Brand assets",
"category":3},{"label":"Schedule",
"category":2},{"label":"References",
"category":3}],
"scanning":"Reading the board",
"complete":"Ready to use"},
"validate":function validate(s){
      const errors=[];
      if(!Array.isArray(s?.categories)||s.categories.length<2||s.categories.length>4)return ['categories must contain 2 to 4 labels'];
      if(!Array.isArray(s?.items)||s.items.length<3||s.items.length>6)return ['items must contain 3 to 6 objects'];
      s.categories.forEach((name,i)=>{if(typeof name!=='string'||!name.trim()||[...name].length>24)errors.push(`categories[${i}] must be a non-empty label of at most 24 characters`);});
      s.items.forEach((item,i)=>{
        if(!item||typeof item!=='object'||typeof item.label!=='string'||!item.label.trim()||[...item.label].length>18)errors.push(`items[${i}].label must be non-empty text of at most 18 characters`);
        if(item?.category!==undefined&&(!Number.isInteger(item.category)||item.category<1||item.category>s.categories.length))errors.push(`items[${i}].category must be an integer from 1 to categories.length (${s.categories.length})`);
      });
      return errors;
    },
"times":function times(s,len,beat){
      const rows=Math.ceil(s.items.length/2),counts=Array(s.categories.length).fill(0);
      const scanStart=len*.12,scanEnd=len*.42;
      const items=s.items.map((item,i)=>{
        const row=Math.floor(i/2),col=i%2,cell=.86/rows;
        const box={x:i===s.items.length-1&&s.items.length%2?.3:.06+col*.47,
          y:.065+row*cell+(col?.017:0),w:.4,h:cell-.065};
        const scan=scanStart+(scanEnd-scanStart)*(box.y+box.h/2);
        const category=item.category===undefined?i%s.categories.length:item.category-1;
        // Tags remain through the lift. Compact the flight train so the final
        // three-word status has over a second to read in the 7-beat sample.
        const lift=scan+len*.05,fly=Math.max(lift+len*.07,len*(.38+i*.034));
        return {box,category,slot:counts[category]++,scan,lift,fly,land:fly+len*.075};
      });
      return {enter:len*.02,scanStart,scanEnd,bandGone:len*.455,items,counts,
        complete:Math.max(...items.map(item=>item.land))+len*.025,beat};
    },
"sounds":function sounds(s,len,cue,beat){
      const t=this.times(s,len,beat);
      cue(t.scanStart,'whoosh',.55);
      t.items.forEach(item=>{cue(item.scan,'tick',.55);cue(item.fly,'whoosh',.45);cue(item.land,'pop',.7);});
      cue(t.complete,'chime',.85);
    }}
,"before-after-wipe":{"fields":{"before":{"kind":"string",
"min":1,
"max":24},
"after":{"kind":"string",
"min":1,
"max":24},
"images":{"kind":"array",
"of":{"kind":"string",
"min":1,
"max":300},
"min":2,
"max":2,
"optional":true},
"split":{"kind":"number",
"min":10,
"max":90,
"optional":true},
"title":{"kind":"string",
"min":1,
"max":48,
"optional":true}},
"guide":"before-after-wipe {before, after, images?[2], split?, title?}: one sine-eased divider reveals the supplied after image over the before image and holds at split (10-90%, default 50). Labels remain readable outside the wipe. Without images, shows abstract brand geometry, not a product screenshot. Use real matched before/after assets. 5-7 beats.",
"sample":{"type":"before-after-wipe",
"beats":6,
"title":"One view. Two states.",
"before":"Before",
"after":"After",
"split":55},
"validateMedia":function(s){return registryMediaProblems(s.images===undefined?[]:s.images);},
"validate":function(s){return this.validateMedia(s);},
// The upstream schedule with its accent on the film's beat: the wipe lands on a half beat (`land`)
// and begins its own length before; a scene shorter than the original runs it faster (`scale`).
"times":function(s,len,beat){const scale=Math.min(1,len/1.3),duration=1.05*scale,land=onBeat(duration+.15*scale,beat/2,len);return {enter:.32*scale,wipe:land-duration,duration,land};},
"sounds":function(s,len,cue,beat){const t=this.times(s,len,beat);cue(t.wipe,'whoosh',.55);cue(t.land,'pop',.7);}},
"screen-flow-carousel":{"fields":{"screens":{"kind":"array",
"of":{"kind":"object",
"fields":{"label":{"kind":"string",
"min":1,
"max":32}}},
"min":2,
"max":5},
"images":{"kind":"array",
"of":{"kind":"string",
"min":1,
"max":300},
"min":2,
"max":5,
"optional":true},
"title":{"kind":"string",
"min":1,
"max":48,
"optional":true}},
"guide":"screen-flow-carousel {screens[{label} x2-5], images?, title?}: screen rail throws to the next screen and catches gently; neighbours recede. Labels are outside screen crops. images are supplied local screenshots, one per screen; omitted images use abstract brand geometry. One action per screen; allow time to read each label. 7-12 beats.",
"sample":{"type":"screen-flow-carousel",
"beats":9,
"title":"A flow that stays with you",
"screens":[{"label":"Collect ideas"},{"label":"Shape the story"},{"label":"Share your work"}]},
"validateMedia":function(s){return registryMediaProblems(s.images===undefined?[]:s.images);},
"validate":function(s){return [...this.validateMedia(s),...(s.images&&s.images.length!==s.screens.length?['images must match screens.length']:[])];},
"times":function(s,len){return {enter:Math.min(.42,len*.1),advance:Math.min(.8,len*.14),starts:spread(s.screens.length-1,len*.24,len*.72)};},
"sounds":function(s,len,cue,beat){const t=this.times(s,len,beat);t.starts.forEach(at=>{cue(at,'whoosh',.45);cue(at+t.advance,'tick',.55);});}},
"chart-story":{"fields":{"chart":{"kind":"enum",
"values":["bars","line","donut","progress"],
"optional":true},
"items":{"kind":"array",
"of":{"kind":"object",
"fields":{"label":{"kind":"string",
"min":1,
"max":20},
"value":{"kind":"number",
"min":0,
"max":1000000}}},
"min":2,
"max":5},
"unit":{"kind":"string",
"min":0,
"max":8,
"optional":true},
"title":{"kind":"string",
"min":1,
"max":48,
"optional":true},
"emphasize":{"kind":"number",
"min":1,
"max":5,
"optional":true,
"int":true}},
"guide":"chart-story {chart?: bars|line|donut|progress, items[{label,value} x2-5], unit?, title?, emphasize?}: chart builds, labels arrive, then one exact figure settles. emphasize is a 1-based item index, default last. Values are finite 0-1000000; donut requires a positive total. ONLY numbers supplied by the user; never invent proof. 7-10 beats.",
"sample":{"type":"chart-story",
"beats":8,
"chart":"bars",
"title":"Example data",
"unit":"%",
"items":[{"label":"Phase 1",
"value":12},{"label":"Phase 2",
"value":28},{"label":"Phase 3",
"value":45},{"label":"Phase 4",
"value":64}],
"emphasize":4},
"validate":function(s){const errors=[];if(s.emphasize!==undefined&&s.emphasize>s.items.length)errors.push('emphasize must refer to an existing item');if(s.chart==='donut'&&s.items.reduce((sum,item)=>sum+item.value,0)<=0)errors.push('donut values must have a positive total');return errors;},
// The upstream schedule with its accents on the film's beats. The chart starts to build on a half
// beat (`build`); the figure has settled on a half beat (`landed`), its roll begun as long before as it
// takes. Bars and progress rows are parts in a row: each is full on a half beat or a fraction of
// one after the one before. A line and a donut are one stroke, and a point sounds as the stroke
// passes it, where the data puts it. A scene shorter than the original runs it faster (`scale`).
"times":function chartStoryTimes(scene, len, beat) {
  const items = scene.items, n = items.length, mode = scene.chart ?? 'bars';
  const scale = Math.min(1, len / 3.3), max = Math.max(...items.map(item => item.value)) || 1;
  const build = nearBeat(.55 * scale, beat), rollDuration = .7 * scale;
  const landed = onBeat(build + 2.5 * scale, beat / 2, len - .05), callout = landed - rollDuration;
  let arrivals;
  if (mode === 'line') {
    const points = items.map((item, i) => [80 + 840 * i / (n - 1), 470 - 350 * item.value / max]);
    const lengths = [0];
    for (let i = 1; i < n; i++) lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
    arrivals = lengths.map(length => ({at: build + 1.5 * scale * length / lengths[n - 1], duration: .35 * scale}));
  } else if (mode === 'donut') {
    const total = items.reduce((sum, item) => sum + item.value, 0);let cumulative = 0;
    arrivals = items.map(item => {const share = item.value / total, at = build + 1.6 * scale * cumulative;cumulative += share;return {at, duration: 1.6 * scale * share};});
  } else {
    const duration = (mode === 'progress' ? .9 : .85) * scale, full = onBeat(build + duration, beat / 2), room = callout - .1 * scale - full;
    const stagger = [beat, beat / 2, beat / 4].find(step => (n - 1) * step <= room) ?? Math.max(0, room) / (n - 1);
    arrivals = items.map((_, i) => ({at: full + stagger * i - duration, duration}));
  }
  const settled = landed + .25 * scale;
  return {scale, enter: 0, enterDuration: .5 * scale, axis: .15 * scale, axisDuration: .5 * scale,
    build, buildDuration: 1.6 * scale, lineDuration: 1.5 * scale,
    labels: items.map((_, i) => build + (.3 + i * .12) * scale), labelDuration: .4 * scale,
    items: arrivals.map(item => ({at: item.at, duration: item.duration, end: item.at + item.duration})),
    area: callout - .25 * scale, areaDuration: .45 * scale,
    callout, calloutDuration: .45 * scale, rollDuration, landed,
    settled, driftEnd: Math.max(settled, len - .3)};
},
"sounds":function(s,len,cue,beat){const t=this.times(s,len,beat);cue(t.build,'whoosh',.4);t.items.forEach(item=>cue(item.end,'tick',.45));cue(t.landed,'chime',.65);}},
"testimonial-proof-card":{"fields":{"quote":{"kind":"string",
"min":1,
"max":180},
"name":{"kind":"string",
"min":1,
"max":32},
"role":{"kind":"string",
"min":1,
"max":48,
"optional":true},
"company":{"kind":"string",
"min":1,
"max":32,
"optional":true},
"emphasis":{"kind":"string",
"min":1,
"max":48,
"optional":true},
"image":{"kind":"string",
"min":1,
"max":300,
"optional":true}},
"guide":"testimonial-proof-card {quote, name, role?, company?, emphasis?, image?}: measured quote lines rise through masks; author appears as they land, then a drawn underline marks emphasis. emphasis must occur verbatim within quote. image is an optional local portrait. Use only an actual supplied quote and attribution; do not invent endorsements. Long quotes need more time or separate excerpts. 8-12 beats.",
"sample":{"type":"testimonial-proof-card",
"beats":10,
"quote":"Your own words belong here. Make the message unmistakable.",
"name":"Example author",
"role":"Demonstration only",
"emphasis":"message unmistakable"},
"validateMedia":function(s){return registryMediaProblems(s.image===undefined?[]:[s.image]);},
"validate":function(s){return [...this.validateMedia(s),...(s.emphasis&&!s.quote.includes(s.emphasis)?['emphasis must occur verbatim within quote']:[])];},
// The upstream schedule with its accents on the film's beats: the quote's lines start a quarter of a
// beat in, the byline has landed on a half beat (`landed`, begun its own length before) and the
// underline starts drawing half a beat before that; a scene shorter than the original runs it
// faster (`scale`).
"times":function(s,len,beat){
  const scale=Math.min(1,len/2.2),lines=beat/4,bylineDuration=.5*scale,drawDuration=.55*scale;
  const landed=onBeat(Math.max(1.8*scale,lines+1.65*scale),beat/2,len-.3*scale),draw=landed-beat/2;
  return {enter:.5*scale,lines,lineDuration:.6*scale,lastLine:lines+.72*scale,byline:landed-bylineDuration,bylineDuration,landed,draw,drawDuration,settled:draw+drawDuration+.08*scale};
},
"sounds":function(s,len,cue,beat){const t=this.times(s,len,beat);cue(t.lines,'whoosh',.4);cue(t.landed,'pop',.5);if(s.emphasis)cue(t.draw,'sparkle',.45);}},
"modal-morph":{"fields":{"title":{"kind":"string",
"min":1,
"max":48},
"body":{"kind":"string",
"min":1,
"max":160},
"cta":{"kind":"string",
"min":1,
"max":24},
"eyebrow":{"kind":"string",
"min":1,
"max":24,
"optional":true},
"register":{"kind":"enum",
"values":["calm","snappy"],
"optional":true}},
"guide":"modal-morph {title, body, cta, eyebrow?, register?: calm|snappy}: a compact card expands into a panel with persistent keyed content; child counter-scaling preserves text while the surface morphs. Body and action arrive in the last part of the expansion. This is one continuous shared-element move, not a second camera. 6-9 beats.",
"sample":{"type":"modal-morph",
"beats":8,
"eyebrow":"Your workspace",
"title":"Room for the whole idea",
"body":"Open a thought into a focused space, with context and the next step in view.",
"cta":"Explore the idea",
"register":"calm"},
// The card has become the panel on a beat (`ready`), about half way through; it starts to open its
// own length before.
"times":function(s,len,beat){const morph=Math.min(s.register==='snappy'?.6:.9,len*.24),ready=onBeat(len*.24+morph,beat,len*.7);return {enter:Math.min(.4,len*.1),expand:ready-morph,morph,ready};},
"sounds":function(s,len,cue,beat){const t=this.times(s,len,beat);cue(t.expand,'whoosh',.6);cue(t.ready,'pop',.7);}}
,"ride":{
// One ball rides through a row of real controls under one camera, never a cut.
// Grown from our proof ui-world, since removed (switch, jump, slider):
// here the stops are a list, the hops and the camera are worked out from it.
"signature":true,
"copyFields":["title"],
"fields":{
  "stops":{"kind":"array","min":2,"max":6,"of":{"kind":"object","fields":{
    "kind":{"kind":"enum","values":["switch","slider","button","check","stepper"]},
    "label":{"kind":"string","min":1,"max":18},
    "value":{"kind":"number","int":true,"min":1,"max":100,"optional":true}}}},
  "title":{"kind":"string","min":1,"max":40,"optional":true}
},
"guide":"ride {stops[{kind, label, value?} x2-6], title?}: ONE white ball rides through real controls in one continuous camera move, never a cut: it drops in, becomes the thumb of a switch and flips it, hops to a slider and drags it to its value with a counting bubble, lands on a button and presses it, ticks a checkbox, bounces a stepper up to its number, then the camera pulls back and every control is seen in its new state under the title. kind is switch | slider | button | check | stepper; label is the control's own short name (\"Focus mode\", \"Brightness\", \"Start\"); value is the slider's target out of 100 (default 80) or the stepper's count 1-9 (default 3). Every landing is on a beat when the scene has the beats (with fewer it still plays, squeezed and off the beat, and fit says how many it needs): give it stops + the units of its actions + 3 (a slider is 2, a stepper of 9 is 5, of 7-8 is 4, of 5-6 is 3, of 3-4 is 2, anything else 1; three stops with one slider need 3+4+3 = 10 beats). For a product's settings, a setup in a few taps, \"it is this easy\". 8-24 beats.",
"sample":{"type":"ride","beats":12,"title":"Set up in three taps",
  "stops":[{"kind":"switch","label":"Focus mode"},{"kind":"slider","label":"Brightness","value":80},{"kind":"button","label":"Start"}]},
"units":function units(stop){
      if(stop.kind==='slider')return 2;
      if(stop.kind==='stepper')return Math.max(1,Math.ceil((stop.value??3)/2));
      return 1;
    },
"needs":function needs(s){return s.stops.length+s.stops.reduce((sum,stop)=>sum+this.units(stop),0)+3;},
"validate":function validate(s){
      const errors=[];
      if(!Array.isArray(s?.stops)||s.stops.length<2||s.stops.length>6)return ['stops must contain 2 to 6 controls'];
      s.stops.forEach((stop,i)=>{
        if(stop.kind==='stepper'&&stop.value!==undefined&&stop.value>9)errors.push(`stops[${i}].value: a stepper counts to 9 at most`);
        if(stop.value!==undefined&&!['slider','stepper'].includes(stop.kind))errors.push(`stops[${i}].value is for a slider or a stepper, not a ${stop.kind}`);
      });
      return errors;
    },
// A ride with too few beats still plays, squeezed and off the beat: fit says so.
"note":function note(s){
      const needs=this.needs(s);
      return Number.isFinite(s.beats)&&s.beats<needs?`these stops need ${needs} beats for every landing to fall on a beat (stops + the units of their actions + 3); with ${s.beats} the ride is squeezed and off the beat`:null;
    },
// Every time of the scene, from the list of stops alone. `grid` is one musical
// beat when the scene has enough of them, so landings fall on the beat; spare
// time goes to the closing view, where the title is read.
"times":function times(s,len,beat){
      const needs=this.needs(s),onBeat=Number.isFinite(beat)&&beat>0&&len/beat>=needs-1e-6;
      const grid=onBeat?beat:len/needs,hop=Math.min(grid*.82,.62);
      let cursor=0;
      const stops=s.stops.map((stop,i)=>{
        const land=cursor+grid,span=this.units(stop)*grid,end=land+span;
        const value=stop.kind==='slider'?stop.value??80:stop.kind==='stepper'?stop.value??3:1;
        const act={from:land+Math.min(.16,grid*.2),to:end-Math.min(.14,grid*.18)};
        if(stop.kind==='switch')act.to=Math.min(act.to,act.from+.42);
        if(stop.kind==='button'||stop.kind==='check'){act.from=land;act.to=land+Math.min(.3,grid*.5);}
        // A stepper counts on equal steps: the first is the landing itself.
        const steps=stop.kind==='stepper'?Array.from({length:value},(_,k)=>land+k*span/value):[];
        cursor=end;
        return {index:i,kind:stop.kind,value,leave:land-hop,land,act,steps,end};
      });
      const overview=cursor+Math.min(.12,grid*.15),settle=Math.min(overview+Math.max(.7,Math.min(1.1,grid*1.4)),len);
      return {grid,hop,onBeat,stops,overview,settle,beat};
    },
"sounds":function sounds(s,len,cue,beat){
      const t=this.times(s,len,beat);
      t.stops.forEach((stop,i)=>{
        if(i)cue(stop.leave,'whoosh',.35);
        if(stop.kind==='button')cue(stop.land,'click',.9);
        else if(stop.kind==='check'){cue(stop.land,'pop',.6);cue(stop.act.to,'ping',.7);}
        else if(stop.kind==='stepper')stop.steps.forEach((at,k)=>cue(at,k===stop.steps.length-1?'ping':'tick',k===stop.steps.length-1?.7:.6));
        else if(stop.kind==='switch'){cue(stop.land,'pop',.55);cue(stop.act.to,'click',.8);}
        else{
          cue(stop.land,'pop',.55);
          // The thumb eases out: a tick as it passes each quarter of its way.
          for(let k=1;k<4;k++)cue(stop.act.from+(stop.act.to-stop.act.from)*(1-Math.sqrt(1-k/4)),'tick',.45);
          cue(stop.act.to,'ping',.7);
        }
      });
      cue(t.overview,'whoosh',.5);
      cue(t.settle,'chime',.8);
    }}
,"lens-wall":{
"opener":true,
// An endless wall of the film's pictures and videos under a lens, crossed by a
// camera on one of a few paths. The wall is the shared component
// components/lens-wall (lens-wall/wall.mjs here).
"signature":true,
"fields":{
  "images":{"kind":"array","of":{"kind":"string","min":1,"max":300},"min":1,"max":24,"optional":true},
  "videos":{"kind":"array","of":{"kind":"string","min":1,"max":300},"min":1,"max":7,"optional":true},
  "path":{"kind":"enum","values":["drift","orbit","wave","eight","zigzag"],"optional":true},
  "tiles":{"kind":"enum","values":["portrait","square","landscape"],"optional":true}
},
"guide":"lens-wall {images?[1-24], videos?[1-7], path?, tiles?}: an endless wall of pictures and videos under a lens: whatever is in the centre is three times larger and the rest curve away like the side of a sphere, while the camera crosses the wall and the videos play in their tiles. The wall has seven example videos of its own (a neon street, an arcade, old screens, a city, a disco ball, a dance) and plays them when the scene names no files. images and videos: the user's own files take the examples' places one by one, so three of theirs play among four examples and seven or more leave none; give every file the user has for it. path: how the camera moves, drift (a straight glide, default) | orbit (a circle) | wave (a glide that sways) | eight (a figure of eight) | zigzag. tiles: portrait (default) | square | landscape, the shape every file is cropped to. No words: put the line before or after it. Use for a gallery, a portfolio, a trip, \"everything you made this year\". 4-12 beats.",
"sample":{"type":"lens-wall","beats":8,"path":"orbit"},
"previewVariants":["path","tiles"],
// The wall's own example videos at their public address, the same list as the
// shared component's EXAMPLES and PUBLIC. A wall has seven places: the film's
// files take them one by one, the examples keep the rest, and seven files of
// the film's leave no example.
"places":7,
"examples":["a1.mp4","a2.mp4","a3.mp4","a4.mp4","a5.mp4","a6.mp4","a7.mp4"],
"public":"https://motion-fab-share.b-cdn.net/components/lens-wall",
"own":function own(path){return typeof path==='string'&&path.startsWith(this.public+'/')&&this.examples.includes(path.slice(this.public.length+1));},
// The scene as it is played: its videos followed by the examples that have a
// place left. film.json never holds them.
"filled":function filled(s){
      const mine=(Array.isArray(s.images)?s.images.length:0)+(Array.isArray(s.videos)?s.videos.length:0);
      const examples=this.examples.slice(0,Math.max(0,this.places-mine)).map(file=>`${this.public}/${file}`);
      return examples.length?{...s,videos:[...(s.videos??[]),...examples]}:s;
    },
"validateMedia":function(s){
      const videos=s.videos===undefined?[]:s.videos;
      return [...registryMediaProblems(s.images===undefined?[]:s.images),
        ...(Array.isArray(videos)?videos.flatMap((path,i)=>this.own(path)?[]:videoPathProblems(path,`video path ${i+1}`)):['videos must be a list of project-relative paths'])];
    },
"validate":function validate(s){
      const errors=[...this.validateMedia(s)];
      for(const [field,pattern,kinds] of [['images',/\.(jpe?g|png|webp|avif|gif|svg)$/i,'a picture (jpg, png, webp, avif, gif, svg)'],['videos',/\.(mp4|mov|m4v|webm)$/i,'a video (mp4, mov, m4v, webm)']]){
        (Array.isArray(s[field])?s[field]:[]).forEach((path,i)=>{if(typeof path==='string'&&!pattern.test(path.split(/[?#]/,1)[0]))errors.push(`${field}[${i}] must be ${kinds}`);});
      }
      return errors;
    },
"sounds":function sounds(s,len,cue){cue(Math.min(.08,len*.02),'whoosh',.35);}}
,"laptop3d":{
"opener":true,
// A real laptop, a model from a file (SOURCE.json): it lies closed under a
// camera that looks down at it, a hand lifts its lid, and the camera pulls
// back to show the screen and the keyboard. The screen plays the film's
// picture or video. The hand is a clip of ours with a matte, laid over the
// picture; the lid follows the angles read from that clip, frame by frame.
"signature":true,
"fields":{
  "image":{"kind":"string","min":1,"max":300,"optional":true},
  "video":{"kind":"string","min":1,"max":300,"optional":true},
  "draw":{"kind":"string","min":5,"max":300,"optional":true},
  "hand":{"kind":"bool","optional":true},
  "desk":{"kind":"object","optional":true,"fields":{
    "file":{"kind":"string","min":1,"max":22,"optional":true},
    "browser":{"kind":"enum","values":["safari","chrome"],"optional":true},
    "beside":{"kind":"array","min":0,"max":3,"optional":true,"of":{"kind":"object","fields":{"name":{"kind":"string","min":1,"max":16},"kind":{"kind":"enum","values":DESK_KINDS}}}},
    "apps":{"kind":"array","min":3,"max":9,"optional":true,"of":{"kind":"enum","values":DOCK_APPS}},
    "clock":{"kind":"string","min":3,"max":5,"optional":true}}},
  ...deviceFields(["hold","into"])
},
"guide":"laptop3d {image?, video?, draw?, desk?, hand?, exit?, dock?, apps?, open?, tile?, stands?, comesTo?, full?}: a real 3D laptop (a space-grey MacBook) lies closed, seen from above; a real hand reaches in, takes the lid by its front edge and lifts it, the screen under it already on, and the camera pulls back and down to show the screen and the keyboard, then drifts. image or video (one of them): what the screen shows, cropped to the screen's 16:10; a video plays on the screen by the film's clock. draw in their place: a module of yours that draws the screen, 1280 x 800 (see `draw`). Without any of them the screen shows a soft wallpaper in the look's colours. hand: false and the lid rises by itself; the hand is in 16:9 films only, in other formats the lid always rises by itself. exit: how it ends. \"hold\" (default): the camera drifts by the open laptop. "+DEVICE_GUIDE+" When the next scene is doc-open or browser-open (and the laptop has no image, video or draw), the screen shows that scene's desktop by itself and the picture goes into it, for the file or the browser to be opened there. desk: {file} without such a scene: the screen just shows a desktop with that file on it. No words: put the line before or after it. Use to show a site, a web app, a dashboard or a recording of the product at work on a laptop. 6-12 beats.",
"sample":{"type":"laptop3d","beats":8},
// The model and the hand's clips at their public address, as every file a
// component needs beyond its code.
"public":"https://motion-fab-share.b-cdn.net/components/laptop3d",
"model":"macbook.glb",
// The lid's way up: its angle in every frame of the hand's clip (30 a second),
// read from the clip itself, and how far it stands when the hand lets go.
"lift":{"fps":30,"held":70,"angles":[0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1.85, 3.33, 5.33, 10.37, 16.66, 18.58, 20.06, 31.52, 45.84, 49.49, 54.65, 59.84, 64.51, 66.17, 68.74, 70.0, 70.0, 70.0, 70.0, 70.0, 70.0, 70.0, 70.0, 70.0, 70.0, 70.0, 70.0, 70.0, 70.0, 70.0, 70.0, 70.0]},
// The hand, per format: a clip whose left half is the colour and whose right
// half is the matte, and where it lies in a frame of that format.
"hands":{"16:9":{"file":"hand-16x9-3.mp4","frames":49,"frame":[1920, 1080],"crop":[794, 124, 544, 956]}},
"handFor":function handFor(s,aspect){return s.hand===false?null:(this.hands[aspect]??null);},
"own":function own(path){return typeof path==='string'&&Object.values(this.hands).some(hand=>path===`${this.public}/${hand.file}`);},
// The scene as it is played: the hand's clip after the screen's own video.
// film.json never holds it.
"filled":function filled(s,aspect){
      const hand=this.handFor(s,aspect);
      return hand?{...s,videos:[...(typeof s.video==='string'?[s.video]:[]),`${this.public}/${hand.file}`]}:s;
    },
// Every time of the scene in its own clock, for the picture and for its
// sounds: the lid's first move, the moment the screen is seen, the hand's leaving and the
// camera's way back. The hand's clip plays by the film's clock, which a scene's
// own may outrun (`speed`), so the clip's moments are carried into it.
"times":function times(s,len,speed=1,beat=0){
      const {fps,angles,held}=this.lift;
      const open=angles.findIndex(angle=>angle>0)/fps*speed,up=angles.findIndex(angle=>angle>=held)/fps*speed,clip=angles.length/fps*speed;
      const travel=Math.min(1.6,Math.max(.9,(len-clip)*.5));
      // The camera starts the moment the hand lets go of the lid and begins to leave.
      const leave=up+.25;
      const full=Math.min(len,Number.isFinite(s.full)&&beat>0?s.full*beat:len-.05),settle=Math.min(len,leave+travel);
      return {go:Math.max(Math.min(settle,full-.7),full-1.3),full,open,seen:up-.1,release:up+.25,finish:up+1.15,clip,leave,travel,settle};
    },
"validateMedia":function(s){
      return [...screenPaths(s),...(Array.isArray(s.videos)?s.videos.flatMap((path,i)=>this.own(path)||path===s.video?[]:[`videos[${i}]: the scene takes one video, in video`]):[])];
    },
// Where it strikes (compiler/strike.cjs), measured on its frames.
"strike":function strike(s){return s.exit==='into'?{by:'full',edge:'end',at:(scene,len,beat)=>this.times(scene,len,1,beat).full}:null;},
"validate":function validate(s){return [...this.validateMedia(s),...screenProblems(s),...deviceProblems(s),...(s.desk&&(s.image||s.video||s.draw||s.dock)?['desk: the screen shows a desktop; give no image, video, draw or dock']:[])];},
"pair":function pair(s,next){return deskPair(s,next)??devicePair(s,next);},
"note":deviceNote,
"groundOf":deviceGround,
"still":deviceStill,
"sounds":function sounds(s,len,cue,beat,speed){const t=this.times(s,len,speed,beat);cue(t.open,'whoosh',.4);cue(t.seen,'chime',.45);if(s.exit==='into')cue(t.go,'whoosh',.35);}}
,"phone3d":{
"opener":true,
// A real phone, a model from a file (SOURCE.json): it lies on its side on a dark table, a hand takes it, turns it upright
// and holds it to the viewer with the film's pictures, video, drawing or a home screen from which an app opens; then both go down out of the frame. With
// nobody seen (`hand` false, several pictures, the dot screen) it turns round from its back instead; up to three of them.
"signature":true,
"fields":{
  "images":{"kind":"array","min":1,"max":3,"optional":true,"of":{"kind":"string","min":1,"max":300}},
  "image":{"kind":"string","min":1,"max":300,"optional":true},
  "video":{"kind":"string","min":1,"max":300,"optional":true},
  "draw":{"kind":"string","min":5,"max":300,"optional":true},
  "hand":{"kind":"bool","optional":true},
  "caption":{"kind":"string","min":1,"max":36,"optional":true},
  "finish":{"kind":"enum","values":["silver","graphite","orange","blue"],"optional":true},
  "land":{"kind":"number","min":1,"max":8,"optional":true},
  "halftone":{"kind":"bool","optional":true},
  "exit":{"kind":"enum","values":["away","hold","into"],"optional":true},
  "full":{"kind":"number","min":1,"max":32,"optional":true},
  "menu":{"kind":"bool","optional":true},
  "apps":{"kind":"array","min":1,"max":20,"optional":true,"of":{"kind":"enum","values":DOCK_APPS}},
  "icon":{"kind":"enum","values":DOCK_APPS,"optional":true},
  "tile":{"kind":"enum","values":["glass","full"],"optional":true},
  "tap":{"kind":"number","min":1,"max":14,"optional":true}
},
"guide":"phone3d {images?, image?, video?, draw?, hand?, caption?, finish?, land?, exit?, full?, menu?, icon?, apps?, tile?, tap?, halftone?}: a real 3D phone (an iPhone 17 Pro) lies on its side on a dark table, seen straight from above; a woman's hand comes in from the bottom right, takes it, turns it upright and holds it to the viewer; at the end the hand takes it down out of the frame. Its screen, on from the first frame, is tall, 9:19.5. image, video or draw (one of them): what it shows, cropped to the screen; a video plays by the film's clock; draw is a module of yours that draws the screen, 662 x 1436 (see `draw`). Without any of them the screen shows a soft wallpaper in the look's colours. hand: false, or a scene shorter than 5 beats, and nobody is seen: the phone is seen from its back first, near its cameras, turns round as the camera pulls away and faces the viewer, then sways a little. images = 1 to 3 pictures in place of one, a phone for each: with two or three there is no hand, and they come out from behind the first as it faces the viewer. caption = a line over the phone, up to 36 characters. finish: \"silver\" (default), \"graphite\", \"orange\" or \"blue\", best seen without the hand. land: the beat from the scene's start it stands upright on, facing the viewer (any number, such as a hit of the music; by default a beat about two seconds in). exit: how it ends. \"away\" (default with the hand): it goes down out of the frame, with the hand that holds it. \"hold\" (default without the hand): it stays. \"into\": the picture goes into the screen until the screen is the whole frame, and the next scene begins there: the same picture or video as footage, or what the app does next. full, with \"into\": the beat from the scene's start the screen is the whole frame on (any number; by default as the scene ends). menu: true: the screen is the phone's home screen, all drawn in vectors, with no names: rows of app icons, two widgets, a dock, and one app large in the middle, the film's own. Once the phone stands upright the thumb of the hand reaches over and taps that app (without the hand a spot of light does), and it is the way out: the picture goes into its icon, through a ring of its light, to black, and the scene after it is what the app shows (exit \"into\", the default with menu). With a video or a draw module the app opens on the phone instead and shows it, and exit is \"away\" by default. image, with menu, is the middle app's icon: the user's logo or app icon, or an SVG you draw (a vector stays sharp as the picture goes into it); tile: \"glass\" (default) stands it in a tile of dark glass, \"full\" fills the tile, for a finished app icon. icon: one of the kit's own in its place. apps: the other icons, in order, filled up with more; icon and apps are named of "+DOCK_APPS.join(", ")+". tap: the beat the app is touched on (by default a beat after it stands upright). With \"into\" there is one phone and no caption. halftone: true prints it as a one-colour dot screen, without the hand. Use for a mobile app, a chat, a reel or a site on a phone, upright pictures above all. 4-8 beats without the hand, with it 6-10 beats.",
"sample":{"type":"phone3d","beats":8},
// The model and the hand's take at their public address, as every file a component needs beyond its code.
"public":"https://motion-fab-share.b-cdn.net/components/phone3d",
"model":"iphone.glb",
// The hand: a take kept as frames on a sheet with their matte, cells of one size (`cell`) each with its own place on the
// take's picture (`plate`, `at`), the middle and the width of the phone's screen there (`screen`), how the phone lies in
// every frame against where it ends (`moves`: to the right, down, turned, larger), and the frame it is upright from
// (`settled`). `tap`: a second take that begins and ends on the first one's last frame, the thumb touching the middle of
// the screen (`touch`) and going back; its cells stand on one place.
"take":{"file":"hand.webp","frames":63,"settled":56,"cols":7,"rows":9,"cell":[1030,719],"plate":[1920,1080],"screen":[958.75,480.07,313.09],"at":[[1308,361],[1203,361],[1146,361],[1107,361],[1071,361],[1035,361],[1009,361],[986,361],[966,361],[942,361],[937,361],[933,361],[925,361],[890,361],[890,361],[890,361],[890,361],[890,361],[890,361],[890,361],[890,361],[890,361],[890,361],[890,361],[890,361],[890,361],[890,361],[890,361],[890,361],[890,361],[892,361],[888,361],[883,361],[873,361],[867,361],[853,361],[815,361],[804,361],[793,361],[725,361],[715,361],[704,361],[700,361],[696,361],[692,361],[692,361],[692,361],[692,361],[692,361],[693,361],[694,361],[698,361],[701,361],[702,361],[704,361],[706,361],[708,361],[709,361],[709,361],[708,361],[709,361],[708,361],[707,361]],"moves":[[-78.67,96.18,-1.2635,0.925],[-78.68,96.19,-1.2636,0.925],[-78.68,96.2,-1.2636,0.9249],[-78.68,96.22,-1.2636,0.9251],[-78.68,96.22,-1.2636,0.9253],[-78.68,96.18,-1.2636,0.9255],[-78.69,96.14,-1.2637,0.9256],[-78.7,96.12,-1.2637,0.9257],[-78.71,96.13,-1.2637,0.9259],[-78.69,96.14,-1.2637,0.926],[-78.67,96.15,-1.2638,0.926],[-78.67,96.15,-1.2639,0.9259],[-78.66,96.14,-1.264,0.9258],[-78.65,96.15,-1.264,0.9259],[-78.63,96.17,-1.2639,0.9261],[-78.64,96.17,-1.2639,0.9263],[-78.68,96.09,-1.264,0.9261],[-78.77,95.88,-1.2644,0.926],[-78.88,95.56,-1.2651,0.9259],[-79.0,95.23,-1.2658,0.926],[-79.09,95.07,-1.2663,0.926],[-79.13,95.09,-1.2669,0.9261],[-79.15,95.22,-1.2677,0.9264],[-79.09,95.34,-1.2676,0.9265],[-78.97,95.38,-1.2655,0.9263],[-78.77,95.26,-1.2608,0.9263],[-78.36,94.79,-1.2511,0.927],[-77.57,93.76,-1.2332,0.9289],[-76.45,92.18,-1.2064,0.9327],[-75.57,90.67,-1.1823,0.9365],[-74.71,88.91,-1.1574,0.9399],[-72.97,85.74,-1.1155,0.9441],[-69.83,80.62,-1.0503,0.9511],[-66.37,75.5,-0.9864,0.9593],[-62.9,71.05,-0.9303,0.9662],[-59.18,67.14,-0.8761,0.9692],[-54.08,62.13,-0.8003,0.9699],[-47.89,55.79,-0.7043,0.9725],[-40.99,48.12,-0.5945,0.9807],[-35.71,41.45,-0.5108,0.9896],[-31.85,36.16,-0.4535,0.9932],[-27.38,30.65,-0.3926,0.9929],[-21.19,23.8,-0.3089,0.9931],[-15.64,17.87,-0.2334,0.9965],[-12.01,14.07,-0.1846,0.9995],[-9.25,11.19,-0.1473,1.0003],[-6.83,8.35,-0.1096,1.0002],[-4.88,5.77,-0.0755,1.0008],[-3.28,3.65,-0.0474,1.0019],[-2.09,2.41,-0.0301,1.0023],[-1.11,1.58,-0.0187,1.0021],[-0.42,0.93,-0.0108,1.0019],[0.0,0.37,-0.0047,1.0015],[0.06,0.07,-0.0015,1.0007],[0.02,-0.01,-0.0004,1.0002],[0.0,-0.0,-0.0001,1.0],[0.0,0.0,0.0,1.0],[0.0,0.0,0.0,1.0],[0.0,0.0,0.0,1.0],[0.0,0.0,0.0,1.0],[0.0,0.0,0.0,1.0],[0.0,0.0,0.0,1.0],[0.0,0.0,0.0,1.0]],
"tap":{"file":"tap.webp","frames":57,"touch":25,"cols":7,"rows":9,"cell":[756,704],"at":[[701,376]],"moves":[[-0.0,0.0,0.0,1],[-0.02,0.02,0.0,1],[-0.06,0.07,0.0001,1],[-0.13,0.13,0.0005,1],[-0.3,0.06,0.001,1],[-0.75,-0.12,-0.0004,1],[-1.26,-0.18,-0.0038,1],[-1.56,-0.16,-0.0072,1],[-1.8,-0.27,-0.0101,1],[-2.0,-0.78,-0.0121,1],[-2.13,-1.5,-0.011,1],[-2.29,-1.92,-0.0071,1],[-2.51,-1.95,-0.0026,1],[-2.77,-1.82,0.0006,1],[-3.15,-1.46,0.0018,1],[-3.53,-0.9,0.0015,1],[-3.43,-0.53,0.0016,1],[-2.96,-0.39,0.0028,1],[-2.65,-0.27,0.0044,1],[-2.08,-0.16,0.0067,1],[-0.98,-0.06,0.0107,1],[0.11,-0.06,0.0151,1],[1.03,-0.2,0.019,1],[1.58,-0.34,0.0217,1],[1.58,-0.32,0.0222,1],[1.25,-0.13,0.0212,1],[0.65,0.24,0.02,1],[0.1,0.63,0.0192,1],[0.04,0.76,0.0187,1],[0.2,0.67,0.0175,1],[0.14,0.6,0.0159,1],[-0.31,0.48,0.0132,1],[-1.46,0.25,0.0073,1],[-3.49,0.29,-0.0032,1],[-5.8,0.69,-0.0153,1],[-7.2,0.99,-0.0222,1],[-7.66,1.09,-0.0243,1],[-7.81,1.19,-0.0256,1],[-7.61,1.19,-0.0252,1],[-7.03,1.07,-0.0226,1],[-6.56,1.0,-0.0197,1],[-6.28,1.02,-0.0177,1],[-6.08,1.05,-0.0161,1],[-5.81,1.02,-0.0139,1],[-5.41,0.95,-0.0109,1],[-5.13,0.93,-0.0088,1],[-5.01,0.96,-0.0078,1],[-4.92,0.98,-0.0072,1],[-4.58,0.95,-0.0068,1],[-3.92,0.87,-0.006,1],[-3.41,0.76,-0.0047,1],[-3.0,0.67,-0.0037,1],[-2.17,0.53,-0.0029,1],[-1.27,0.31,-0.0017,1],[-0.62,0.14,-0.0006,1],[-0.17,0.04,-0.0001,1],[-0.0,0.0,-0.0,1]]}},
// How many phones there are: one for each picture of the list.
"count":function count(s){return Math.max(1,Math.min(3,Array.isArray(s.images)?s.images.length:1));},
"handFor":function handFor(s){return s.hand!==false&&!s.halftone&&this.count(s)===1&&!(s.beats<5)?this.take:null;},
"exitFor":function exitFor(s){return s.exit??(this.menuFor(s)&&!s.video&&!s.draw?'into':this.handFor(s)?'away':'hold');},
// The home screen on its screen: asked for, or said by its apps.
"menuFor":function menuFor(s){return (s.menu??(s.apps!==undefined||s.icon!==undefined||s.tap!==undefined))?true:null;},
// It faces the viewer on a beat (`land`): the hand comes at `start` and has turned it upright by then, or it has turned
// round by itself; the other phones come out round that moment. Then it leaves until the scene ends (`leave`), or the
// picture goes into the screen until the scene ends or the film's own beat.
"times":function times(s,len,beat){
      const hand=this.handFor(s),exit=this.exitFor(s),into=exit==='into',menu=this.menuFor(s);
      const b=beat>0?beat:len/5,full=Math.min(len,Number.isFinite(s.full)?s.full*b:len-Math.min(.06,b*.1));
      const leaves=Math.min(len*.3,b*Math.max(1,Math.round(.85/b))),leave=exit==='away'?len-leaves:len,until=into?full-.4:exit==='away'?leave:len*.85;
      const [want,least]=hand?menu?[1.6,1.4]:[2.1,1.5]:[1.5,.9],through=menu&&into&&!s.video&&!s.draw,by=menu?Math.max(until*.5,until-(hand?1.6:1.1)):until;
      const land=Number.isFinite(s.land)?Math.min(s.land*b,by-.1):onBeat(Math.min(want,by*(menu?1:.7),Math.max(least,until*.6)),beat,by*(menu?1:.8));
      const last=into?full:until,rest=into?through?hand?1.4:1.2:1:hand?.9:.6,lead=hand?.85:.5;
      const tap=Math.max(Math.min(land+.3,last-.45),Number.isFinite(s.tap)?Math.min(s.tap*b,last-.45):onBeat(Math.max(Math.min(land+lead,last-rest),through?last-rest:0),beat/2,last-rest*.7)),opened=Math.min(tap+.6,into?full-.35:until);
      const come=b*Math.max(1,Math.round(2/b)),start=!hand?0:come<land?land-come:land*.06,spread=Math.max(0,land-.42);
      return {start,land,spread,spreadFor:Math.min(.85,Math.max(.4,len-spread-.1)),leave,gone:leave+leaves,go:Math.max(through?tap+(hand?.2:.06):menu?opened-.15:land-.04,full-1.25),full,tap,opened};
    },
"videoFrom":function videoFrom(s,len,beat){return this.menuFor(s)?this.times(s,len,beat).tap:0;},
"validateMedia":function(s){return [...screenPaths(s),...(s.images===undefined?[]:registryMediaProblems(s.images))];},
// Where it strikes (compiler/strike.cjs), measured on its frames.
"strike":function strike(s){return this.exitFor(s)==='into'?{by:'full',edge:'end',at:(scene,len,beat)=>this.times(scene,len,beat).full}:{by:'land',at:(scene,len,beat)=>this.times(scene,len,beat).land};},
"validate":function validate(s){
      const errors=[...this.validateMedia(s),...screenProblems(this.menuFor(s)?{...s,image:undefined}:s),...menuProblems(s,this.menuFor(s),this.exitFor(s)==='into')],hand=this.handFor(s);
      if(s.images!==undefined&&(s.image!==undefined||s.video!==undefined||s.draw!==undefined||this.menuFor(s)))errors.push('images: one phone for each picture; give them, or one image, video, draw or menu');
      if(s.hand===true&&!hand)errors.push('hand: it holds one phone in a scene of 5 beats or more; give one picture and no halftone');
      if(this.exitFor(s)==='into'&&this.count(s)>1)errors.push('exit "into": one phone; give one picture');
      if(this.exitFor(s)==='into'&&s.caption!==undefined)errors.push('exit "into": the picture goes into the screen; give no caption');
      if(s.halftone&&this.exitFor(s)==='into')errors.push('halftone: not with exit "into"');
      if(Number.isFinite(s.beats)&&(s.beats<3||s.beats>14))errors.push('beats: 3 to 14');
      if(Number.isFinite(s.land)&&Number.isFinite(s.beats)&&s.land>s.beats-1)errors.push(`land: ${s.land}; at least a beat before the scene's end (${s.beats} beats)`);
      if(this.menuFor(s)&&Number.isFinite(s.beats)&&s.beats<6)errors.push('menu: 6 beats or more');
      if(Number.isFinite(s.tap)&&Number.isFinite(s.land)&&s.tap<s.land)errors.push(`tap: ${s.tap}; once it stands upright (land: ${s.land})`);
      if(Number.isFinite(s.tap)&&Number.isFinite(s.beats)&&s.tap>s.beats-1.5)errors.push(`tap: ${s.tap}; at least a beat and a half before the scene's end (${s.beats} beats)`);
      if(Number.isFinite(s.land)&&Number.isFinite(s.full)&&s.full<s.land+.5)errors.push(`full: ${s.full}; at least half a beat after land (${s.land})`);
      return errors;
    },
"still":function still(s){return this.exitFor(s)==='into';},
"sounds":function sounds(s,len,cue,beat){const t=this.times(s,len,beat),exit=this.exitFor(s);cue(t.start,'whoosh',.35);cue(t.land,'pop',.4);if(this.menuFor(s)){cue(t.tap,'click',.55);cue(t.tap+.08,'whoosh',.3);}if(exit==='into')cue(t.go,'whoosh',.35);if(exit==='away')cue(t.leave,'whoosh',.35);}}
,"ipad3d":{
"opener":true,
// A real tablet, a model from a file (SOURCE.json): a hand brings it in
// from the right, lays it on a dark table and leaves, its screen plays the
// film's picture or video, and the hand comes back and takes it away.
"signature":true,
"fields":{
  "image":{"kind":"string","min":1,"max":300,"optional":true},
  "video":{"kind":"string","min":1,"max":300,"optional":true},
  "draw":{"kind":"string","min":5,"max":300,"optional":true},
  "held":{"kind":"enum","values":["landscape","portrait"],"optional":true},
  "hand":{"kind":"bool","optional":true},
  "land":{"kind":"number","min":1,"max":8,"optional":true},
  ...deviceFields(["away","hold","into"])
},
"guide":"ipad3d {image?, video?, draw?, held?, hand?, land?, exit?, dock?, apps?, open?, tile?, stands?, comesTo?, full?}: a real 3D tablet (a space-grey iPad mini), seen straight from above: a woman's hand brings it in from the right, lays it on a dark table, lets go and leaves; its screen is on from the first frame and shows the film's picture or video while it is carried in, laid down and taken away; at the end the hand comes back, picks the tablet up and takes it away to the right. image or video (one of them): what the screen shows, cropped to the screen's 3:2; a video plays on the screen by the film's clock. draw in their place: a module of yours that draws the screen, 1440 x 953 lying and 953 x 1440 upright (see `draw`). Without any of them the screen shows a soft wallpaper in the look's colours. held: \"landscape\" or \"portrait\", which way the tablet lies: give the way the picture or the video was made; without it landscape in a 16:9 film and portrait in a square or 9:16 one. hand: false and nobody is seen: the tablet slides in and out by itself. land: the beat from the scene's start it is laid down on (any number, such as a hit of the music; by default a beat about a second and a half in). exit: how it ends. \"away\" (default): the table is empty at the end, never the film's last scene. \"hold\": the tablet stays on the table. "+DEVICE_GUIDE+" No words: put the line before or after it. Use to show an app, a site, a drawing or a recording of the product at work on a tablet. 10-18 beats; with exit \"into\" 4-12.",
"sample":{"type":"ipad3d","beats":12},
// The model at its public address, as every file a component needs beyond its code.
"public":"https://motion-fab-share.b-cdn.net/components/ipad3d",
"model":"ipad-mini.glb",
"heldFor":function heldFor(s,ratio){return s.held??(ratio>1.2?'landscape':'portrait');},
// The hand, by the way the tablet lies: a take kept as frames on a sheet with
// their matte (`crop`: the frame's place on the take's picture, `screen`: the
// middle and the width of the tablet's screen on it), how the tablet lies in
// every frame against where it ends (`moves`: to the right, down, turned,
// larger), and the frame from which it lies still (`settled`).
"hands":{"landscape":{"file":"hand-landscape.webp","frames":71,"settled":54,"cols":6,"rows":12,"crop":[989,367,931,552],"screen":[700.5,539.72,781.5],"moves":[[-0.52,-5.89,-0.0011,1.0121],[-0.6,-5.95,-0.0016,1.012],[-0.67,-6.0,-0.0023,1.0119],[-0.62,-5.97,-0.003,1.0116],[-0.06,-5.74,-0.0041,1.0105],[1.01,-5.43,-0.0058,1.0087],[2.29,-5.23,-0.0076,1.0063],[3.31,-5.27,-0.0095,1.0044],[4.1,-5.67,-0.0111,1.0034],[4.41,-6.28,-0.0124,1.0034],[4.26,-6.9,-0.0138,1.0035],[3.78,-7.29,-0.0148,1.0037],[3.05,-7.64,-0.0157,1.0037],[2.23,-7.86,-0.0161,1.0036],[1.37,-8.05,-0.0165,1.0034],[0.49,-8.32,-0.0176,1.0033],[-0.56,-8.86,-0.0203,1.0034],[-1.23,-9.42,-0.0231,1.0035],[-1.76,-10.04,-0.0258,1.0036],[-2.17,-10.6,-0.0279,1.0036],[-2.41,-10.86,-0.0288,1.0037],[-2.39,-10.39,-0.0275,1.0036],[-2.28,-9.53,-0.025,1.0036],[-2.22,-8.75,-0.0227,1.0034],[-2.23,-8.1,-0.0207,1.0033],[-2.31,-7.52,-0.019,1.0032],[-2.42,-6.97,-0.0173,1.0031],[-2.5,-6.8,-0.0169,1.003],[-2.58,-6.96,-0.0175,1.003],[-2.69,-7.41,-0.019,1.003],[-2.85,-8.07,-0.0212,1.003],[-3.12,-9.19,-0.0246,1.0029],[-3.31,-9.89,-0.0267,1.0029],[-3.42,-10.12,-0.0275,1.003],[-3.5,-10.14,-0.0276,1.003],[-3.58,-9.99,-0.0275,1.003],[-3.62,-9.54,-0.0267,1.003],[-3.59,-9.13,-0.0258,1.003],[-3.53,-8.95,-0.0254,1.003],[-3.43,-8.74,-0.0249,1.0029],[-3.26,-8.47,-0.0241,1.0029],[-2.87,-7.96,-0.0227,1.0028],[-2.5,-7.45,-0.0215,1.0027],[-2.28,-7.03,-0.0204,1.0026],[-2.06,-6.39,-0.0187,1.0023],[-1.71,-5.21,-0.0154,1.0019],[-1.12,-3.28,-0.0102,1.0012],[-0.65,-1.88,-0.0066,1.0007],[-0.38,-1.22,-0.0046,1.0005],[-0.16,-0.7,-0.0027,1.0003],[-0.04,-0.31,-0.0012,1.0001],[-0.0,-0.04,-0.0002,1.0],[0.0,0.02,0.0,1.0],[0.0,0.01,-0.0,1.0],[0.0,0.0,0.0,1.0],[0.0,0.0,0.0,1.0],[0.0,0.0,0.0,1.0],[0.0,0.0,0.0,1.0],[0.0,0.0,0.0,1.0],[0.0,0.0,0.0,1.0],[0.0,0.0,0.0,1.0],[0.0,0.0,0.0,1.0],[0.0,0.0,0.0,1.0],[0.0,0.0,0.0,1.0],[0.0,0.0,0.0,1.0],[0.0,0.0,0.0,1.0],[0.0,0.0,0.0,1.0],[0.0,0.0,0.0,1.0],[0.0,0.0,0.0,1.0],[0.0,0.0,0.0,1.0],[0.0,0.0,0.0,1.0]]},
"portrait":{"file":"hand-portrait.webp","frames":68,"settled":46,"cols":6,"rows":12,"crop":[747,337,1173,614],"screen":[584.25,540.0,480.0],"moves":[[-2.85,-0.37,-0.0006,1.0076],[-2.89,-0.62,0.0,1.0072],[-2.96,-1.14,-0.0002,1.0068],[-2.91,-1.89,0.0006,1.006],[-2.8,-3.07,0.003,1.0047],[-2.66,-4.53,0.0067,1.0033],[-2.57,-5.59,0.0097,1.0024],[-2.5,-6.37,0.012,1.0017],[-2.44,-7.02,0.0139,1.0012],[-2.42,-7.13,0.0143,1.001],[-2.38,-7.26,0.0148,1.0006],[-2.41,-7.02,0.0141,1.0004],[-2.67,-6.02,0.0099,1.0003],[-3.08,-5.05,0.0041,1.0001],[-3.52,-4.43,-0.0017,0.9997],[-3.86,-4.23,-0.0059,0.9992],[-4.3,-4.26,-0.0086,0.999],[-4.8,-4.61,-0.0107,0.999],[-5.35,-5.23,-0.0134,0.9989],[-5.6,-5.65,-0.0152,0.9989],[-5.69,-5.94,-0.0165,0.9989],[-5.61,-6.06,-0.0171,0.9989],[-5.37,-5.97,-0.017,0.9989],[-5.03,-5.81,-0.0166,0.999],[-4.64,-5.69,-0.0163,0.9991],[-4.26,-5.72,-0.0166,0.9991],[-3.82,-5.95,-0.0179,0.9991],[-3.34,-6.13,-0.0195,0.9992],[-2.95,-6.06,-0.0203,0.9992],[-2.71,-5.91,-0.0203,0.9993],[-2.55,-5.83,-0.0202,0.9993],[-2.35,-5.95,-0.0207,0.9993],[-1.99,-6.47,-0.0226,0.9994],[-1.63,-6.94,-0.0244,0.9994],[-1.34,-7.21,-0.0255,0.9994],[-1.19,-7.31,-0.0258,0.9994],[-1.11,-7.33,-0.0255,0.9994],[-0.98,-7.2,-0.0246,0.9993],[-0.86,-7.05,-0.0237,0.9992],[-0.73,-6.62,-0.0221,0.9992],[-0.54,-5.74,-0.0192,0.9993],[-0.37,-4.59,-0.0153,0.9994],[-0.25,-3.27,-0.011,0.9996],[-0.22,-1.88,-0.0065,0.9998],[-0.15,-0.79,-0.0028,0.9999],[-0.04,-0.17,-0.0006,1.0],[0.0,0.0,0.0,1.0],[0.0,0.0,0.0,1.0],[0.0,0.0,0.0,1.0],[0.0,0.0,0.0,1.0],[0.0,0.0,0.0,1.0],[0.0,0.0,0.0,1.0],[0.0,0.0,0.0,1.0],[0.0,0.0,0.0,1.0],[0.0,0.0,0.0,1.0],[0.0,0.0,0.0,1.0],[0.0,0.0,0.0,1.0],[0.0,0.0,0.0,1.0],[0.0,0.0,0.0,1.0],[0.0,0.0,0.0,1.0],[0.0,0.0,0.0,1.0],[0.0,0.0,0.0,1.0],[0.0,0.0,0.0,1.0],[0.0,0.0,0.0,1.0],[0.0,0.0,0.0,1.0],[0.0,0.0,0.0,1.0],[0.0,0.0,0.0,1.0],[0.0,0.0,0.0,1.0]]}},
// Every time of the scene, for the picture and for its sounds: the tablet is
// carried in, laid down on a beat (`land`, the take's settled frame), and the
// hand is gone at `off`. It is taken away by the same times counted from the
// scene's end, so its lifting stands on a beat too.
"times":function times(s,len,beat){
      const take=this.hands[s.held??'landscape']??this.hands.landscape;
      const b=beat>0?beat:len/10,into=s.exit==='into',leaves=(s.exit??'away')==='away';
      // Gone into: the screen is the whole frame as the scene ends, or on the film's own beat.
      const full=Math.min(len,Number.isFinite(s.full)?s.full*b:len-Math.min(.06,b*.1));
      const land=Number.isFinite(s.land)?Math.min(s.land*b,into?full-.3:len*(leaves?.45:.8))
        :into?onBeat(Math.min(1.75,Math.max(full*.5,full*.75-.02)),beat,full*.78):onBeat(Math.min(1.75,Math.max(1.2,len*.26)),beat,len*.37);
      const start=land*.36,off=start+(land-start)*(take.frames-1)/take.settled,lift=Math.min(.05,land*.04);
      const base={lift,down:land*.62,start,land,off};
      if(into)return {...base,go:Math.max(land-.06,full-1.3),full};
      return leaves?{...base,back:len-off,up:len-land}:base;
    },
"validateMedia":function(s){return screenPaths(s);},
// Where it strikes (compiler/strike.cjs), measured on its frames.
"strike":function strike(s){return s.exit==='into'?{by:'full',edge:'end',at:(scene,len,beat)=>this.times(scene,len,beat).full}:null;},
"validate":function validate(s){
      const errors=[...this.validateMedia(s),...screenProblems(s),...deviceProblems(s)];
      if(Number.isFinite(s.land)&&Number.isFinite(s.beats)&&s.land>s.beats*(s.exit===undefined||s.exit==='away'?.45:.8))errors.push(`land: ${s.land}; too late in a scene of ${s.beats} beats`);
      if(Number.isFinite(s.land)&&Number.isFinite(s.full)&&s.full<s.land+.5)errors.push(`full: ${s.full}; at least half a beat after land (${s.land})`);
      if(s.exit==='into'&&Number.isFinite(s.beats)&&(s.beats<4||s.beats>12))errors.push('beats: 4 to 12 with exit "into"');
      return errors;
    },
"pair":devicePair,
"note":deviceNote,
"groundOf":deviceGround,
"still":deviceStill,
"sounds":function sounds(s,len,cue,beat){const t=this.times(s,len,beat);cue(t.lift,'whoosh',.35);cue(t.land,'pop',.4);if(s.exit!=='hold')cue(t.up??t.go,'whoosh',.35);}}
,"synth3d":{
// A pocket beat machine of our own, built in code (scenes/synth3d.mjs): it
// stands still and two hands play three of its pads, a word of the film with
// each. The hands are one take, kept as frames; the film names the beats the
// three hits fall on, and the take is played faster or slower between them.
// The hits are worked out here, once, for the picture, the hands, the words
// and the sounds.
"signature":true,
"copyFields":["words"],
"fields":{
  "hits":{"kind":"array","min":3,"max":3,"optional":true,"of":{"kind":"number","min":1,"max":12}},
  "words":{"kind":"array","min":1,"max":3,"optional":true,"of":{"kind":"string","min":1,"max":14}},
  "hands":{"kind":"bool","optional":true}
},
"guide":"synth3d {hits?, words?, hands?}: a pocket beat machine in real 3D, ours: a body of brushed space-grey aluminium with eight square glass pads in two rows, a wide screen, a speaker grille, a dial with a dimple for a fingertip and two round buttons. It stands still in half darkness on a dark ground, seen a little from above, so the lit pads are what shines. Two real hands come in from below, stretch out over the pads and play three of them, one after another: the left hand with its index finger, then the right hand with its index finger, then the right hand with another finger; then both hands leave. Each pad hit lights up brightly from below in a colour of its own and has its own sound, the screen shows the pattern and a level, the dial clicks round. After the last hit nothing more moves. hits: the three beats the hits fall on, counted from the scene's start (1 is one beat in; halves and quarters allowed), rising, at least half a beat apart, the last at least a beat before the scene ends. Put them on the music's accents: the hands are played faster or slower to land on them. Without hits: beats 2, 3 and 4 (1, 2, 3 in a scene of 4 beats; 1, 1.5, 2 in one of 3). The scene can be very short and fast: the hands come in as quickly as the first hit asks. words: 1-3 short words (up to 14 characters each), one a hit in order: each appears large with its hit and dissolves when the next comes, over the machine in a 16:9 film, above it in a square or 9:16 one. hands: false and nobody is seen: the pads press by themselves. Use for music, sound, rhythm, creative tools, or to land three words on three beats. 3-8 beats.",
"sample":{"type":"synth3d","beats":6,"words":["Tap","The","Beat"]},
// The hands' take at our public address, as every file a component needs beyond its code: two
// pictures of one grid, the frames' colour and their matte. `crop` is where a frame lies in the
// scene's own 16:9 frame (`plate`) it was cut from, `times` when each frame was in the take,
// `hits` when the three fingers touch and `pads` which pads (0-3 the back row, 4-7 the front).
"public":"https://motion-fab-share.b-cdn.net/components/synth3d",
"play":{"colour":"hands.webp","matte":"hands-matte.webp","cols":9,"rows":10,"plate":[1920,1080],"crop":[252,428,1348,652],"fps":30,"times":[0.5,0.5333,0.5667,0.6,0.6333,0.6667,0.7,0.7333,0.7667,0.8,0.8333,0.8667,0.9,0.9333,0.9667,1.0,1.0667,1.1333,1.2,1.2667,1.3333,1.4,1.4667,1.5,1.5333,1.5667,1.6,1.6333,1.6667,1.7,1.7333,1.7667,1.8,1.8333,1.8667,1.9,1.9333,2.0,2.0667,2.1333,2.2,2.2667,2.3333,2.4,2.4667,2.5333,2.5667,2.6,2.6333,2.6667,2.7,2.7333,2.7667,2.8,2.8333,2.8667,2.9,2.9333,2.9667,3.0,3.0333,3.0667,3.1333,3.2,3.2667,3.3333,3.4,3.4667,3.5333,3.5667,3.6,3.6333,3.6667,3.7,3.7333,3.7667,3.8,3.8333,3.8667,3.9,3.9333,3.9667,4.0,4.0333,4.0667,4.1,4.1333,4.1667,4.2,4.2333],"hits":[1.6667,2.7667,3.7667],"pads":[1,3,7]},
// The beats the three hits fall on when the film names none: later in a longer scene, so the hands come in at ease.
"standard":function standard(s){const n=Number.isFinite(s.beats)?s.beats:6;return n>=5?[2,3,4]:n>=4?[1,2,3]:[1,1.5,2];},
// Every hit of the scene in its own clock.
"hits":function hits(s,len,beat){
      return (Array.isArray(s.hits)?s.hits:this.standard(s)).map((at,i)=>({at:at*beat,pad:this.play.pads[i]}));
    },
// Where it strikes (compiler/strike.cjs), measured on its frames.
"strike":function strike(){return {by:'hits',list:scene=>this.standard(scene),at:(scene,len,beat)=>this.hits(scene,len,beat)[0].at};},
"validate":function validate(s){
      const errors=[],hits=Array.isArray(s.hits)?s.hits:this.standard(s);
      hits.forEach((at,i)=>{
        if(!Number.isFinite(at))return;
        if(Math.abs(at*4-Math.round(at*4))>1e-6)errors.push(`hits[${i}]: ${at}; a hit falls on a quarter of a beat`);
        if(i&&Number.isFinite(hits[i-1])&&at-hits[i-1]<.5-1e-6)errors.push(`hits[${i}]: ${at} follows ${hits[i-1]}; hits are at least half a beat apart, in rising order`);
        if(Number.isFinite(s.beats)&&at>s.beats-1+1e-6)errors.push(`hits[${i}]: ${at}; the last hit is at least a beat before the scene's end (${s.beats} beats)`);
      });
      return errors;
    },
"sounds":function sounds(s,len,cue,beat){
      for(const hit of this.hits(s,len,beat))cue(hit.at,hit.pad===7?'ping':hit.pad===1?'pop':'tick',.75);
    }}
,"kinetic-comic-words":{
"signature":true,
"section":"Kinetic Text",
// Comic Glitch Text, ported from Pixel UI with the author's permission
// (scenes/kinetic-comic-words.mjs, SOURCE.json): a paragraph glitches in word by word through
// comic panels, torn colour slices and print misregistration, at 24 frames a second.
"typeOnly":true,
"copyFields":["text"],
"fields":{"text":{"kind":"string","min":8,"max":180}},
"guide":"kinetic-comic-words {text}: a paragraph (4-28 words) glitches in word by word like a comic still on the press: each word flickers through tilted colour panels with a patch of red halftone dots and torn slices of itself in cyan, magenta and yellow, stands bold with its colours out of register, then settles into the line; now and then a word that has settled glitches again. It moves in steps, 24 a second. For a quote, a manifesto line, a punchy statement that should be read whole; not for a headline of two words. Two words a beat read well, three at most: 4-10 beats.",
"sample":{"type":"kinetic-comic-words","beats":8,"text":"Every great launch starts as a rough sketch that somebody refused to throw away."},
"count":function count(s){return String(s.text??'').trim().split(/\s+/u).filter(Boolean).length;},
"validate":function validate(s){
      const n=this.count(s),errors=[];
      if(n<4||n>28)errors.push(`text: ${n} words; the scene reads 4 to 28`);
      if(!errors.length&&Number.isFinite(s.beats)&&n>s.beats*3)errors.push(`beats: ${n} words need at least ${Math.ceil(n/3)} beats to be read`);
      return errors;
    },
// The picture moves in frames of a 24th of a second, as the original counts
// them; when a word enters is said in beats. The first word enters with the cut
// and each next one `step` after it (3 frames in the original): half a beat, or
// the largest fraction of one (a quarter, an eighth) that leaves the last word
// its glitch of 17 frames inside the scene. The paragraph is in (`in`) on the
// first half beat after that glitch. A word's frame (`enter`) is the one nearest
// to its moment, and `entered` the frame of `in`.
"times":function times(s,len,beat){
      const n=this.count(s),tick=1/24,room=len-18*tick;
      const step=[beat/2,beat/4,beat/8].find(every=>(n-1)*every<=room)??room/Math.max(1,n-1);
      const words=Array.from({length:n},(_,i)=>i*step);
      const settled=onBeat(words[n-1]+17*tick,beat/2,len*.96);
      return {tick,step,words,enter:words.map(at=>Math.round(at/tick)),in:settled,entered:Math.round(settled/tick)};
    },
"sounds":function sounds(s,len,cue,beat){
      const t=this.times(s,len,beat);
      t.words.forEach((at,i)=>cue(at,'tick',i%4===0?.5:.32));
      cue(t.in,'pop',.6);
    }}
,"kinetic-swap-words":{
"opener":true,
"signature":true,
"section":"Kinetic Text",
// A line edited before the viewer (scenes/text.mjs): the words out of place
// are selected, carried and dropped where they belong, then a strip of the
// film's clip is put between the words. Ours, after one move of Apple's
// Creator Studio film (SOURCE.json).
"copyFields":["text"],
"fields":{"land":{"kind":"number","min":1.2,"max":6,"optional":true},"arrive":{"kind":"number","min":2.5,"max":8,"optional":true},"text":{"kind":"string","min":5,"max":40},"move":{"kind":"string","min":1,"max":32},"image":{"kind":"string","optional":true},"video":{"kind":"string","optional":true},"draw":{"kind":"string","min":5,"max":300,"optional":true},
"to":{"kind":"object","optional":true,"fields":{"x":{"kind":"number","min":0,"max":1},"y":{"kind":"number","min":0,"max":1},"w":{"kind":"number","min":0.05,"max":1},"h":{"kind":"number","min":0.05,"max":1}}}},
"guide":"kinetic-swap-words {text, move, image?, video?, draw?, to?, land?, arrive?}: a short line is edited before the viewer. It stands in the wrong order (\"video. Edit a\"); the words out of place take the accent colour, glow and lift off the line, are carried over the rest behind a caret and dropped where they belong (\"Edit a video.\"). text = the line as it ends, 2-6 words, up to 40 characters. move = the words that start out of place, exactly as they stand in text, at its beginning or at its end and never all of it (\"Edit a\"). With image, video or draw (one of them) the line then opens and a strip of that clip, its frames over a band of sound in a selection of the accent, grows out of a caret between the words and takes its place there; a video plays in the strip, from its own beginning as the line opens. image and video are files of the user's; draw is a module of yours that draws the clip instead (see `draw`), when the line is about something a picture can show and there is no file of it: the middle of what it draws is what the strip's narrow frames show, so keep the one thing that matters there. Then the words go out to the sides while the clip grows a fifth larger and the whole line fades to nothing by the end of the scene. to = {x, y, w, h}, a part of the frame in shares of it from its top left corner ({\"x\":0,\"y\":0,\"w\":1,\"h\":1} is the whole frame): with it the scene does not fade. Its clip goes to that part of the frame instead, the frame in its middle growing into one picture that fills it, in one move with the opening of the line where there is little time, cropped and never bent, and the scene ends with the clip standing there, so that what follows (the same video as a clip of the film in that place, a screen, a card) takes it up with no cut. With draw nothing has to take it up: it arrives a beat before the end and goes on drawing in that place. Only with image, video or draw. Without any the scene ends on the line in order. In a square or a tall frame a line that does not fit in one row stands in two, one part under the other, and the clip opens between them. The line is a sign of one tube of light, always set in the rounded one-line font Comfortaa whatever the film's font: letters nearly white at the core in a glow of one colour, another colour while they are taken, and a flicker as the sign comes on. For a line about editing, fixing, changing or putting something in its place; the drop of the words is the moment for a hit of the music. land: the beat from the scene's start the words are dropped on (any number, such as a hit of the music); the line opens a beat later. arrive, with a clip and to: the beat the clip stands in its place on; it goes on playing there to the end of the scene, so nothing has to take it up. 4-6 beats, 6-8 with a clip.",
"sample":{"type":"kinetic-swap-words","beats":6,"text":"Edit a video.","move":"Edit a"},
"words":function words(text){return String(text??'').trim().split(/\s+/u).filter(Boolean);},
// A tube of light is bent from one line: the sign is always set in Comfortaa, a rounded
// monoline family of the kit (fonts/library.json), whatever the film's own font.
"font":"Comfortaa",
"fonts":function fonts(){return [`700 100px "${this.font}"`];},
// The words that move and the rest, and whether the moved ones end first.
"parts":function parts(s){
      const all=this.words(s.text),moved=this.words(s.move),n=moved.length;
      const first=all.slice(0,n).join(' ')===moved.join(' '),last=all.slice(-n).join(' ')===moved.join(' ');
      return {moved:moved.join(' '),rest:(first?all.slice(n):all.slice(0,all.length-n)).join(' '),first,ok:n>0&&n<all.length&&(first||last)};
    },
// Whether something is put between the words: a picture, a video, or a module that draws it.
"clip":function clip(s){return Boolean(s.image||s.video||s.draw);},
// Where it strikes (compiler/strike.cjs), measured on its frames.
"strike":function strike(s){return this.clip(s)&&s.to?{by:'arrive',at:(scene,len,beat)=>this.times(scene,len,beat).arrive}:null;},
"validate":function validate(s){
      const errors=[],all=this.words(s.text);
      if(all.length<2||all.length>6)errors.push(`text: ${all.length} words; the line has 2 to 6`);
      if(typeof s.move!=='string'||!this.parts(s).ok)errors.push('move: the words that start out of place, exactly as they stand in text, at its beginning or at its end and not all of it');
      if([s.image,s.video,s.draw].filter(Boolean).length>1)errors.push('image, video, draw: one of them');
      if(s.draw!==undefined)errors.push(...projectPathProblems(s.draw,'draw path'),...(typeof s.draw==='string'&&!/\.mjs$/i.test(s.draw)?['draw must be a module (.mjs) that exports draw']:[]));
      if(s.to){
        if(!this.clip(s))errors.push('to: a clip to hand over, an image, a video or a module that draws it');
        if(Number.isFinite(s.to.x)&&Number.isFinite(s.to.w)&&s.to.x+s.to.w>1.0001)errors.push('to: x + w goes past the right edge of the frame');
        if(Number.isFinite(s.to.y)&&Number.isFinite(s.to.h)&&s.to.y+s.to.h>1.0001)errors.push('to: y + h goes past the bottom edge of the frame');
      }
      if(s.arrive!==undefined&&!s.to)errors.push('arrive: give to, the place in the frame the clip goes to');
      if(Number.isFinite(s.arrive)&&Number.isFinite(s.beats)&&s.arrive>s.beats)errors.push(`arrive ${s.arrive}: the scene is ${s.beats} beats long`);
      if(Number.isFinite(s.land)&&Number.isFinite(s.beats)&&s.land>s.beats-(this.clip(s)?2:1))errors.push(`land ${s.land}: the words are dropped at least ${this.clip(s)?'two beats':'a beat'} before the scene ends`);
      const clip=this.clip(s);
      if(Number.isFinite(s.beats)&&s.beats<(clip?6:4))errors.push(`beats: the line needs at least ${clip?6:4} beats${clip?' with a clip':''}`);
      return errors;
    },
// Every time of the scene, in its own seconds: the words are selected, taken
// up, dropped on a beat, and with a clip the line opens on the beat after and
// the words leave near the end.
"times":function times(s,len,beat){
      const b=Number.isFinite(beat)&&beat>0?beat:len/6,clip=this.clip(s);
      const select=Math.min(b*.6,len*.12),carry=select+Math.min(b*.5,len*.08);
      const drop=Number.isFinite(s.land)?Math.max(carry+.2,Math.min(s.land*b,len*.75)):Math.max(carry+.3,Math.min(Math.round(len*(clip?.42:.6)/b)*b,len*(clip?.5:.7)));
      const open=clip?Math.min(drop+b,len*.72):len,placed=clip?Math.min(open+Math.max(.28,b*.6),len*.9):len;
      // With a clip the words then leave to the sides, and the clip stays.
      const leave=clip?Math.min(Math.max(placed+b*.8,len*.8),len-.3):len;
      // Handed over (`to`), the clip leaves a little sooner and stands in its place as the scene ends.
      const handed=Boolean(clip&&s.to);
      // Told when to stand in its place, it goes there in a beat at most and plays on. The line opens and the clip
      // grows in one move: where there is no time to stand between the two, it grows while the line still opens.
      if(handed&&Number.isFinite(s.arrive)){const arrive=Math.max(placed+.2,Math.min(s.arrive*b,len-.02));return {select,carry,drop,open,placed,leave:Math.max(open+(placed-open)*.4,arrive-b),arrive,clip};}
      // Drawn, it is taken up by nothing: it arrives a beat after it leaves, with a beat of the scene still to come.
      if(handed&&s.draw){const gone=Math.max(placed+b*.4,Math.min(leave,len-2*b));return {select,carry,drop,open,placed,leave:gone,arrive:Math.min(gone+b,len-.02),clip};}
      const left=handed?Math.min(leave,len-Math.max(.5,b)):leave;
      return {select,carry,drop,open,placed,leave:left,arrive:handed?len-.02:len,clip};
    },
// When its video begins, in the scene's own seconds: as the line opens, for nobody sees it before.
"videoFrom":function videoFrom(s,len,beat){return this.times(s,len,beat).open;},
// What the scene leaves for what follows: where its clip stands at the end, in
// shares of the frame, when (in the scene's own seconds) and what it shows, a
// video with how much of it has played.
"handoff":function handoff(s,len,beat){
      if(!s.to||!(s.image||s.video))return null;
      const t=this.times(s,len,beat);
      return {at:t.arrive,to:{x:s.to.x,y:s.to.y,w:s.to.w,h:s.to.h},...(s.video?{video:s.video,played:t.arrive-t.open}:{image:s.image})};
    },
"sounds":function sounds(s,len,cue,beat){
      const t=this.times(s,len,beat);
      cue(t.select,'click',.5);cue(t.carry,'whoosh',.35);cue(t.drop,'pop',.7);
      if(t.clip){cue(t.open,'whoosh',.45);cue(t.placed,'chime',.6);cue(t.leave,'whoosh',.4);}
    }}
,"kinetic-spin-words":{
"opener":true,
"signature":true,
"section":"Kinetic Text",
// A line that spins in real space (scenes/text.mjs): its letters stand on a ring
// that turns about its upright axis under a camera, fast and then slowing into
// place on a beat. Ours, after one move of Apple's Creator Studio film (SOURCE.json).
"copyFields":["text"],
"fields":{"text":{"kind":"string","min":2,"max":28},"turns":{"kind":"number","min":1,"max":4,"optional":true}},
"guide":"kinetic-spin-words {text, turns?}: a short line spins in real 3D. Its letters stand upright on a ring, facing out, and the ring turns about its upright axis under a camera: the line swings off to one side, goes round behind, where it is seen from its back, mirrored and dim, and comes to the front again; a few fast turns that slow into place on a beat. The ring is one size for the frame, so a longer line takes more of it: standing, a long line keeps the curve of its ring, its ends turned a little away, and a short word stands almost flat. text = the line, 1-4 words, up to 28 characters (\"Loop it.\"). turns = how many times it goes round, 1 to 4 (default 2). In the film's own font, white on the black ground of its family. For a line about a loop, a repeat, a turn, a cycle, something that comes round again; its landing is the moment for a hit of the music. 3-6 beats.",
"sample":{"type":"kinetic-spin-words","beats":4,"text":"Loop it."},
// What turns as one: a letter, a space, or a whole word of a script whose letters join.
"units":function units(text){
      const joined=/[֐-ࣿऀ-෿יִ-﷿ﹰ-﻿]/u,segmenter=new Intl.Segmenter('und',{granularity:'grapheme'});
      return String(text??'').trim().split(/(\s+)/u).filter(Boolean).flatMap(piece=>/^\s+$/u.test(piece)?[' ']:joined.test(piece)?[piece]:Array.from(segmenter.segment(piece),part=>part.segment));
    },
"validate":function validate(s){
      const errors=[],words=String(s.text??'').trim().split(/\s+/u).filter(Boolean).length,turns=s.turns??2;
      if(words<1||words>4)errors.push(`text: ${words} words; the line has 1 to 4`);
      if(!Number.isInteger(turns))errors.push('turns: a whole number, 1 to 4');
      else if(Number.isFinite(s.beats)&&s.beats<turns+1)errors.push(`beats: ${turns} turns need at least ${turns+1} beats`);
      return errors;
    },
// The line starts to turn at once and stands on a beat, three quarters of a
// beat a turn when the scene has room, with time left to be read.
"times":function times(s,len,beat){
      const b=Number.isFinite(beat)&&beat>0?beat:len/4,turns=s.turns??2;
      const start=Math.min(b*.1,len*.03);
      const land=Math.min(Math.max(b,Math.round((start+turns*b*.75)/b)*b),len*.72);
      return {start,land,turns};
    },
"sounds":function sounds(s,len,cue,beat){
      const t=this.times(s,len,beat);
      for(let turn=0;turn<t.turns;turn++)cue(t.start+(t.land-t.start)*(1-Math.sqrt(1-(turn+.5)/(t.turns+.5))),'whoosh',.3);
      cue(t.land,'pop',.7);
    }}
,"kinetic-burst-words":{
"signature":true,
"section":"Kinetic Text",
// A line that arrives, breathes, and breaks at the camera (scenes/kinetic-burst-words.mjs):
// real extruded letters of one baked font (fonts/geometry), cut into pieces that fly
// past the camera until the frame is black. Ours, after one move of Apple's Creator
// Studio film (SOURCE.json).
"copyFields":["text"],
"fields":{"text":{"kind":"string","min":2,"max":18},"land":{"kind":"number","min":1,"max":4.5,"optional":true}},
"guide":"kinetic-burst-words {text, land?}: a short line arrives and bursts at the viewer, in real 3D. It comes large and glowing, its outer letters at once and its middle letters growing up to them, its words draw apart for a breath, then it snaps together, smaller and in one solid colour, and a quarter of a beat later, on the beat, its letters break into thick pieces that tumble and fly straight at the camera, changing colour as they come, until one fills the frame and the frame is black. text = the line, 1-4 words, up to 18 characters, Latin or Cyrillic letters, digits and common marks (\"Share it.\"). Always in the scene's own font, on the black ground of its family. The scene ends on black: put it last before a cut, a new part or the film's closing line, with its burst on a hit of the music: the burst is on the scene's last beat but one. land: the beat from the scene's start it bursts on instead (any number, such as a hit of the music), at least half a beat before the scene ends; the later it is, the nearer the last piece is to the next cut. 2-5 beats; with more than 2 the large glowing line is held longer before it snaps.",
"sample":{"type":"kinetic-burst-words","beats":2,"text":"Share it."},
// The font the letters are built from: its outlines are a file of the kit.
"font":{"family":"Onest","weight":600,"file":"fonts/geometry/onest-600.mjs"},
// Where it strikes (compiler/strike.cjs), measured on its frames.
"strike":function strike(){return {by:'land',at:(scene,len,beat)=>this.times(scene,len,beat).burst};},
"validate":function validate(s){
      const errors=[],text=String(s.text??'').trim(),words=text.split(/\s+/u).filter(Boolean).length;
      if(words<1||words>4)errors.push(`text: ${words} words; the line has 1 to 4`);
      const strange=[...new Set(Array.from(text).filter(ch=>!/[\p{Script=Latin}\p{Script=Cyrillic}\d\s.,!?:;'"&%$+\-()#@\/]/u.test(ch)))];
      if(strange.length)errors.push(`text: ${strange.join(' ')} cannot be built; the line is Latin or Cyrillic letters, digits and common marks`);
      if(Number.isFinite(s.beats)&&(s.beats<2||s.beats>5))errors.push('beats: 2 to 5');
      if(Number.isFinite(s.land)&&Number.isFinite(s.beats)&&s.land>s.beats-.5)errors.push(`land ${s.land}: the line bursts at least half a beat before the scene ends`);
      return errors;
    },
// It arrives at once and bursts on the scene's last beat but one, or where `land` says, a quarter of a beat
// after it has snapped together: it stands only long enough to be read as standing.
// The pieces are gone before the scene ends, which leaves black.
"times":function times(s,len,beat){
      const b=Number.isFinite(beat)&&beat>0?beat:len/3;
      const start=0;
      const burst=Number.isFinite(s.land)?Math.min(s.land*b,len-b*.5):Math.max(b,Math.round((len-b)/b)*b);
      const settle=burst-b*.25;
      const grown=Math.min(b*.35,settle*.42),apart=Math.max(grown+b*.1,settle-b*.35);
      const fly=Math.min(b*.85,len-burst-.02);
      return {start,grown,apart,settle,burst,fly,gone:burst+fly};
    },
"sounds":function sounds(s,len,cue,beat){
      const t=this.times(s,len,beat);
      cue(t.start,'pop',.5);
      cue(t.settle,'click',.6);
      cue(t.burst,'whoosh',.9);
    }}
,"kinetic-craft-words":{
"opener":true,
// An intro or an outro: it opens a film or ends one (before the end card, or in its place), never in between.
"edges":true,
"signature":true,
"section":"Kinetic Text",
// A line whose every letter is made by a creative tool of its own and turns into
// plain type (scenes/kinetic-craft-words.mjs; the crafts are kinetic-craft.mjs). Ours,
// after the opening of Apple's Creator Studio film (SOURCE.json).
"copyFields":["text"],
"fields":{"text":{"kind":"string","min":2,"max":24},"land":{"kind":"number","min":1,"max":4.5,"optional":true}},
"guide":"kinetic-craft-words {text, land?}: a name or a short line in which every letter is made by a different creative tool: one drawn in one line by a pencil that leaves a tube of every colour, one painted with a wet brush, one a sticker on a paper burst, one modelled in clay with a face, one selected by marching dashes, one cropped, one sprayed, one hatched, one written with a broad pen, one a colour wheel, one a sound between two handles, one a frame of a film. They come in out of order, live together for a moment, and out of order turn into the plain letters of the line, the last one on a beat. text = the line, 1-4 words, up to 24 characters of any script; 5 to 16 letters look best. Which tool a letter gets follows from its shape and its place, so the same line always looks the same and neighbours differ. In the film's own font, on the black ground of its family. An intro or an outro and nothing else: the first scene of a film, or its last one (in place of the end card, or right before it), never between other scenes. For the name of a product, a studio, a team or a course about making things: design, video, music, drawing, craft, many tools in one. The moment it turns plain is for a hit of the music: land = the beat it falls on, counted from the scene's start (halves allowed, at least half a beat before the end); without it about three quarters of the way in. 2-5 beats.",
"sample":{"type":"kinetic-craft-words","beats":4,"text":"Creative tools"},
// What is dressed as one: a letter, a space, or a whole word of a script whose letters join.
"units":function units(text){
      const joined=/[\u0590-\u08ff\u0900-\u0dff\ufb1d-\ufdff\ufe70-\ufefb]/u,segmenter=new Intl.Segmenter('und',{granularity:'grapheme'});
      return String(text??'').trim().split(/(\s+)/u).filter(Boolean).flatMap(piece=>/^\s+$/u.test(piece)?[' ']:joined.test(piece)?[piece]:Array.from(segmenter.segment(piece),part=>part.segment));
    },
// The crafts any letter can wear, and those that stand for letters of one shape.
"crafts":["tube","clay","sticker","ants","brush","grid","spray","script","rings","frame","playhead","hatch"],
// Every unit of the line with its craft: the letter's shape first, then whatever has not been worn for longest. A seed of
// the line itself decides, so it is the same on every frame and every machine.
"dress":function dress(text){
      const units=this.units(text),stick=/^[ilIj1|\u0456\u0406\u0457\u0407]$/u,narrow=/^[tfr1\u0442\u0433]$/u,round=/^[oO0\u043e\u041e\u03bf\u039f]$/u,mark=/^[\p{P}\p{S}]$/u;
      let seed=0x811c9dc5;for(const ch of String(text))seed=Math.imul(seed^ch.codePointAt(0),0x01000193)>>>0;
      const next=()=>{seed=(seed+0x6d2b79f5)>>>0;let t=seed;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};
      const mixed=list=>list.map(value=>[next(),value]).sort((a,b)=>a[0]-b[0]).map(([,value])=>value);
      // The three a viewer remembers come first, so a short line has them too.
      const order=[...mixed(this.crafts.slice(0,3)),...mixed(this.crafts.slice(3))],worn={};
      let n=0;
      const rows=units.map(unit=>({unit,craft:null,n:unit===' '?-1:n++}));
      const letters=rows.filter(row=>row.n>=0);
      const wear=(row,name)=>{row.craft=name;worn[name]=(worn[name]??0)+1;};
      // What only a letter of one shape can be, once each, then everybody else, in no order of the line.
      for(const row of letters)if(mark.test(row.unit)&&!/[&%@#$\u20ac]/u.test(row.unit))row.craft='mark';
      const free=letters.filter(row=>!row.craft),shaped=free.length>3?Math.ceil(free.length/4):0;
      for(const [name,fits] of [['wheel',round],['stick',stick],['wave',letter=>narrow.test(letter)||stick.test(letter)]]){
        if(Object.values(worn).length>=shaped)break;
        const row=free.find(row=>!row.craft&&(typeof fits==='function'?fits(row.unit):fits.test(row.unit)));
        if(row)wear(row,name);
      }
      for(const row of mixed(free.filter(row=>!row.craft))){
        const beside=[letters[row.n-1]?.craft,letters[row.n+1]?.craft];
        const fair=order.filter(name=>!beside.includes(name));
        wear(row,fair.sort((x,y)=>(worn[x]??0)-(worn[y]??0)||order.indexOf(x)-order.indexOf(y))[0]);
      }
      return rows;
    },
"validate":function validate(s){
      const errors=[],words=String(s.text??'').trim().split(/\s+/u).filter(Boolean).length;
      if(words<1||words>4)errors.push(`text: ${words} words; the line has 1 to 4`);
      if(Number.isFinite(s.beats)&&(s.beats<2||s.beats>5))errors.push('beats: 2 to 5');
      if(Number.isFinite(s.land)&&Math.abs(s.land*2-Math.round(s.land*2))>1e-6)errors.push(`land: ${s.land}; it falls on a beat or a half`);
      if(Number.isFinite(s.land)&&Number.isFinite(s.beats)&&s.land>s.beats-.5+1e-6)errors.push(`land: ${s.land}; at least half a beat before the scene's end (${s.beats} beats)`);
      return errors;
    },
// The letters come in over the first part of the dressing and are undressed over its last,
// each out of order by the same seed; the last of them stands plain on a beat (or a half),
// with a quarter of the scene left to read the line.
"times":function times(s,len,beat){
      const b=Number.isFinite(beat)&&beat>0?beat:len/4,half=b/2;
      const land=Number.isFinite(s.land)?Math.min(s.land*b,len-.05):Math.max(half,Math.min(Math.round(len*.72/half)*half,len-.15));
      const letters=this.dress(s.text).filter(unit=>unit.n>=0),count=letters.length;
      let seed=2166136261;for(const ch of String(s.text))seed=Math.imul(seed^ch.codePointAt(0),16777619)>>>0;
      const next=()=>{seed=(seed+0x6d2b79f5)>>>0;let t=seed;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};
      const shuffled=()=>letters.map((_,i)=>[next(),i]).sort((x,y)=>x[0]-y[0]).reduce((ranks,[,i],rank)=>{ranks[i]=count>1?rank/(count-1):0;return ranks;},[]);
      const slow={tube:.3,script:.26,hatch:.22,brush:.22};
      const come=shuffled(),go=shuffled(),undress=land*.56;
      // What takes a hand longer begins sooner.
      letters.forEach((unit,i)=>{if(slow[unit.craft])come[i]*=.25;if(unit.craft==='clay')go[i]=Math.max(go[i],.4);});
      const rows=letters.map((unit,i)=>{
        // The first of them are there, dressed, on the first frame: the scene begins with a picture, on its hit.
        const start=land*(.36*come[i]-.17),dressed=Math.min(start+land*(slow[unit.craft]??.16),land*.52);
        const out=undress+(land*.79-undress)*go[i];
        return {in:start,dressed,out,plain:go[i]>=1?land:Math.min(land,out+land*.21)};
      });
      return {letters:rows,dressed:Math.max(...rows.map(row=>row.dressed)),undress,land};
    },
"sounds":function sounds(s,len,cue,beat){
      const t=this.times(s,len,beat);
      cue(0,'whoosh',.35);cue(t.land,'pop',.7);
    }}
,"kinetic-matter-words":{
"signature":true,
"section":"Kinetic Text",
// A line that becomes made of one matter after another (scenes/kinetic-matter-words.mjs; what it is
// worked out from is matter.mjs). Ours, after one move of Apple's Creator Studio film (SOURCE.json).
"copyFields":["text"],
"fields":{
  "text":{"kind":"string","min":2,"max":20},
  "matters":{"kind":"array","min":1,"max":5,"optional":true,"of":{"kind":"enum","values":["flowers","water","stone"]}},
  "hits":{"kind":"array","min":1,"max":5,"optional":true,"of":{"kind":"number","min":0,"max":8}}
},
"guide":"kinetic-matter-words {text, matters?, hits?}: a short line stands plain, and on a hit it is made of flowers, on the next of water, on the next of stone, each in a cut, the words never moving. flowers: real 3D daisies along every stroke, opening and turning a little. water: the letters swell and run together into clear blue drops, wobble, carry bubbles, and beads of water fly out of them. stone: the letters fall together out of cracked pieces of brown rock, and dust blows past behind. text = the line, 1-3 words, up to 20 characters of any script (\"Prompt it.\", a name, a promise); the shorter it is the larger it stands and the better it reads in flowers. matters = which and in what order, 1 to 5 (the same may come again, not twice in a row); without it flowers, water, stone. hits = the beats each matter comes on, counted from the scene's start, as many as matters, rising, at least half a beat apart, the last at least half a beat before the end (halves and any number, such as hits of the music); the first may be 0, then the line is never plain. Without hits the scene is shared out evenly on half beats. In the film's own font, on the black ground of its family. For saying that anything can be made of words: generating pictures and video, prompting, imagination, textures, seasons, the elements. 2-8 beats, at least one beat for each matter.",
"sample":{"type":"kinetic-matter-words","beats":4,"text":"Prompt it."},
"matters":function matters(s){return Array.isArray(s.matters)&&s.matters.length?s.matters:["flowers","water","stone"];},
// Where it strikes (compiler/strike.cjs), measured on its frames.
"strike":function strike(){return {by:'hits',list:scene=>this.times(scene,scene.beats,1).at,at:(scene,len,beat)=>this.times(scene,len,beat).at[0]};},
"validate":function validate(s){
      const errors=[],words=String(s.text??'').trim().split(/\s+/u).filter(Boolean).length,list=this.matters(s);
      if(words<1||words>3)errors.push(`text: ${words} words; the line has 1 to 3`);
      if(list.some((name,i)=>i&&name===list[i-1]))errors.push('matters: the same matter twice in a row is no change');
      if(Number.isFinite(s.beats)&&(s.beats<2||s.beats>8))errors.push('beats: 2 to 8');
      else if(Number.isFinite(s.beats)&&s.beats<list.length)errors.push(`beats: ${list.length} matters need at least ${list.length} beats`);
      if(Array.isArray(s.hits)){
        if(s.hits.length!==list.length)errors.push(`hits: ${s.hits.length} for ${list.length} matters; one for each`);
        if(s.hits.some((hit,i)=>i&&hit-s.hits[i-1]<.5-1e-9))errors.push('hits: rising, at least half a beat apart');
        if(Number.isFinite(s.beats)&&s.hits.length&&s.hits.at(-1)>s.beats-.5+1e-9)errors.push(`hits: the last one is at least half a beat before the scene's end (${s.beats} beats)`);
      }
      return errors;
    },
// When each matter comes, in the scene's own seconds: on the hits it is given, or shared out on half beats.
"times":function times(s,len,beat){
      const b=Number.isFinite(beat)&&beat>0?beat:len/4,list=this.matters(s),n=list.length;
      const at=Array.isArray(s.hits)&&s.hits.length===n?s.hits.map(hit=>Math.min(hit*b,len-b*.25)):list.map((_,i)=>Math.round((i+1)*len/(n+1)/(b/2))*(b/2));
      return {at,parts:list.map((matter,i)=>({matter,from:at[i],to:at[i+1]??len}))};
    },
"sounds":function sounds(s,len,cue,beat){
      for(const {matter,from} of this.times(s,len,beat).parts)cue(from,{flowers:'pop',water:'whoosh',stone:'click'}[matter],matter==='water'?.6:.7);
    }}
,"trash-drop":{
"signature":true,
"section":"UI",
// A line crumpled and thrown into a bin (scenes/trash-drop.mjs; the paper and the fall are crumple.mjs).
// After one move of Apple's Creator Studio film (SOURCE.json).
"copyFields":["text"],
"fields":{
  "text":{"kind":"string","min":2,"max":24},
  "heap":{"kind":"number","min":0,"max":12,"optional":true},
  "images":{"kind":"array","min":1,"max":6,"optional":true,"of":{"kind":"string","min":1,"max":300}},
  "bin":{"kind":"enum","values":["frosted","graphite"],"optional":true},
  "land":{"kind":"number","min":1,"max":5.5,"optional":true}
},
"guide":"trash-drop {text, heap?, images?, bin?, land?}: a line is thrown away. It stands in the middle, a real 3D bin of frosted plastic comes out of the dark under it, the line is crumpled into a ball of paper, hangs for a moment and drops into the bin on a beat, and other crumpled sheets fall after it until the bin is full: they are seen through its wall and over its brim, and the bin sways as they land. text = what is thrown away or the order to, 1-4 words, up to 24 characters (\"Scrap it.\", \"Old invoices\"). heap = how many other sheets follow, 0 to 12 (default 8). images = 1-6 pictures of the user's that are on those sheets (screenshots of the old tool, the paper forms); without them they are sheets of writing, plans, notes and pictures. bin: \"frosted\" (default) or \"graphite\". land: the beat from the scene's start the line's ball drops in (any number, such as a hit of the music; about the middle by default). For the old way, what is over, a draft, a mess, paperwork nobody needs any more. 3-6 beats.",
"sample":{"type":"trash-drop","beats":4,"text":"Scrap it."},
"validateMedia":function(s){return registryMediaProblems(s.images===undefined?[]:s.images);},
// Where it strikes (compiler/strike.cjs), measured on its frames.
"strike":function strike(){return {by:'land',at:(scene,len,beat)=>this.times(scene,len,beat).land};},
"validate":function validate(s){
      const errors=[...this.validateMedia(s)],words=String(s.text??'').trim().split(/\s+/u).filter(Boolean).length;
      if(words<1||words>4)errors.push(`text: ${words} words; the line has 1 to 4`);
      if(Number.isFinite(s.heap)&&!Number.isInteger(s.heap))errors.push(`heap: ${s.heap}; a whole number`);
      if(s.images&&s.heap===0)errors.push('images: they are on the sheets that follow; give heap 1 or more');
      if(Number.isFinite(s.beats)&&(s.beats<3||s.beats>6))errors.push('beats: 3 to 6');
      if(Number.isFinite(s.land)&&Number.isFinite(s.beats)&&s.land>s.beats-1)errors.push(`land: ${s.land}; at least a beat before the scene's end (${s.beats} beats)`);
      return errors;
    },
// Crumpled, held, dropped: the drop lands on a beat, and what follows has the rest of the scene to come to rest.
"times":function times(s,len,beat){
      const b=Number.isFinite(beat)&&beat>0?beat:len/4;
      const land=Number.isFinite(s.land)?Math.min(s.land*b,len-.4):Math.max(b,Math.min(len-.8,Math.round(len*.52/(b/2))*(b/2)));
      const fall=Math.min(.36,land*.24),release=land-fall,crumple=release-Math.min(.62,release*.52);
      return {stands:Math.min(.6,crumple*.8),crumple,release,land,fall,pour:Math.min(.6,Math.max(.1,(len-land)*.4))};
    },
"sounds":function sounds(s,len,cue,beat){
      const t=this.times(s,len,beat);
      cue(t.crumple,'whoosh',.4);cue(t.land,'pop',.7);if((s.heap??8)>0)cue(t.land+t.pour*.6,'pop',.35);
    }}
,"app-roll":{
"signature":true,
"section":"UI",
// A drum of names with icons that stops on one line (scenes/app-roll.mjs). After one move of Apple's Creator Studio film (SOURCE.json).
"copyFields":["items","text"],
"fields":{
  "items":{"kind":"array","min":3,"max":12,"of":{"kind":"object","fields":{
    "text":{"kind":"string","min":1,"max":22},
    "icon":{"kind":"enum","values":DOCK_APPS,"optional":true},
    "color":{"kind":"string","min":7,"max":7,"optional":true}}}},
  "text":{"kind":"string","min":1,"max":24,"optional":true},
  "images":{"kind":"array","min":3,"max":12,"optional":true,"of":{"kind":"string","min":1,"max":300}},
  "image":{"kind":"string","min":1,"max":300,"optional":true},
  "land":{"kind":"number","min":2,"max":7.5,"optional":true}
},
"guide":"app-roll {items[3-12 {text, icon?, color?}], text?, images?, image?, land?}: names roll up over a drum past the middle of the frame, each with its icon and in a colour of its own, the one in the middle large and bright and its neighbours turning away over the edge; the drum starts slowly, runs fast, slows down and stops on a beat on the one line they are all part of. items = the names in order, up to 22 characters each: apps, features, integrations, tools, cities, people. icon = one of the kit's own for a name: notes, photo, voice, paint, cube, chat, map, spark, film, clock, code, globe, compass, music, chart, heart, folder, palette, rocket, bolt, mail, calendar, pen, record, play, image, terminal. color = the name's own #hex; without it a name is the colour of its icon, and names without one go round the colour wheel. images = the names' own icons or logos instead, one for each item in order (an SVG stays sharp). text = the line it stops on, up to 24 characters (\"All in one studio\"), white; without it the drum stops on the last name. image = a logo before that line. land: the beat from the scene's start the drum stops on (any number, such as a hit of the music; about three quarters in by default). For everything that is included, what it works with, many things that come down to one. 4-8 beats.",
"sample":{"type":"app-roll","beats":6,"text":"One studio","items":[{"text":"Video","icon":"film"},{"text":"Motion","icon":"spark"},{"text":"Photo","icon":"photo"},{"text":"Writing","icon":"pen"},{"text":"Sound","icon":"voice"},{"text":"Charts","icon":"chart"},{"text":"Painting","icon":"palette"},{"text":"3D models","icon":"cube"},{"text":"Music","icon":"record"}]},
"items":function items(s){return Array.isArray(s.items)?s.items:[];},
"validateMedia":function(s){return [...registryMediaProblems(s.images===undefined?[]:s.images),...(s.image===undefined?[]:projectPathProblems(s.image,'image path'))];},
"validate":function validate(s){
      const errors=[...this.validateMedia(s)],items=this.items(s);
      if(s.images&&s.images.length!==items.length)errors.push(`images: ${s.images.length}; one for each item (${items.length}), in order`);
      items.forEach((item,i)=>{if(item?.color!==undefined&&!/^#[0-9a-f]{6}$/i.test(item.color))errors.push(`items[${i}].color: a #hex colour`);});
      if(s.image&&!s.text)errors.push('image: the logo before the line; give text');
      if(Number.isFinite(s.beats)&&(s.beats<4||s.beats>8))errors.push('beats: 4 to 8');
      if(Number.isFinite(s.beats)&&items.length>s.beats*2+2)errors.push(`items: ${items.length}; in ${s.beats} beats at most ${s.beats*2+2} can be read`);
      if(Number.isFinite(s.land)&&Number.isFinite(s.beats)&&s.land>s.beats-.5)errors.push(`land: ${s.land}; at least half a beat before the scene's end (${s.beats} beats)`);
      return errors;
    },
// The drum turns from a little before its first name to the line it stops on, in one move; every name sounds
// as it passes the middle.
"turnedTo":function turnedTo(t,l){
      const x=Math.min(1,Math.max(0,l/t.land)),k=x<.5?4*x**3:1-(-2*x+2)**3/2;
      return t.from+(t.end-t.from)*k;
    },
"times":function times(s,len,beat){
      const b=Number.isFinite(beat)&&beat>0?beat:len/6,n=this.items(s).length;
      const land=Number.isFinite(s.land)?Math.min(s.land*b,len-.1):Math.max(b,Math.min(len-.3,Math.round(len*.74/(b/2))*(b/2)));
      return {land,from:-.4,end:s.text?n+1.3:n-1};
    },
"sounds":function sounds(s,len,cue,beat){
      const t=this.times(s,len,beat),n=this.items(s).length;
      for(let i=0;i<n;i++){let lo=0,hi=t.land;for(let k=0;k<24;k++){const m=(lo+hi)/2;if(this.turnedTo(t,m)<i)lo=m;else hi=m;}if(hi<t.land-.05)cue(hi,'click',.3);}
      cue(t.land,'pop',.6);
    }}
,"chat-thread":{
"signature":true,
"section":"UI",
// A conversation in a messenger on a phone, cut like an edit (scenes/chat-thread.mjs, thread.mjs). The measures, the
// motion and the camera's rules are ported from Tella's iMessage skills (SOURCE.json).
"copyFields":["messages","name"],
"previewVariants":["theme","frame","finish","camera","react"],
"fields":{
  "messages":{"kind":"array","min":2,"max":12,"of":{"kind":"object","fields":{
    "me":{"kind":"bool","optional":true},
    "from":{"kind":"string","min":1,"max":16,"optional":true},
    "text":{"kind":"string","min":1,"max":90,"optional":true},
    "image":{"kind":"string","min":1,"max":300,"optional":true},
    "images":{"kind":"array","min":2,"max":2,"optional":true,"of":{"kind":"string","min":1,"max":300}},
    "place":{"kind":"object","optional":true,"fields":{"name":{"kind":"string","min":1,"max":22},"address":{"kind":"string","min":1,"max":34}}}}}},
  "name":{"kind":"string","min":1,"max":18},
  "avatar":{"kind":"string","min":1,"max":300,"optional":true},
  "people":{"kind":"array","min":1,"max":8,"optional":true,"of":{"kind":"object","fields":{
    "name":{"kind":"string","min":1,"max":16},
    "avatar":{"kind":"string","min":1,"max":300}}}},
  "theme":{"kind":"enum","values":["light","dark"],"optional":true},
  "frame":{"kind":"enum","values":["phone","none"],"optional":true},
  "finish":{"kind":"enum","values":["silver","graphite","orange","blue"],"optional":true},
  "camera":{"kind":"enum","values":["edit","still"],"optional":true},
  "react":{"kind":"enum","values":["heart","like","haha","wow","none"],"optional":true},
  "typed":{"kind":"bool","optional":true},
  "status":{"kind":"string","min":1,"max":14,"optional":true},
  "placeholder":{"kind":"string","min":1,"max":16,"optional":true},
  "clock":{"kind":"string","min":3,"max":5,"optional":true}
},
"guide":"chat-thread {messages[2-12 {me?, from?, text?, image?, images?, place?}], name, avatar?, people?, theme?, frame?, finish?, camera?, react?, typed?, status?, placeholder?, clock?}: a conversation in a messenger on a phone, cut like an edit. The phone stands whole, then the camera cuts to a close-up of each message a little before it arrives, glides to the reply under it, stands back when the thread scrolls and ends on the whole phone. Typing dots come before a received message; the last message, if it is mine, is typed into the field letter by letter and sent, the word under it appears and a reaction lands on it. messages = the conversation in order: me: true is mine (on the right, in the film's accent), without it theirs (on the left, grey); text up to 90 characters (three lines); image = a picture sent instead of words, images = two side by side, place = {name, address}, a place shared as a card with a drawn map (a name up to 22 characters, an address up to 34; only a place the user named, and never invent the address of a real business). A group chat: give from (who writes, up to 16 characters) on every message that is not mine, and each of them gets a name and a picture of their initial. name = who the conversation is with, or the group's name, up to 18 characters. Everybody has a face without your doing anything: a drawn one picked by their name, the same for the same name. avatar = their face when it should fit the person: one of the kit's drawn faces by name, w1 to w12 (long hair) or m1 to m12 (short hair; m2, m4, m6, m8, m10 with a beard or a moustache), or their own picture (a photo of a person is cut round the face). people = in a group, the faces of those who write: [{name, avatar}], name as in from, avatar as above. A group's own picture is its initial unless avatar is given. theme: light (default) or dark. frame: phone (default) or none, the bare screen. finish: the phone's, silver (default), graphite, orange or blue. camera: edit (default, the cuts and close-ups) or still, the whole phone closing in slowly; a conversation with less than a second a message is still by itself. react: heart (default), like, haha, wow or none: what lands on the last message. typed: false and the last message arrives like the others. status = the word under my last message (default Delivered; write it in the film's language), placeholder = the field's (default Message), clock = the time in the corner (default 9:41). It names no messenger and shows no mark of one. For a conversation with a customer, a story told in texts, a team reacting, what people write to each other about the product. 8-32 beats, at least two beats a message; with three or four a message the camera has time for its close-ups, and a typed reply takes about six more, or it arrives like the others.",
"sample":{"type":"chat-thread","beats":28,"name":"Nora","avatar":"https://motion-fab-share.b-cdn.net/components/chat-thread/nora.webp","messages":[{"text":"Guess where I am right now"},{"me":true,"text":"No way. Send a photo!"},{"text":"Just landed in the Bahamas"},{"image":"https://motion-fab-share.b-cdn.net/components/chat-thread/bahamas-beach.webp"},{"me":true,"text":"Taking the next flight out"}]},
"items":function items(s){return Array.isArray(s.messages)?s.messages:[];},
// The scene has a camera of its own: the look's (a drift, a punch on a cut, a kick on the beat) stays off it.
"still":function still(){return true;},
"validateMedia":function(s){
      const own=path=>CHAT_FACES.includes(path)||PUBLIC_PICTURE.test(path)?[]:projectPathProblems(path,'image path');
      return [...(s.avatar===undefined?[]:own(s.avatar)),...(Array.isArray(s.people)?s.people.flatMap(person=>person?.avatar===undefined?[]:own(person.avatar)):[]),...this.items(s).flatMap(item=>[...(item?.image===undefined?[]:own(item.image)),...(Array.isArray(item?.images)?item.images.flatMap(own):[])])];
    },
"validate":function validate(s){
      const errors=[...this.validateMedia(s)],items=this.items(s);
      items.forEach((item,i)=>{
        const given=['text','image','images','place'].filter(field=>item?.[field]!==undefined);
        if(given.length!==1)errors.push(`messages[${i}]: give text, image, images or place, one of them`);
        if(item?.me&&item.from!==undefined)errors.push(`messages[${i}].from: a message of mine has no name`);
      });
      for(const [field,value] of [['avatar',s.avatar],...(Array.isArray(s.people)?s.people.map((person,i)=>[`people[${i}].avatar`,person?.avatar]):[])])if(typeof value==='string'&&!CHAT_FACES.includes(value)&&!/\.(jpe?g|png|webp|avif|svg)$/i.test(value.split(/[?#]/,1)[0]))errors.push(`${field}: ${value}; one of the kit's faces (w1 to w12, m1 to m12) or a picture (jpg, png, webp, avif, svg)`);
      const theirs=items.filter(item=>item&&!item.me);
      if(theirs.some(item=>item.from!==undefined)&&theirs.some(item=>item.from===undefined))errors.push('messages[].from: in a group every message that is not mine says who writes');
      if(Array.isArray(s.people)){const names=new Set(theirs.map(item=>item.from));s.people.forEach((person,i)=>{if(!names.has(person?.name))errors.push(`people[${i}].name: nobody writes as ${person?.name}; the names of from`);});}
      if(Number.isFinite(s.beats)&&(s.beats<8||s.beats>32))errors.push('beats: 8 to 32');
      if(Number.isFinite(s.beats)&&items.length*2>s.beats)errors.push(`messages: ${items.length}; in ${s.beats} beats at most ${Math.floor(s.beats/2)} can be read`);
      if(s.finish&&s.frame==='none')errors.push('finish: the phone\'s; with frame none there is no phone');
      if(s.typed&&items.length&&!(items.at(-1)?.me&&items.at(-1)?.text))errors.push('typed: the last message is typed when it is mine and has text');
      return errors;
    },
// The first message lands a beat in and the rest a steady step apart, as many whole beats as leave the end its
// room: the word under the last message, the reaction a beat or so after it, and the phone whole again. A reply
// that is typed has a longer step of its own: the message before it is looked at first (a picture longer than
// words), then the camera goes to the field and the letters come at the pace of a hand.
"times":function times(s,len,beat){
      const b=Number.isFinite(beat)&&beat>0?beat:len/8,m=this.items(s),n=m.length,last=m[n-1]||{},grid=b/2;
      const reacts=s.react!=='none',lead=b,after=Math.max(2,Math.ceil(.8/grid-1e-6))*grid,end=reacts?after+Math.max(1,b):Math.max(1,b);
      const steps=[4*b,3*b,2*b,1.5*b,b,grid],typing=Math.min(2.4,Math.max(.6,String(last.text??'').length/16));
      const look=m[n-2]&&m[n-2].text===undefined?1.4:1.1,own=Math.ceil((look+.3+typing+.36)/grid-1e-6)*grid;
      let typed=false,every,gap;
      if(last.me&&last.text&&s.typed!==false&&n>1){
        // Not at the price of the conversation before it: with less than a second a message the reply arrives like the others.
        every=n>2?steps.find(step=>step>=Math.max(b,1)-1e-9&&lead+(n-2)*step+Math.max(own,step)<=len-end):b;
        typed=every!==undefined&&lead+(n-2)*every+Math.max(own,every)<=len-end;
        gap=typed?Math.max(own,every):undefined;
      }
      if(!typed){every=n>1?(steps.find(step=>lead+(n-1)*step<=len-end)??grid):b;gap=every;}
      const at=m.map((_,i)=>i<n-1||n<2?lead+i*every:lead+(n-2)*every+gap);
      const dots=m.map((item,i)=>{const room=i?at[i]-at[i-1]:lead;return !item?.me&&room>=.8?at[i]-Math.min(1.1,room*.55):undefined;});
      const typeTo=at[n-1]-.36,typeFrom=typeTo-typing;
      const react=reacts?at[n-1]+after:undefined;
      return {every,at,dots,typed,typeFrom:typed?typeFrom:undefined,typeTo:typed?typeTo:undefined,status:last.me?at[n-1]+.45:undefined,react,out:Math.min(len-.4,(react??at[n-1])+Math.max(.9,b))};
    },
"sounds":function sounds(s,len,cue,beat){
      const t=this.times(s,len,beat),m=this.items(s);
      m.forEach((item,i)=>cue(t.at[i],item.me?'whoosh':'pop',item.me?.35:.5));
      if(t.typed){const text=String(m.at(-1).text),n=Math.min(text.length,40);for(let i=0;i<n;i++)if(text[Math.floor(i*text.length/n)]!==' ')cue(t.typeFrom+(t.typeTo-t.typeFrom)*i/n,'type',.3);}
      if(t.react!==undefined)cue(t.react,'tick',.45);
    }}
,"social-post":{
"section":"UI",
// A post of a social network as a screenshot of it, read by a camera that cuts and glides (scenes/social-post.mjs,
// post.mjs). The camera is the chat thread's; the marks of the networks are simple-icons'.
"copyFields":["posts"],
"previewVariants":["network","theme","camera"],
"fields":{
  "posts":{"kind":"array","min":1,"max":4,"of":{"kind":"object","fields":{
    "name":{"kind":"string","min":1,"max":24},
    "handle":{"kind":"string","min":1,"max":16,"optional":true},
    "avatar":{"kind":"string","min":1,"max":300,"optional":true},
    "verified":{"kind":"bool","optional":true},
    "time":{"kind":"string","min":1,"max":8,"optional":true},
    "text":{"kind":"string","min":1,"max":280,"optional":true},
    "highlight":{"kind":"string","min":1,"max":60,"optional":true},
    "image":{"kind":"string","min":1,"max":300,"optional":true},
    "images":{"kind":"array","min":2,"max":2,"optional":true,"of":{"kind":"string","min":1,"max":300}},
    "replies":{"kind":"string","min":1,"max":6,"optional":true},
    "reposts":{"kind":"string","min":1,"max":6,"optional":true},
    "likes":{"kind":"string","min":1,"max":6,"optional":true},
    "views":{"kind":"string","min":1,"max":6,"optional":true},
    "shares":{"kind":"string","min":1,"max":6,"optional":true}}}},
  "network":{"kind":"enum","values":["x","threads"],"optional":true},
  "theme":{"kind":"enum","values":["light","dark"],"optional":true},
  "camera":{"kind":"enum","values":["edit","still"],"optional":true},
  "like":{"kind":"bool","optional":true}
},
"guide":"social-post {posts[1-4 {name, handle?, avatar?, verified?, time?, text?, highlight?, image?, images?, replies?, reposts?, likes?, views?, shares?}], network?, theme?, camera?, like?}: a post of a social network shown as a screenshot of it: a card with who wrote it, their picture, the words, a picture under them and the counts, with the network's own mark in its corner. The card stands whole, then the camera cuts to a close-up of the words, glides down to the picture, goes to the heart as it is pressed and stands back on the whole card. network: x (default) or threads; each is drawn as that network looks. posts = one post, or up to four tied by a line as a thread or a post with its replies, read one after another. name = who wrote it, up to 24 characters; handle = their name after the @, up to 16 (write it without the @); verified: true for the blue tick; time = what stands after the name, such as 2h or Dec 3. text up to 280 characters; a name with @, a tag with # and a link in it take the network's blue by themselves. highlight = a few words of the text, exactly as written there, that a marker runs under while the camera is on them (in the film's accent, or a marker's yellow where the accent would not show on the card). image = a picture under the words, images = two side by side; a post needs text or a picture. The counts are written as the network writes them, up to 6 characters (48, 1.2K, 3.4M): replies, reposts, likes, and views on x, shares on threads (a count the network does not show is left out, so a post may carry both); one left out shows its icon alone. Everybody has a face without your doing anything: a drawn one picked by their name. avatar = their face when it should fit: one of the kit's drawn faces, w1 to w12 (long hair) or m1 to m12 (short hair), or their own picture or logo. theme: light (default) or dark. camera: edit (default, the cuts and close-ups) or still, the whole card closing in slowly. like: false and nobody presses the heart of the last post. It looks like a real screenshot, so it shows only a post the user gave or asked for in these words: never make up a post of a real person, a real company or a real account, and never put words into the mouth of somebody who did not say them; for an invented example invent the author too. For what people say about the product, a launch announced, a founder's line, a customer's praise, a reaction that went round. 6-32 beats: three for each thing the camera reads (one post alone: its words, and its picture; several: each post) and three more.",
"sample":{"type":"social-post","beats":16,"network":"x","posts":[{"name":"Maya Okafor","handle":"mayabuilds","verified":true,"time":"2h","text":"Cut our launch video in an afternoon with @nookapp. No editor, no timeline, just the story.","highlight":"in an afternoon","image":"https://motion-fab-share.b-cdn.net/components/glass/bahamas.webp","replies":"48","reposts":"312","likes":"2847","views":"96K"}]},
"items":function items(s){return Array.isArray(s.posts)?s.posts:[];},
// What the camera reads, in order: the parts of one post (its words, its picture), or every post of several.
"looks":function looks(s){const m=this.items(s);return m.length>1?m.length:1+(m[0]&&m[0].text!==undefined&&(m[0].image!==undefined||m[0].images!==undefined)?1:0);},
// The scene has a camera of its own: the look's stays off it.
"still":function still(){return true;},
"validateMedia":function(s){
      const own=path=>CHAT_FACES.includes(path)||PUBLIC_PICTURE.test(path)?[]:projectPathProblems(path,'image path');
      return this.items(s).flatMap(item=>[...(item?.avatar===undefined?[]:own(item.avatar)),...(item?.image===undefined?[]:own(item.image)),...(Array.isArray(item?.images)?item.images.flatMap(own):[])]);
    },
"validate":function validate(s){
      const errors=[...this.validateMedia(s)],items=this.items(s);
      items.forEach((item,i)=>{
        if(item?.text===undefined&&item?.image===undefined&&item?.images===undefined)errors.push(`posts[${i}]: a post needs text or a picture`);
        if(item?.image!==undefined&&item?.images!==undefined)errors.push(`posts[${i}]: give image or images, one of them`);
        if(item?.highlight!==undefined&&!String(item.text??'').includes(item.highlight))errors.push(`posts[${i}].highlight: ${item.highlight}; words of the post's text, exactly as written there`);
        if(typeof item?.handle==='string'&&!/^@?[\p{L}\p{N}_.]+$/u.test(item.handle))errors.push(`posts[${i}].handle: ${item.handle}; letters, digits, _ and . with no spaces`);
        if(typeof item?.avatar==='string'&&!CHAT_FACES.includes(item.avatar)&&!/\.(jpe?g|png|webp|avif|svg)$/i.test(item.avatar.split(/[?#]/,1)[0]))errors.push(`posts[${i}].avatar: ${item.avatar}; one of the kit's faces (w1 to w12, m1 to m12) or a picture (jpg, png, webp, avif, svg)`);
      });
      if(Number.isFinite(s.beats)&&(s.beats<6||s.beats>32))errors.push('beats: 6 to 32');
      const needs=this.looks(s)*3+3;
      if(Number.isFinite(s.beats)&&s.beats>=6&&needs>s.beats)errors.push(`beats: ${s.beats}; the camera reads ${this.looks(s)} thing${this.looks(s)>1?'s':''} here, which takes ${needs} beats at least`);
      return errors;
    },
// The card stands whole for a beat, then the camera comes to each thing it reads a steady step apart, as many
// half beats as leave the end its room: the heart pressed one step after the last, and the card whole again.
// The marker runs under a post's words half a beat or so after the camera has come to them.
"times":function times(s,len,beat){
      const b=Number.isFinite(beat)&&beat>0?beat:len/8,m=this.items(s),n=this.looks(s),grid=b/2,likes=s.like!==false;
      const lead=Math.max(b,Math.ceil(.7/grid-1e-6)*grid),end=Math.max(1,Math.ceil(.9/grid-1e-6)*grid),tail=.5;
      const every=Math.min(6*b,Math.max(grid,Math.floor((len-tail-end-lead)/n/grid+1e-6)*grid));
      const looks=Array.from({length:n},(_,i)=>lead+i*every);
      const like=likes?lead+n*every:undefined,wait=Math.max(grid,Math.ceil(.4/grid-1e-6)*grid);
      const marks=m.map((item,i)=>item&&item.highlight!==undefined?looks[m.length>1?i:0]+Math.min(wait,every/2):undefined);
      return {every,looks,marks,like,out:Math.min(len-tail,(like??looks[n-1]+every)+end)};
    },
"sounds":function sounds(s,len,cue,beat){
      const t=this.times(s,len,beat);
      if(s.camera!=='still')t.looks.forEach((at,i)=>cue(at,'whoosh',i?.22:.35));
      for(const at of t.marks)if(at!==undefined)cue(at,'tick',.4);
      if(t.like!==undefined)cue(t.like,'pop',.6);
    }}
,"social-profile":{
"section":"UI",
// A profile of a social network on a phone, read by a camera that cuts and glides (scenes/social-profile.mjs,
// profile.mjs). The phone and the camera are the chat thread's; the measures are ours.
"copyFields":["name","bio"],
"previewVariants":["network","theme","frame","finish","camera"],
"fields":{
  "name":{"kind":"string","min":1,"max":30},
  "handle":{"kind":"string","min":1,"max":24,"optional":true},
  "avatar":{"kind":"string","min":1,"max":300,"optional":true},
  "verified":{"kind":"bool","optional":true},
  "category":{"kind":"string","min":1,"max":30,"optional":true},
  "bio":{"kind":"string","min":1,"max":150,"optional":true},
  "highlight":{"kind":"string","min":1,"max":40,"optional":true},
  "link":{"kind":"string","min":1,"max":34,"optional":true},
  "posts":{"kind":"string","min":1,"max":7,"optional":true},
  "followers":{"kind":"string","min":1,"max":7,"optional":true},
  "following":{"kind":"string","min":1,"max":7,"optional":true},
  "rise":{"kind":"string","min":1,"max":7,"optional":true},
  "cover":{"kind":"string","min":1,"max":300,"optional":true},
  "details":{"kind":"array","min":1,"max":3,"optional":true,"of":{"kind":"object","fields":{
    "icon":{"kind":"enum","values":["work","study","home","place","heart","clock"]},
    "text":{"kind":"string","min":1,"max":34}}}},
  "highlights":{"kind":"array","min":1,"max":5,"optional":true,"of":{"kind":"object","fields":{
    "title":{"kind":"string","min":1,"max":9},
    "image":{"kind":"string","min":1,"max":300,"optional":true}}}},
  "photos":{"kind":"array","min":3,"max":9,"optional":true,"of":{"kind":"string","min":1,"max":300}},
  "network":{"kind":"enum","values":["instagram","facebook"],"optional":true},
  "theme":{"kind":"enum","values":["light","dark"],"optional":true},
  "frame":{"kind":"enum","values":["phone","none"],"optional":true},
  "finish":{"kind":"enum","values":["silver","graphite","orange","blue"],"optional":true},
  "camera":{"kind":"enum","values":["edit","still"],"optional":true},
  "story":{"kind":"bool","optional":true},
  "follow":{"kind":"bool","optional":true},
  "words":{"kind":"object","optional":true,"fields":{
    "posts":{"kind":"string","min":1,"max":14,"optional":true},
    "followers":{"kind":"string","min":1,"max":14,"optional":true},
    "following":{"kind":"string","min":1,"max":14,"optional":true},
    "follow":{"kind":"string","min":1,"max":14,"optional":true},
    "followed":{"kind":"string","min":1,"max":14,"optional":true},
    "message":{"kind":"string","min":1,"max":14,"optional":true},
    "about":{"kind":"string","min":1,"max":14,"optional":true},
    "photos":{"kind":"string","min":1,"max":14,"optional":true}}},
  "clock":{"kind":"string","min":3,"max":5,"optional":true}
},
"guide":"social-profile {name, handle?, avatar?, verified?, category?, bio?, highlight?, link?, posts?, followers?, rise?, following?, highlights?, photos?, cover?, details?, network?, theme?, frame?, finish?, camera?, story?, follow?, words?, clock?}: somebody's profile in a social network, on a phone: their picture, their counts, a few words about them, the button that follows them and their pictures. The phone stands whole, then the camera cuts to who it is while the ring of a story closes around the picture, glides down to the words about them, stays on the button as it is pressed and turns quiet, and stands back while the page scrolls up to the pictures, which land one by one. network: instagram (default) or facebook; each is drawn as that app looks. name = who it is, up to 30 characters; handle = their name after the @, up to 24 (write it without the @), which instagram shows at the top; verified: true for the blue tick; category = what they are, in grey (Digital creator, Software company), up to 30. bio = the words about them, up to 150 characters and four lines (a line break is \\n); a name with @, a tag with # and a link in it take the app's colour by themselves; highlight = a few words of the bio, exactly as written there, that a marker in the film's accent runs under. link = where they send people (nook.app/maya), up to 34. The counts are written as the app writes them, up to 7 characters (248, 12.4K, 3.1M): posts, followers, following. rise = the count the followers start from (9,870, or 2.1K): the number runs up from it to followers while the camera is on it, for an account that grew; write both in digits, with K or M if any. A count of followers that is a plain whole number takes one more as the button is pressed. photos = their pictures, 3 to 9, the user's own or generated for this film; without them the tiles are plain, in the film's colour, and the camera does not go to them. Each app shows what it has, and what only the other has is left out, so the same profile can be shown in either. Instagram alone: posts, and highlights = up to 5 kept stories under the buttons, [{title, image?}], a title up to 9 characters. Facebook alone: cover = the wide picture behind the head of the page (without it, the film's colour), and details = up to 3 lines of the introduction, [{icon, text}], icon one of work, study, home, place, heart, clock and text up to 34 characters; link is one more such line. Everybody has a face without your doing anything: a drawn one picked by their name. avatar = their face when it should fit: one of the kit's drawn faces, w1 to w12 (long hair) or m1 to m12 (short hair), or their own picture or logo. theme: light (default) or dark. frame: phone (default) or none, the bare screen; finish: the phone's, silver (default), graphite, orange or blue. camera: edit (default, the cuts and close-ups) or still, the whole phone closing in slowly. story: false and no ring stands around the picture. follow: false and nobody presses the button. words = the app's own words in the film's language when it is not English, any of {posts, followers, following, follow, followed, message, about, photos}, each up to 14 characters (followed is the button once pressed: Following). clock = the time in the corner (default 9:41). It looks like the real app, so it shows only an account the user gave or asked for in these words: never make up the profile, the numbers or the words of a real person or a real company; for an invented example invent the person too. For a creator or a brand introduced, an account that grew, a call to follow at the end, who is behind the product. 6-32 beats: two for each thing the camera reads (who it is; the words, if there are any; the button; on facebook the introduction; the pictures, if given) and three more.",
"sample":{"type":"social-profile","beats":20,"network":"instagram","name":"Maya Okafor","handle":"mayabuilds","verified":true,"category":"Digital creator","bio":"Building @nookapp in public.\nShort films about how products get made.","highlight":"in public","link":"nook.app/maya","posts":"248","followers":"12.4K","rise":"9,870","following":"312","highlights":[{"title":"Launch","image":"https://motion-fab-share.b-cdn.net/components/social-profile/storyboard.webp"},{"title":"Studio","image":"https://motion-fab-share.b-cdn.net/components/social-profile/studio.webp"},{"title":"Travel","image":"https://motion-fab-share.b-cdn.net/components/social-profile/cove.webp"},{"title":"Making","image":"https://motion-fab-share.b-cdn.net/components/social-profile/workshop.webp"}],"photos":["https://motion-fab-share.b-cdn.net/components/social-profile/desk.webp","https://motion-fab-share.b-cdn.net/components/social-profile/street.webp","https://motion-fab-share.b-cdn.net/components/social-profile/flatlay.webp","https://motion-fab-share.b-cdn.net/components/social-profile/rooftop.webp","https://motion-fab-share.b-cdn.net/components/social-profile/cafe.webp","https://motion-fab-share.b-cdn.net/components/social-profile/studio.webp"]},
// What the camera reads, in order: who it is, the words about them, the button, facebook's introduction, the pictures.
"kinds":function kinds(s){
      const fb=s.network==='facebook',some=list=>Array.isArray(list)&&list.length>0,k=['head'];
      if(s.bio!==undefined||s.category!==undefined||(!fb&&s.link!==undefined))k.push('bio');
      if(s.follow!==false)k.push('follow');
      if(fb&&(some(s.details)||s.link!==undefined))k.push('about');
      if(some(s.photos)||(!fb&&some(s.highlights)))k.push('grid');
      return k;
    },
// A count as a number: 12.4K is 12400, 9,870 is 9870. Not a number when it is not written in digits.
"count":function count(text){
      const m=/^(\d[\d.,\s ]*)([KkMmBb])?$/.exec(String(text).trim());
      if(!m)return NaN;
      const digits=m[1].replace(/[\s ]/g,'');
      return m[2]?parseFloat(digits.replace(',','.'))*{k:1e3,m:1e6,b:1e9}[m[2].toLowerCase()]:parseFloat(digits.replace(/[.,]/g,''));
    },
// The scene has a camera of its own: the look's stays off it.
"still":function still(){return true;},
"validateMedia":function(s){
      const own=path=>CHAT_FACES.includes(path)||PUBLIC_PICTURE.test(path)?[]:projectPathProblems(path,'image path');
      return [s.avatar,s.cover,...(Array.isArray(s.photos)?s.photos:[]),...(Array.isArray(s.highlights)?s.highlights.map(item=>item?.image):[])].filter(path=>path!==undefined).flatMap(own);
    },
"validate":function validate(s){
      const errors=[...this.validateMedia(s)];
      if(typeof s.avatar==='string'&&!CHAT_FACES.includes(s.avatar)&&!/\.(jpe?g|png|webp|avif|svg)$/i.test(s.avatar.split(/[?#]/,1)[0]))errors.push(`avatar: ${s.avatar}; one of the kit's faces (w1 to w12, m1 to m12) or a picture (jpg, png, webp, avif, svg)`);
      if(typeof s.handle==='string'&&!/^@?[\p{L}\p{N}_.]+$/u.test(s.handle))errors.push(`handle: ${s.handle}; letters, digits, _ and . with no spaces`);
      if(typeof s.bio==='string'&&s.bio.split('\n').length>4)errors.push('bio: four lines at most');
      if(s.highlight!==undefined&&!String(s.bio??'').includes(s.highlight))errors.push(`highlight: ${s.highlight}; words of the bio, exactly as written there`);
      if(s.rise!==undefined){
        const from=this.count(s.rise),to=this.count(s.followers??'');
        if(s.followers===undefined)errors.push('rise: it runs up to followers; give followers too');
        else if(!Number.isFinite(from)||!Number.isFinite(to))errors.push(`rise: ${s.rise} to ${s.followers}; write both counts in digits, with K or M if any (9,870 and 12.4K)`);
        else if(from>=to)errors.push(`rise: ${s.rise}; the count the followers start from, less than followers (${s.followers})`);
      }
      if(s.finish&&s.frame==='none')errors.push('finish: the phone\'s; with frame none there is no phone');
      if(Number.isFinite(s.beats)&&(s.beats<6||s.beats>32))errors.push('beats: 6 to 32');
      const reads=this.kinds(s).length,needs=reads*2+3;
      if(Number.isFinite(s.beats)&&s.beats>=6&&needs>s.beats)errors.push(`beats: ${s.beats}; the camera reads ${reads} things here, which takes ${needs} beats at least`);
      return errors;
    },
// The phone stands whole for a beat, then the camera comes to each thing it reads a steady step apart, as many
// half beats as leave the end its room, and stands back. What happens on a thing happens a half beat or so after
// the camera has come to it: the ring closes, the marker runs, the button is pressed. A count that runs up ends on
// a half beat; the kept stories and the pictures land in a row, a quarter of a beat apart, or an eighth or a sixteenth when there is less time.
"times":function times(s,len,beat){
      const b=Number.isFinite(beat)&&beat>0?beat:len/8,grid=b/2,kinds=this.kinds(s),n=kinds.length,some=list=>Array.isArray(list)?list.length:0;
      const lead=Math.max(b,Math.ceil(.7/grid-1e-6)*grid),end=Math.max(1,Math.ceil(.9/grid-1e-6)*grid),tail=.5;
      const every=Math.min(6*b,Math.max(grid,Math.floor((len-tail-end-lead)/n/grid+1e-6)*grid));
      const at=Object.fromEntries(kinds.map((kind,i)=>[kind,lead+i*every]));
      const wait=Math.min(Math.max(grid,Math.ceil(.4/grid-1e-6)*grid),every/2);
      const run=Math.min(every,Math.max(grid,Math.floor(Math.min(2,every*.8)/grid+1e-6)*grid));
      const kept=s.network==='facebook'?0:some(s.highlights),landing=kept+some(s.photos),step=landing?([b/4,b/8].find(part=>landing*part<=every-grid+1e-9)??b/16):0;
      const first=at.grid===undefined?0:at.grid+Math.min(grid,every/2);
      return {every,kinds,at,
        ring:s.story!==false?at.head+wait:undefined,
        riseFrom:s.rise!==undefined?at.head+Math.min(.15,run/2):undefined,riseTo:s.rise!==undefined?at.head+run:undefined,
        mark:at.bio!==undefined&&s.highlight!==undefined?at.bio+wait:undefined,
        press:at.follow!==undefined?at.follow+wait:undefined,
        pops:{highlights:Array.from({length:at.grid===undefined?0:kept},(_,i)=>first+i*step),tiles:Array.from({length:at.grid===undefined?0:some(s.photos)},(_,i)=>first+(kept+i)*step)},
        out:Math.min(len-tail,lead+n*every)};
    },
"sounds":function sounds(s,len,cue,beat){
      const t=this.times(s,len,beat),b=Number.isFinite(beat)&&beat>0?beat:len/8;
      if(s.camera!=='still')t.kinds.forEach((kind,i)=>cue(t.at[kind],'whoosh',i?.22:.35));
      if(t.ring!==undefined)cue(t.ring,'tick',.4);
      if(t.riseTo!==undefined){for(let at=Math.ceil(t.riseFrom/(b/4)+1e-6)*(b/4);at<t.riseTo-1e-6;at+=b/4)cue(at,'type',.25);cue(t.riseTo,'chime',.45);}
      if(t.mark!==undefined)cue(t.mark,'tick',.4);
      if(t.press!==undefined)cue(t.press,'click',.6);
      [...t.pops.highlights,...t.pops.tiles].forEach((at,i)=>{if(i%2===0)cue(at,'tick',.28);});
    }}
,"doc-open":{
"signature":true,
"section":"UI",
// A file opened from a computer's desktop and read: the pointer double-clicks it, a viewer's window grows
// out of its icon, the document is leafed through, and the camera closes in on a place of a page, where
// a marker goes over the words (scenes/doc-open.mjs; the desktop is desk.mjs, the window, the leafing,
// the pointer and the camera's shots document.mjs). Ours from scratch; it names no system and no viewer.
"copyFields":["file","pages","mark"],
"previewVariants":["theme"],
"fields":{
  "file":{"kind":"string","min":1,"max":22},
  "pages":{"kind":"array","min":1,"max":8,"of":{"kind":"object","fields":{
    "title":{"kind":"string","min":1,"max":60,"optional":true},
    "text":{"kind":"string","min":1,"max":700,"optional":true},
    "list":{"kind":"array","min":1,"max":6,"optional":true,"of":{"kind":"string","min":1,"max":90}},
    "figure":{"kind":"string","min":1,"max":300,"optional":true},
    "caption":{"kind":"string","min":1,"max":80,"optional":true},
    "image":{"kind":"string","min":1,"max":300,"optional":true},
    "draw":{"kind":"string","min":5,"max":300,"optional":true}}}},
  "mark":{"kind":"string","min":2,"max":120,"optional":true},
  "focus":{"kind":"object","optional":true,"fields":{
    "page":{"kind":"number","min":1,"max":8},
    "x":{"kind":"number","min":0,"max":1,"optional":true},
    "y":{"kind":"number","min":0,"max":1,"optional":true},
    "w":{"kind":"number","min":0.1,"max":1,"optional":true},
    "h":{"kind":"number","min":0.05,"max":1,"optional":true}}},
  "beside":{"kind":"array","min":0,"max":3,"optional":true,"of":{"kind":"object","fields":{
    "name":{"kind":"string","min":1,"max":16},
    "kind":{"kind":"enum","values":DESK_KINDS}}}},
  "apps":{"kind":"array","min":3,"max":9,"optional":true,"of":{"kind":"enum","values":DOCK_APPS}},
  "app":{"kind":"string","min":1,"max":14,"optional":true},
  "theme":{"kind":"enum","values":["dark","light"],"optional":true},
  "clock":{"kind":"string","min":3,"max":5,"optional":true},
  "pointer":{"kind":"bool","optional":true},
  "enter":{"kind":"enum","values":["show","stood"],"optional":true}
},
"guide":"doc-open {file, pages[1-8 {title?, text?, list?, figure?, caption?, image?, draw?}], mark?, focus?, beside?, apps?, app?, theme?, clock?, pointer?, enter?}: a document opened on a computer and read. A desktop stands: a wallpaper in the film's colours, a bar along the top, a dock, a few files. A mouse pointer comes to one file and double-clicks it, a viewer's window grows out of its icon, the document is leafed page by page down to the place that matters, and the camera closes in on it while a marker goes over the words. file = the file's name as it is written under its icon and in the window's title, up to 22 characters (Report.pdf). pages = the document, in order. A written page: title (up to 60 characters), text (up to 700; a new line starts a paragraph), list (up to 6 lines of 90), figure (a picture of the project inside the page) with its caption; what is left of the sheet is filled with grey lines, as text one does not read, and a page given as {} is all such lines. image in their place: the whole page as one picture (a page of the user's own PDF, a scan, a screenshot of a document), cropped to the sheet. draw in their place: a module of yours that draws the page, 1240 x 1754 (see `draw`). mark = the words the camera comes to and the marker goes over: write them exactly as they stand in a page's title, text, list or caption, a phrase of two to twelve words; the document is leafed to their page, so put them on a later page for more leafing. Without mark, focus says where the camera goes: {page} counted from 1, and for a page that is a picture the part of it to read, x, y, w, h as shares of the sheet (0 to 1). Without both it goes to the first lines of the last written page. beside = up to three other files on the desktop, {name, kind: folder, image or doc}; apps = the dock's icons by name, as in dock-launch. app = the viewer's name in the bar (default Viewer; write it in the film's language). theme: the viewer's, dark (default) or light; the pages are white in both. clock = the time in the bar (default 9:41). pointer: false and nobody is seen: the file opens by itself. Right after laptop3d with exit \"into\" (and no image, video or draw) the laptop's screen shows this very desktop and the picture goes into it: the two scenes are one, nothing to repeat. Only what the user's document says: never invent the numbers, names or clauses of a real document. For a contract, a report, a brief, a résumé, a research paper, an invoice, terms nobody reads: a document found, opened and one line of it shown. 12-28 beats: about ten for the opening and the reading, and one for every page leafed.",
"sample":{"type":"doc-open","beats":16,"file":"Report.pdf","mark":"up 38% on last year","pages":[
  {"title":"Annual report","text":"A summary of the year for the board and the team.\nPrepared by the finance group."},
  {},
  {"title":"Revenue","text":"Recurring revenue closed the year up 38% on last year, the strongest growth since launch.","list":["New customers in 14 countries","Churn under two percent"]}]},
"items":function items(s){return Array.isArray(s.pages)?s.pages:[];},
// The scene has a camera of its own: the look's (a drift, a punch on a cut, a kick on the beat) stays off it.
"still":function still(){return true;},
// What a page is: a picture of a whole page, a module that draws it, or written (or left to grey lines).
"kindOf":function kindOf(page){return page?.image!==undefined?'image':page?.draw!==undefined?'draw':'written';},
// Where the marked words stand: the first place, in order, that holds them as they are written.
"markPlace":function markPlace(s){
      if(typeof s.mark!=='string')return null;
      const pages=this.items(s);
      for(let page=0;page<pages.length;page++){
        const item=pages[page]??{};
        if(this.kindOf(item)!=='written')continue;
        const places=[['title',item.title],...String(item.text??'').split('\n').map((line,i)=>[`text.${i}`,item.text===undefined?undefined:line]),...(Array.isArray(item.list)?item.list.map((line,i)=>[`list.${i}`,line]):[]),['caption',item.caption]];
        for(const [field,value] of places){const from=typeof value==='string'?value.indexOf(s.mark):-1;if(from>=0)return {page,field,from};}
      }
      return null;
    },
// The page the document is leafed to, from 0: the marked words', the one focus names, else the last written one.
"focusPage":function focusPage(s){
      const pages=this.items(s),place=this.markPlace(s);
      if(place)return place.page;
      if(Number.isFinite(s.focus?.page))return Math.max(0,Math.min(pages.length-1,Math.round(s.focus.page)-1));
      const written=pages.findLastIndex(page=>this.kindOf(page)==='written'&&page&&['title','text','list','figure'].some(field=>page[field]!==undefined));
      return written>=0?written:Math.max(0,pages.length-1);
    },
"validateMedia":function(s){
      // A picture may also be one of ours on the public CDN, as the examples' are.
      const own=path=>PUBLIC_PICTURE.test(path);
      return this.items(s).flatMap((page,i)=>[['figure','figure path'],['image','image path'],['draw','draw path']].flatMap(([field,said])=>page?.[field]===undefined||(field!=='draw'&&own(page[field]))?[]:projectPathProblems(page[field],`pages[${i}].${said}`)));
    },
"validate":function validate(s){
      const errors=[...this.validateMedia(s)],pages=this.items(s);
      pages.forEach((page,i)=>{
        const whole=['image','draw'].filter(field=>page?.[field]!==undefined),written=['title','text','list','figure','caption'].filter(field=>page?.[field]!==undefined);
        if(whole.length>1)errors.push(`pages[${i}]: a page is one picture (image) or drawn by one module (draw), not both`);
        if(whole.length&&written.length)errors.push(`pages[${i}]: ${whole[0]} is the whole page; give no ${written.join(', ')} with it`);
        if(page?.caption!==undefined&&page.figure===undefined)errors.push(`pages[${i}].caption: the words under a figure; give figure`);
        for(const [field,pattern,kinds] of [['figure',/\.(jpe?g|png|webp|avif|gif|svg)$/i,'a picture (jpg, png, webp, avif, gif, svg)'],['image',/\.(jpe?g|png|webp|avif|gif|svg)$/i,'a picture (jpg, png, webp, avif, gif, svg)'],['draw',/\.mjs$/i,'a module (.mjs) that exports draw']])
          if(typeof page?.[field]==='string'&&!pattern.test(page[field].split(/[?#]/,1)[0]))errors.push(`pages[${i}].${field} must be ${kinds}`);
      });
      if(typeof s.mark==='string'){
        if(!this.markPlace(s))errors.push(`mark: "${s.mark}" stands in no page's title, text, list or caption; write the words exactly as they are there, in one paragraph`);
        else if(s.mark.trim().split(/\s+/u).length>12)errors.push('mark: twelve words at most; a marker goes over a phrase, not a paragraph');
        if(s.focus!==undefined)errors.push('focus: the camera goes to the marked words; give mark or focus');
      }
      if(s.focus!==undefined){
        const page=pages[Math.round(s.focus.page)-1];
        if(Number.isFinite(s.focus.page)&&(!Number.isInteger(s.focus.page)||!page))errors.push(`focus.page: ${s.focus.page}; the document has ${pages.length} page${pages.length===1?'':'s'}, counted from 1`);
        const part=['x','y','w','h'].filter(field=>s.focus[field]!==undefined);
        if(part.length&&part.length<4)errors.push('focus: the part of the page is x, y, w and h together');
        if(part.length===4&&(s.focus.x+s.focus.w>1+1e-9||s.focus.y+s.focus.h>1+1e-9))errors.push('focus: x + w and y + h are within the sheet, 1 at most');
      }
      if(Array.isArray(s.apps)&&new Set(s.apps).size!==s.apps.length)errors.push('apps: every icon once');
      if(Number.isFinite(s.beats)&&(s.beats<12||s.beats>28))errors.push('beats: 12 to 28');
      const leafs=this.focusPage(s);
      if(Number.isFinite(s.beats)&&s.beats>=12&&leafs>s.beats-10)errors.push(`pages: the document is leafed ${leafs} pages down to what is read; in ${s.beats} beats at most ${s.beats-10}. Give more beats or put it on an earlier page`);
      return errors;
    },
// The second press of the double click, the moves of the document and the camera's arrival stand on the half
// beats; the camera's way ends on its beat and begins its own length before. A scene too short for its
// pages leafs them faster rather than read nothing.
"times":function times(s,len,beat){
      const b=Number.isFinite(beat)&&beat>0?beat:len/16,half=b/2,up=x=>Math.ceil(x/half-1e-6)*half;
      const open=up(s.enter==='stood'?1:1.2),click=open-.17,opened=open+.5,leafs=this.focusPage(s),moves=Math.max(1,leafs);
      const way=.9,after=1.3,first=up(opened+.7),latest=Math.max(first+.5+way,len-after);
      // A page every two beats when the scene has the time and what is read is still held long, else every beat, else every half.
      const fits=(step,hold)=>first+(moves-1)*step+.5+way<=len-hold;
      const every=moves<2?b:fits(2*b,2.6)?2*b:fits(b,2)?b:fits(half,after)?half:Math.max(.2,(latest-way-.5-first)/(moves-1));
      const scrolls=Array.from({length:moves},(_,i)=>first+i*every),step=Math.min(.5,Math.max(.2,every*.85));
      const arrive=Math.min(up(scrolls[moves-1]+step+way),Math.max(latest,scrolls[moves-1]+step+.4)),words=typeof s.mark==='string'?s.mark.trim().split(/\s+/u).length:0;
      return {click,open,opened,leafs,scrolls,step,every,leave:arrive-way,arrive,marked:arrive+Math.min(.9,.28+.09*words)};
    },
"sounds":function sounds(s,len,cue,beat){
      const t=this.times(s,len,beat);
      if(s.pointer!==false)cue(t.click,'click',.4);
      cue(t.open,'click',.6);cue(t.open,'whoosh',.4);
      for(let i=0;i<t.leafs;i++)cue(t.scrolls[i],'tick',.4);
      cue(t.leave,'whoosh',.3);
      if(typeof s.mark==='string')cue(t.arrive,'pop',.45);
    }}
,"browser-open":{
"section":"UI",
// A web browser launched from a computer's dock and an address typed into it: the pointer clicks the browser's icon,
// the icon hops, the window grows out of it, the camera comes to the address bar while the address is typed, and the
// page comes in (scenes/browser-open.mjs; the desktop is desk.mjs, the window, the pointer and the camera's shots
// browser.mjs). In a tall frame it is a phone's: a home screen (phone-menu.mjs) whose browser opens over the screen,
// the address typed on a keyboard (keyboard.mjs). Ours from scratch; it names no browser and shows no mark of one.
"copyFields":["url","title"],
"previewVariants":["browser","theme"],
"fields":{
  "url":{"kind":"string","min":3,"max":60},
  "browser":{"kind":"enum","values":["safari","chrome"],"optional":true},
  "image":{"kind":"string","min":1,"max":300,"optional":true},
  "title":{"kind":"string","min":1,"max":40,"optional":true},
  "tab":{"kind":"string","min":1,"max":20,"optional":true},
  "placeholder":{"kind":"string","min":1,"max":40,"optional":true},
  "theme":{"kind":"enum","values":["light","dark"],"optional":true},
  "launch":{"kind":"bool","optional":true},
  "beside":{"kind":"array","min":0,"max":3,"optional":true,"of":{"kind":"object","fields":{
    "name":{"kind":"string","min":1,"max":16},
    "kind":{"kind":"enum","values":DESK_KINDS}}}},
  "apps":{"kind":"array","min":3,"max":8,"optional":true,"of":{"kind":"enum","values":DOCK_APPS}},
  "app":{"kind":"string","min":1,"max":14,"optional":true},
  "clock":{"kind":"string","min":3,"max":5,"optional":true},
  "pointer":{"kind":"bool","optional":true},
  "enter":{"kind":"enum","values":["show","stood"],"optional":true},
  "device":{"kind":"enum","values":["phone","computer"],"optional":true}
},
"guide":"browser-open {url, browser?, image?, title?, tab?, placeholder?, theme?, launch?, beside?, apps?, app?, clock?, pointer?, enter?, device?}: a web browser opened on a computer or a phone and an address typed into it. A desktop stands: a wallpaper in the film's colours, a bar along the top, a few files, a dock. A mouse pointer clicks the browser's icon in the dock, the icon hops, the browser's window grows out of it, the pointer clicks the address bar and the camera comes to it while the address is typed letter by letter, then the page loads and the camera goes back to the whole window. url = what is typed, as a person types it (nook.app, nook.app/pricing), up to 60 characters; once the page is in, the bar shows the site's name. browser: how the window is laid out, \"safari\" (default: one row, the address in its middle, a compass in the dock) or \"chrome\" (a row of tabs over a row with the address at its left, a globe in the dock); it names no browser and shows no mark of one. image = the page: a screenshot of the site (the user's upload, or a picture of the page taken for the film), as wide as the window, taller ones scrolled slowly once the page is in. Without image the page is drawn: the site's name, title as its headline (up to 40 characters; default the site's name) and blocks in the film's colours. tab = the empty tab's name before the page is in (chrome; default New Tab); placeholder = the bar's words before anything is typed (default Search or type a URL); write both in the film's language. theme: the window's, light (default) or dark. launch: false and the window stands open from the start, the scene begins at the address: for a short scene. beside = up to three files on the desktop, {name, kind: folder, image or doc}; apps = the dock's other icons by name, as in dock-launch (the browser's own is put second). app = the name in the bar once the browser is open (default Browser; write it in the film's language). clock = the time in the bar (default 9:41). pointer: false and nobody is seen: the browser opens and the address is typed by themselves. device: where it is opened, \"phone\" or \"computer\"; by default a phone in a tall frame and a computer in any other. On a phone a home screen stands, a finger touches the browser among the apps, it opens over the whole screen, the address is touched, a keyboard rises and the address is typed on it key by key, the key that goes is pressed and the page comes in as a phone shows it (\"safari\": the address at the foot of the screen, taken up over the keyboard; \"chrome\": at its top); a picture of the page is then best taken as wide as a phone's screen. beside, tab and app are a computer's only; apps are the home screen's on a phone. Right after laptop3d with exit \"into\" (and no image, video or draw) the laptop's screen shows this very desktop, the browser's icon in its dock, and the picture goes into it: the two scenes are one, nothing to repeat. For a site or a web app found and opened: a product shown where people meet it, an address to remember, \"just go to\". 9-16 beats; 6-10 with launch false.",
"sample":{"type":"browser-open","beats":12,"url":"nook.app","title":"Book a table in two taps"},
// The scene has a camera of its own: the look's (a drift, a punch on a cut, a kick on the beat) stays off it.
"still":function still(){return true;},
"validateMedia":function(s){
      if(s.image===undefined)return [];
      return PUBLIC_PICTURE.test(s.image)?[]:projectPathProblems(s.image,'image path');
    },
"validate":function validate(s){
      const errors=[...this.validateMedia(s)];
      if(typeof s.image==='string'&&!/\.(jpe?g|png|webp|avif|gif|svg)$/i.test(s.image.split(/[?#]/,1)[0]))errors.push('image must be a picture (jpg, png, webp, avif, gif, svg)');
      if(typeof s.url==='string'&&(/\s/.test(s.url.trim())||!/\.[a-z\d-]{2,}(?:[/?#:]|$)/i.test(s.url.trim().replace(/^[a-z][\w+.-]*:\/\//i,''))))errors.push(`url: "${s.url}" is no address; write a site as it is typed, such as nook.app or nook.app/pricing`);
      if(Array.isArray(s.apps)&&new Set(s.apps).size!==s.apps.length)errors.push('apps: every icon once');
      if(s.launch===false&&(s.apps!==undefined||s.beside!==undefined))errors.push('launch: false shows no dock to launch from; give no apps or beside');
      const [least,most]=s.launch===false?[6,12]:[9,18];
      if(Number.isFinite(s.beats)&&(s.beats<least||s.beats>most))errors.push(`beats: ${least} to ${most}${s.launch===false?' with launch false':''}`);
      return errors;
    },
// The click on the icon, the window's opening, the click into the bar, the Enter, the page coming in and the camera's
// arrival back stand on the half beats; the typing between takes what a hand takes, faster in a short scene.
"times":function times(s,len,beat){
      const b=Number.isFinite(beat)&&beat>0?beat:len/12,half=b/2,up=x=>Math.ceil(x/half-1e-6)*half;
      const launch=s.launch!==false,n=[...String(s.url??'')].length;
      // The pauses between the moments are a hand's at an easy pace; a scene too short for them (a fast tempo at
      // its fewest beats) takes them shorter, as far as half, so the page is in and seen before the scene ends.
      const plan=f=>{
        const click=launch?up((s.enter==='stood'?.7:.9)*f):undefined,open=launch?click+half:undefined,opened=launch?open+.55*f:0;
        const focus=up(launch?opened+.45*f:f),typeFrom=focus+.2*f;
        const typing=Math.max(.35,Math.min(Math.min(2.2,Math.max(.5,n*.065)),len-typeFrom-2.2));
        const typeTo=typeFrom+typing,enter=up(typeTo+.15*f),shown=up(enter+.45*f),arrive=up(shown+.75*f);
        return {click,open,opened,focus,typeFrom,typeTo,enter,shown,leave:arrive-.65*f,arrive};
      };
      let t=plan(1);
      for(let f=.95;t.arrive>len-.4&&f>=.5-1e-9;f-=.05)t=plan(f);
      return t;
    },
"sounds":function sounds(s,len,cue,beat){
      const t=this.times(s,len,beat),text=[...String(s.url??'')];
      if(s.launch!==false){if(s.pointer!==false)cue(t.click,'click',.5);cue(t.open,'whoosh',.35);}
      if(s.pointer!==false)cue(t.focus,'click',.4);
      text.forEach((ch,i)=>{if(ch!==' ')cue(t.typeFrom+(t.typeTo-t.typeFrom)*i/text.length,'type',.3);});
      cue(t.enter,'click',.55);cue(t.shown,'pop',.4);cue(t.leave,'whoosh',.3);
    }}
,"dock-launch":{
"opener":true,
"signature":true,
"section":"UI",
// A dock of apps that opens, is run along, and launches one, which is gone into
// (scenes/dock-launch.mjs; the icons are Phosphor's,
// dock-icons.mjs). After one move of Apple's Creator Studio film (SOURCE.json).
"icons":DOCK_APPS,
"fields":{
  "image":{"kind":"string","min":1,"max":300,"optional":true},
  ...DOCK_FIELDS,
  "pointer":{"kind":"bool","optional":true},
  "enter":{"kind":"enum","values":["pour","rise","stood"],"optional":true},
  "land":{"kind":"number","min":0.5,"max":5.5,"optional":true}
},
"guide":"dock-launch {apps?, open?, image?, tile?, pointer?, stands?, enter?, land?}: an app launched from a dock, all vector, with no words. The icons pour out of one another and the bar opens under them, a mouse pointer runs along the dock and every icon grows as it passes, it clicks the app it stops at and that icon hops, the dock closes in behind that icon, and the picture goes into it, through a ring of its light, to black, as an app opens. The scene after it is what the app shows: its screen, a recording, the first scene of the demonstration. apps = 4 to 10 icons of the kit's own, by name, in order: notes, photo, voice, paint, cube, chat, map, spark, film, clock, code, globe, compass, music, chart, heart, folder, palette, rocket, bolt, mail, calendar, pen, record, play, image, terminal; without it ten of them. A tall or square film shows the five or seven round the launched one. open = which of them is launched, from 0 (the middle one by default). image = the launched app's own icon: the user's logo or app icon, or an SVG you draw yourself and save in assets/ (a vector stays sharp as the picture goes into it). tile: \"glass\" (default) stands the picture in a tile of dark glass like the others, for a mark with no ground of its own; \"full\" fills the tile with it, for a finished app icon. pointer: false and nobody is seen: the icons grow by themselves. An intro above all: the film's first scene, or the one right after a device whose screen shows the dock (ipad3d, laptop3d), which is then the intro with it. For launching a product among the apps people know, for \"all your tools\", for the way into a demonstration. stands: where the dock stands, \"middle\" (default) or \"bottom\" of the frame; from there the launched icon comes into the middle. enter: how it begins. \"pour\" (default): the icons pour out and the bar opens. \"rise\": the whole dock comes up from under the frame. \"stood\": the dock stands already; it is so by itself after a device whose picture was gone into (ipad3d or laptop3d with exit \"into\"). land: the beat from the scene's start the clicked icon lands on (any number, such as a hit of the music; about two thirds in by default). Never the film's last scene. 3-6 beats; with enter \"stood\" 2-6.",
"sample":{"type":"dock-launch","beats":4},
// The icons of the frame and the one that is launched, among them: a narrow frame shows those around it.
"row":function row(s,ratio){
      const all=Array.isArray(s.apps)&&s.apps.length?s.apps:['chart','photo','pen','film','record','palette','rocket','cube','chat','globe'];
      const open=Math.min(all.length-1,s.open??Math.floor((all.length-1)/2)),room=ratio>1.2?all.length:ratio>.85?7:5;
      if(all.length<=room)return {apps:all,open};
      const from=Math.max(0,Math.min(all.length-room,open-Math.floor(room/2)));
      return {apps:all.slice(from,from+room),open:open-from};
    },
"validateMedia":function(s){return dockIconProblems(s);},
// Where it strikes (compiler/strike.cjs), measured on its frames.
"strike":function strike(){return {edge:'end',at:(scene,len)=>len};},
"validate":function validate(s){
      const errors=dockProblems(s),least=s.enter==='stood'?2:3;
      if(Number.isFinite(s.beats)&&(s.beats<least||s.beats>6))errors.push(`beats: ${least} to 6`);
      if(Number.isFinite(s.land)&&Number.isFinite(s.beats)&&s.land>s.beats-.5)errors.push(`land: ${s.land}; at least half a beat before the scene's end (${s.beats} beats)`);
      return errors;
    },
// The picture is inside the icon as the scene ends, for the next scene to begin there; everything before
// is a share of the way, the hop's landing on a half beat.
"times":function times(s,len,beat){
      const b=Number.isFinite(beat)&&beat>0?beat:len/6,half=b/2;
      const through=len-Math.min(.1,b*.16);
      const stood=s.enter==='stood',land=Number.isFinite(s.land)?Math.min(s.land*b,through-.25):Math.round(through*(stood?.56:.64)/half)*half,launch=land-Math.min(.3,through*.16,land*.3),poured=stood?0:Math.min(through*.18,land*.3);
      return {poured,hover:Math.min(through*(stood?.05:.23),land*.4),launch,land,through,beat:b};
    },
"sounds":function sounds(s,len,cue,beat){
      const t=this.times(s,len,beat);
      if(s.enter!=='stood')cue(0,'whoosh',.4);cue(t.launch,'click',.6);cue(t.land,'pop',.6);cue(t.land+(t.through-t.land)*.35,'whoosh',.6);
    }}
};
export {definitions};
export default definitions;
