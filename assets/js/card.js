import { h } from './dom.js?v=bfa2d669';
import { fill,openSheet } from './sheets.js?v=bfa2d669';
import { avatar } from './avatar.js?v=bfa2d669';
import { drawPicture,saveFile } from './share.js?v=bfa2d669';

// GIF89a with a shared 6 x 7 x 6 palette. Only the sky changes after frame one.
async function movie(view){
  const base=await drawPicture(document.createElement('canvas'),{...view,bare:true});
  const sprite=new Image();
  sprite.src=avatar();
  await sprite.decode();
  const w=432,height=540,c=document.createElement('canvas');
  c.width=w;c.height=height;
  const g=c.getContext('2d',{willReadFrequently:true});
  g.imageSmoothingEnabled=false;
  const out=[],word=n=>out.push(n&255,n>>8),ascii=s=>out.push(...Array.from(s,v=>v.charCodeAt(0)));
  ascii('GIF89a');word(w);word(height);out.push(247,0,0);
  for(let i=0;i<256;i++)out.push(Math.floor(i/42)*51,Math.round(Math.floor(i/6)%7*42.5),i%6*51);
  out.push(33,255,11);ascii('NETSCAPE2.0');out.push(3,1,0,0,0);
  function frame(h){
    const data=g.getImageData(0,0,w,h).data;
    out.push(33,249,4,4,10,0,0,0,44,0,0,0,0);word(w);word(h);out.push(0,8);
    const dict=new Map(),bytes=[];
    let size=9,next=258,bits=0,count=0,prev=-1;
    function emit(code){
      bits|=code<<count;count+=size;
      while(count>=8){bytes.push(bits&255);bits>>>=8;count-=8}
    }
    emit(256);
    for(let i=0;i<data.length;i+=4){
      const p=Math.round(data[i]/51)*42+Math.round(data[i+1]/42.5)*6+Math.round(data[i+2]/51);
      if(prev<0){prev=p;continue}
      const key=prev*256+p;
      if(dict.has(key)){prev=dict.get(key);continue}
      emit(prev);
      if(next===(1<<size)&&size<12)size++;
      if(next<4096)dict.set(key,next++);
      else{emit(256);dict.clear();next=258;size=9}
      prev=p;
    }
    emit(prev);
    if(next===(1<<size)&&size<12)size++;
    emit(257);
    if(count)bytes.push(bits&255);
    for(let k=0;k<bytes.length;k+=255){
      const block=bytes.slice(k,k+255);out.push(block.length,...block);
    }
    out.push(0);
  }
  for(let t=0;t<24;t++){
    g.drawImage(base,0,0,w,height);
    const a=t*Math.PI/12;
    for(let i=0;i<16;i++){
      const x=16+i*59%398,y=53+(i*37+t*5)%120;
      g.fillStyle=['#ffcf40','#fff6ce','#b879ff'][i%3];
      g.fillRect(x,y,i%2?3:6,4);
    }
    g.drawImage(sprite,Math.round(183+36*Math.sin(a)),Math.round(70-17*Math.cos(a)),66,88);
    frame(t?176:height);
    if(t%4===0)await new Promise(r=>setTimeout(r,0));
  }
  out.push(59);
  return new File([new Uint8Array(out)],'tierdrop-'+(view.day||view.deck.id)+'.gif',{type:'image/gif'});
}

export function cardButton(view){
  return h('button',{type:'button',class:'pill animateCard',onclick:async()=>{
    const area=h('div',{class:'film',role:'status'},'Making your scorecard…');
    const dialog=fill('movie','Animated card',area);
    openSheet('movie');
    try{
      const file=await movie(view);
      if(!dialog.open||!area.isConnected)return;
      const url=URL.createObjectURL(file);
      dialog.addEventListener('close',()=>URL.revokeObjectURL(url),{once:true});
      const img=h('img',{width:432,height:540,alt:view.deck.label+' · '+view.result.score+'% Crowd Match'});
      const preview=h('button',{class:'pill',onclick:()=>{
        if(img.hidden){img.src=url;img.hidden=false;preview.textContent='Hide preview'}
        else{img.hidden=true;img.removeAttribute('src');preview.textContent='Play preview'}
      }},'Play preview');
      img.hidden=true;
      area.replaceChildren(img,h('div',{class:'pills'},preview,h('button',{class:'pill',onclick:()=>saveFile(file)},'Save GIF')));
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)preview.click();
    }catch{area.textContent='Couldn’t create the animation. Close and try again.'}
  }},'Animated card');
}
