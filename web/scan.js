"use strict";
// Local layout-aware OCR. Card geometry is inferred from the two aligned reward tabs.
// The models only contain low-dimensional stroke features, never user images.
const StreamScan=(()=>{
 const clamp=x=>Math.max(0,Math.min(1,x));
 function locate({data,width:w,height:h},loose){
  const a=new Uint8Array(w*h),out=[],parts=[];
  for(let i=0,j=0;i<a.length;i++,j+=4){
   const g=data[j+1];if(g>146&&g-data[j]>(loose?27:44)&&g-data[j+2]>(loose?20:31)&&data[j+3]>135)a[i]=1;
  }
  const stack=[];
  for(let start=0;start<a.length;start++){
    if(!a[start])continue;
    let n=0,l=w,r=-1,t=h,b=-1;
    stack.push(start);a[start]=0;
    while(stack.length){
     const p=stack.pop(),x=p%w,y=(p-x)/w;
     if(x<l)l=x;if(x>r)r=x;if(y<t)t=y;if(y>b)b=y;n++;
     if(x&&a[p-1]){a[p-1]=0;stack.push(p-1)}
     if(x<w-1&&a[p+1]){a[p+1]=0;stack.push(p+1)}
     if(a[p-w]){a[p-w]=0;stack.push(p-w)}
     if(a[p+w]){a[p+w]=0;stack.push(p+w)}
    }
    const H=b-t+1,W=r-l+1;
    if(H>=11&&W>=1&&W/H<.37&&W/H>.04&&n>=H*W*.4)parts.push({x:(l+r+1)/2,y:(t+b+1)/2,h:H,w:W});
  }
  parts.sort((a,b)=>a.y-b.y);
  for(const p of parts)for(const q of parts){
    if(q.y>p.y+p.h*.14)break;
    if(Math.abs(q.y-p.y)>p.h*.14||Math.abs(q.h-p.h)>p.h*.31)continue;
    const s=(q.x-p.x)/254;
    if(s<=0||s>p.h/30||s<p.h/49)continue;
    const x=p.x-3.5*s,y=(p.y+q.y)/2;
    if(x+493*s>w+2||y-48*s<0)continue;
    if(!out.some(k=>Math.hypot(k.x-x,k.y-y)<s*16))out.push({x,y,s});
  }
  return out.sort((a,b)=>Math.abs(a.y-b.y)<a.s*20?a.x-b.x:a.y-b.y);
 }
 function anchors(img){
   const strict=locate(img,false),loose=locate(img,true);
   for(const c of loose)if(!strict.some(a=>Math.hypot(c.x-a.x,c.y-a.y)<16*c.s))strict.push(c);
   return strict.sort((a,b)=>Math.abs(a.y-b.y)<a.s*20?a.x-b.x:a.y-b.y);
 }
 function kernel(img,rect){
  const {width:w,height:h,data}=img;
  function px(x,y){
   x=(rect.x+rect.s*x)-.5;y=(rect.y+rect.s*y)-.5;
   const l=Math.floor(x),t=Math.floor(y),a=x-l,b=y-t;
   if(l<0||t<0||l>=w-1||t>=h-1)return 0;
   const i=(l+t*w)*4;
   function lum(j){return .32*data[j]+.52*data[j+1]+.16*data[j+2]}
   return (1-b)*((1-a)*lum(i)+a*lum(i+4))+b*((1-a)*lum(i+4*w)+a*lum(i+4*w+4));
  }
  function feature(x,y,W,H,n,m,ink){
   const values=[];
   for(let j=0;j<m;j++)for(let i=0;i<n;i++){
     let g=0;for(const dy of [.25,.75])for(const dx of [.25,.75])g+=ink(px(x+W*((i+dx)/n-.5),y+H*((j+dy)/m-.5)));
     values.push(g*.25);
   }
   return values;
  }
  const dark=v=>clamp((180-v)/100),high=v=>clamp((v-202)/46);
  function white(x,y){
    let bk=0;
    for(let i=-3;i<=3;i++)bk+=px(x+i,y);
    const low=Math.min(222,bk/7+12);return v=>clamp((v-low)/(252-low));
  }
  function glyph(x,y,flip=false,dx=0,dy=0){
    return feature(x+dx,y+dy,14.55,22,9,13,flip?white(x,y-13):dark);
  }
  function icon(x,y,dx=0,dy=0){
    const vals=feature(x+dx,y+dy,29,29,12,12,v=>v);
    const m=Math.max(...vals),lo=Math.min(...vals);
    let z=vals.map(v=>clamp((v-lo)/(m-lo||1)));
    let outer=0,count=0;
    for(let i=0;i<144;i++){
     const d=(i%12-5.5)**2+(Math.floor(i/12)-5.5)**2;
     if(d>36)z[i]=.5;
     if(d>=26&&d<=36){outer+=z[i];count++}
    }
    if(outer/count>.5)z=z.map(v=>1-v);
    return z;
  }
  function reward(x,y,isHost,dx=0,dy=0){return feature(x+(isHost?142:116)+dx,y+dy,52,26,23,12,dark)}
  function role(x,y,dx=0,dy=0){return feature(x+49+dx,y+dy,77,26,24,11,dark)}
  function label(x,y,dx=0,dy=0){return feature(x+37+dx,y+dy,52,26,22,12,dark)}
  function title(dx=0,dy=0){return feature(162+dx,-129+dy,169,36,50,12,high)}
  return {px,feature,glyph,icon,reward,role,label,title};
 }
 function vector(a){
  let n=.00001;
  for(let i=0;i<a.length;i++)n+=a[i]*a[i];
  const f=1/Math.sqrt(n);return Float32Array.from(a,v=>v*f);
 }
 const sum=a=>a.reduce((s,v)=>s+v,0);
 const encode=a=>a.map(v=>Math.round(v*15).toString(16)).join("");
 const unpack=spec=>Object.fromEntries(Object.entries(spec).map(([name,items])=>[name,items.map(([k,v])=>[k,vector(Array.from(v,g=>parseInt(g,16)))])]));
 function match(refs,fn,offset=.9){
  const found=new Map();
  for(const [x,y] of [[0,0],[offset,0],[-offset,0],[0,offset],[0,-offset],[offset,offset],[-offset,-offset],[offset,-offset],[-offset,offset]]){
    const q=vector(fn(x,y));
    for(const [key,r] of refs){
      let dot=0;for(let i=0;i<q.length;i++)dot+=q[i]*r[i];
      if(dot>(found.get(key)||0))found.set(key,dot);
    }
  }
  const order=[...found].sort((a,b)=>b[1]-a[1]),best=order[0]||["?",0];
  return {key:best[0],score:best[1],margin:best[1]-(order[1]?.[1]||0)};
 }
 function parse(img,rect,model,order,debug){
   const k=kernel(img,rect),logs=[],flag=[];
   const log=(...v)=>{if(debug)logs.push(v)};
   const a=match(model.labels,(dx,dy)=>k.label(0,0,dx,dy)),b=match(model.labels,(dx,dy)=>k.label(254,0,dx,dy));
   log("labels",a,b);
   if(a.key!=="fans"||b.key!=="points"||Math.min(a.score,b.score)<.6)return null;
   function digits(col,row){
     const series=[];
     for(let i=0;i<9;i++){
       const u=col+229.2-i*14.68;
       const fn=(x,y)=>k.glyph(u,row,false,x,y);
       const mass=sum(fn(0,0));
       if(mass<5.5)break;
       const found=match(model.numbers,fn,1);
       log("digit",col,row,i,found);
       if(found.key==="+")return series.length?Number(series.reverse().join("")):null;
       if(found.score<.62||found.key==="?")break;
       if(found.score<.78||found.margin<.01)flag.push("奖励数字");
       series.push(found.key);
     }
     if(series.length)flag.push("奖励数字");
     return null;
   }
   const title=match(model.names,(x,y)=>k.title(x,y),1.5);
   const name=title.score>=.91&&title.margin>.055?title.key:"";
   if(!name)flag.push("名称");
   log("name",title);
   const c={title:name,req:[0,0,0,0],fans:digits(0,0),pts:digits(254,0),common:[0,0,0],extra:[0,0,0],host:-1};
   if(c.fans===null||c.pts===null)flag.push("粉丝或积分");
   let n=0;
   for(let i=0;i<4;i++){
     const x=162.9+92*i,y=-64.7;
     const sl=match(model.slashes,(dx,dy)=>k.glyph(x+42.3,y,true,dx,dy),1.3);
     if(sl.score<.49){log("stop",i,sl.score);break}
     const kind=match(model.icons,(dx,dy)=>k.icon(x,y,dx,dy),1.05);
     const digit=match(model.numbers,(dx,dy)=>k.glyph(x+53.8,y,true,dx,dy),1);
     log("requirement",i,sl.score,kind,digit);
     if(kind.score<.48||digit.score<.54||!/^[1-9]$/.test(digit.key)||c.req[kind.key]){flag.push("直播要求");continue}
     if(kind.score<.71||kind.margin<.045||digit.score<.75||digit.margin<.012)flag.push("专长点数");
     c.req[+kind.key]=+digit.key;n++;
   }
   if(!n)flag.push("专长要求");
   let hits=0,rows=0;
   for(let r=1;r<=4;r++){
    let count=0;
    for(const x of [0,254]){
      const y=r*48;
      if(rect.y+(y+10)*rect.s>img.height)continue;
      const type=match(model.roles,(dx,dy)=>k.role(x,y,dx,dy),1.3);
      log("row",r,x,type);
      if(type.score<.71||type.margin<.105)continue;
      const isHost=type.key==="host",dest=isHost?c.extra:c.common;
      const attr=match(model.attrs,(dx,dy)=>k.reward(x,y,isHost,dx,dy),1.4);
      const amount=digits(x,y);
      log("attribute",attr,amount);
      if(attr.score<.62||amount===null){flag.push("角色属性");continue}
      if(type.score<.76||attr.score<.73||attr.margin<.045)flag.push("角色属性");
      dest[+attr.key]+=amount;count++;hits++;rows=r;
    }
    if(!count)break;
   }
   if(!hits)flag.push("属性收益");
   if(!n&&c.fans===null&&c.pts===null)return null;
   const box={x:rect.x-13*rect.s,y:rect.y-166*rect.s,w:525*rect.s,h:(196+Math.max(rows,1)*48)*rect.s};
   return {card:c,flags:[...new Set(flag)],box,logs,rect,signature:encode(k.feature(245,-129,335,36,75,8,v=>clamp((v-202)/46)))};
 }
 function recognize(img,model,debug=false){
   const out=[];
   for(const r of anchors(img).slice(0,80)){
    const result=parse(img,r,model,out.length+1,debug);
    if(result)out.push(result);
   }
   return out;
 }
 return {anchors,kernel,unpack,encode,recognize};
})();
if(typeof module!=="undefined")module.exports=StreamScan;
