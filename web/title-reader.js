"use strict";
// Character recognition for unfamiliar live card headers. Fonts are local to the
// device. Templates and corrections only contain descriptors, never the screenshot.
const CardTitle=(()=>{
 const key="xh.card-name-hints.v1";
 function load(){
  try{const rows=JSON.parse(localStorage.getItem(key));return Array.isArray(rows)?rows.filter(t=>typeof t?.title==="string"&&t.title.length<=40&&/^[0-9a-f]{600}$/.test(t.shape)):[]}catch{return []}
 }
 function remember(shape,title){
  if(!shape||!title||title==="未命名直播"||title.length>40||!(/^[0-9a-f]{600}$/.test(shape)))return;
  try{localStorage.setItem(key,JSON.stringify([{shape,title},...load().filter(v=>v.shape!==shape)].slice(0,140)))}catch{}
 }
 function recalled(shape){
   if(!shape)return "";
   let best=.953,title="";
   for(const entry of load()){
    let aa=0,bb=0,ab=0;
    for(let i=0;i<shape.length;i++){
      const a=parseInt(shape[i],16),b=parseInt(entry.shape[i],16);
      aa+=a*a;bb+=b*b;ab+=a*b;
    }
    const q=ab/Math.sqrt(aa*bb||1);if(q>best){best=q;title=entry.title}
   }
   return title;
 }
 function alphabet(){
   let s="，。！？：＋·＆、～《》"+Programs.titles().join("");
   try{
     const buf=[];for(let i=176;i<=247;i++)for(let j=161;j<=254;j++)buf.push(i,j);
     s+=new TextDecoder("gb18030").decode(Uint8Array.from(buf));
   }catch{s+="游戏直播唱歌挑战超级舞蹈聊天派对周末问答声优日常特别演出练习夏季旅行即兴赛新手达人互动舞台夜晚时间剧场美食歌回企划欢乐大作战"}
   return [...new Set(Array.from(s+"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"))].filter(c=>c!=="�"&&c!=="　"&&c!==" ");
 }
 function describe(img,w,x0,x1,y0,y1){
   let l=x1,t=y1,r=x0,b=y0,count=0;
   for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
     if(img[y*w+x]<.44)continue;
     l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x);b=Math.max(b,y);count++;
   }
   if(count<10||b<=t||r<=l)return null;
   const W=r-l+1,H=b-t+1,n=16,a=new Float32Array(n*n);
   for(let j=0;j<n;j++)for(let i=0;i<n;i++){
     let s=0;for(let k=0;k<3;k++)for(let v=0;v<3;v++){
       const x=l+W*(i+(v+.5)/3)/n-.5,y=t+H*(j+(k+.5)/3)/n-.5,X=Math.floor(x),Y=Math.floor(y),fx=x-X,fy=y-Y;
       const p=Y*w+X;
       s+=(1-fy)*((1-fx)*(img[p]||0)+fx*(img[p+1]||0))+fy*((1-fx)*(img[p+w]||0)+fx*(img[p+w+1]||0));
     }
     a[j*n+i]=s/9;
   }
   let avg=0,ss=0;
   for(const x of a)avg+=x/a.length;
   for(let i=0;i<a.length;i++){a[i]-=avg*.93;ss+=a[i]**2}
   const scale=1/Math.sqrt(ss||1);for(let i=0;i<a.length;i++)a[i]*=scale;
   return {a,aspect:Math.log(W/H),height:H};
 }
 const pause=()=>new Promise(r=>setTimeout(r,0));
 let fonts;
 async function build(){
   const dictionary=[],letters=alphabet(),N=44,C=32,B=C*8;
   const canvas=document.createElement("canvas");canvas.width=C*N;canvas.height=N*8;
   const ctx=canvas.getContext("2d",{willReadFrequently:true});
   if(!ctx)return [];
   ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillStyle="#fff";ctx.lineJoin="round";ctx.strokeStyle="#fff";
   for(const style of ['900 35px "Noto Sans SC","Microsoft YaHei",sans-serif','bold 35px "Microsoft YaHei","PingFang SC",sans-serif']){
    ctx.font=style;ctx.lineWidth=style.startsWith("bold")?1.2:.35;
    for(let start=0;start<letters.length;start+=B){
      ctx.clearRect(0,0,canvas.width,canvas.height);
      const subset=letters.slice(start,start+B);
      subset.forEach((c,i)=>{
       const x=N*(i%C+.5),y=N*(Math.floor(i/C)+.5);
       ctx.fillText(c,x,y);ctx.strokeText(c,x,y);
      });
      const {data}=ctx.getImageData(0,0,canvas.width,canvas.height),mask=new Float32Array(canvas.width*canvas.height);
      for(let j=0;j<mask.length;j++)mask[j]=data[4*j+3]/255;
      subset.forEach((c,i)=>{
       const x=N*(i%C),y=N*Math.floor(i/C),z=describe(mask,canvas.width,x,x+N,y,y+N);
       if(z)dictionary.push({...z,char:c,latin:c.charCodeAt(0)<128});
      });
      if((start/B)%2===0)await pause();
    }
   }
   canvas.width=1;canvas.height=1;return dictionary;
 }
 function find(g,src,latin){
   if(!g)return null;
   let best=-1,other=-1,name="";
   for(const item of src){
     if(item.latin!==latin)continue;
     const delta=Math.abs(item.aspect-g.aspect);if(delta>.47)continue;
     let score=0;for(let i=0;i<256;i++)score+=g.a[i]*item.a[i];
     score-=.18*delta;
     if(score>best){if(name!==item.char)other=best;best=score;name=item.char}else if(score>other&&name!==item.char)other=score;
   }
   return {name,score:best,gap:best-other};
 }
 function crop(img,rect){
   if(!rect||rect.y<rect.s*143)return null;
   const w=355,h=42,m=new Float32Array(w*h),red=new Float32Array(w);
   const {width,height,data}=img;
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const X=Math.floor(rect.x+(x+78.5)*rect.s),Y=Math.floor(rect.y+(y-149.5)*rect.s);
    if(X<0||X>=width||Y<0||Y>=height)continue;
    const j=(Y*width+X)*4,r=data[j],g=data[j+1],b=data[j+2];
    if(r>201&&r-g>62&&r-b>40)red[x]++;
    m[y*w+x]=Math.max(0,Math.min(1,(Math.min(r,g,b)-201)/46));
   }
   const reds=[];for(let i=26;i<w;i++)if(red[i]>=3)reds.push(i);
   let marker=null;
   for(let i=0;i<reds.length;i++){
     let j=i;while(j+1<reds.length&&reds[j+1]-reds[j]<=3)j++;
     const span=reds[j]-reds[i];
     if(span>=17&&span<=34){marker=(reds[i]+reds[j])/2;break}
     i=j;
   }
   const columns=[];
   for(let x=0;x<(marker===null?w:marker-18);x++){
     let c=0;for(let y=0;y<h;y++)c+=m[y*w+x];if(c>1.25)columns.push(x);
   }
   if(columns.length<9)return null;
   let end=columns.at(-1)+2;
   if(!marker)for(let i=1;i<columns.length;i++)if(columns[i]-columns[i-1]>12){end=columns[i-1]+2;break}
   const length=marker===null?end+1:marker-23;
   if(length<15||length>345)return null;
   return {m,w,h,end,length,columns:columns.filter(x=>x<end)};
 }
 async function read(img,r){
   const saved=recalled(r.signature);
   if(saved)return {text:saved,review:false,source:"已校正"};
   if(r.card.title&&!r.flags.includes("名称"))return {text:r.card.title,review:false,source:"标题匹配"};
   const piece=crop(img,r.rect);if(!piece)return {text:"",review:true};
   const {m,w,h,length,columns}=piece;
   const src=await (fonts||(fonts=build()));
   const single=(x,y,latin=false)=>find(describe(m,w,Math.max(0,Math.round(x)),Math.min(w,Math.round(y)),0,h),src,latin);
   const attempts=[];
   const tryText=(chars,penalty)=>{
     if(!chars.length||chars.some(z=>!z||!z.name||z.score<.31))return;
     const text=chars.map(c=>c.name).join(""),quality=chars.reduce((s,v)=>s+v.score,0)/chars.length-penalty;
     attempts.push({text,quality});
   };
   const n=Math.round(length/35);
   if(n>=1&&Math.abs(length-n*35)<9){
     // The horizontal offset of text varies with the icon. Prefer seams between
     // strokes when the header does not align to the usual 35 px advance.
     const pitch=length/n;
     const ink=x=>{
       if(x<0||x>=w)return 0;
       let s=0;for(let y=0;y<h;y++)s+=m[y*w+x];return s;
     };
     const cuts=Array.from({length:n+1},(_,i)=>{
       const center=Math.round(1+i*pitch);let best=center,min=Infinity;
       for(let x=Math.max(0,center-7);x<=center+7;x++){
         const cost=ink(x)+ink(x-1)+Math.abs(x-center)*.08;
         if(cost<min){min=cost;best=x}
       }
       return best;
     });
     tryText(Array.from({length:n},(_,i)=>single(cuts[i],cuts[i+1])),0);
     for(const start of [1,4,6,8,0]){
       tryText(Array.from({length:n},(_,i)=>single(start+i*35,start+(i+1)*35)),.004);
       if(attempts.some(v=>v.quality>.89))break;
     }
   }
   if(!attempts.length||attempts[0].quality<.72){
    const runs=[];
    for(const x of columns){
      if(!runs.length||x>runs.at(-1)[1]+2)runs.push([x,x]);else runs.at(-1)[1]=x;
    }
    for(let k=0;k<=Math.floor(length/34);k++){
     const split=length-k*35;
     if(split<8)continue;
     const before=runs.filter(g=>g[1]<split+1);
     if(!before.length||Math.abs(before.at(-1)[1]-split)>8)continue;
     const seq=before.map(([l,h])=>single(l,h+1,true));
     for(let j=0;j<k;j++)seq.push(single(1+split+35*j,1+split+35*(j+1)));
     tryText(seq,.06);
    }
   }
   const best=attempts.sort((a,b)=>b.quality-a.quality)[0];
   if(!best||best.quality<.5)return {text:"",review:true};
   const choices=Programs.titles().filter(v=>v.length===best.text.length).map(t=>({
     text:t,errors:Array.from(t).filter((c,i)=>c.toLowerCase()!==best.text[i]?.toLowerCase()).length
   })).sort((a,b)=>a.errors-b.errors);
   if(choices.length&&choices[0].errors===0)return {text:choices[0].text,review:true,source:"逐字识别"};
   return {text:best.text,review:true,source:"逐字识别",quality:best.quality};
 }
 return {read,remember,load,crop};
})();
