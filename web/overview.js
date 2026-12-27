"use strict";
// Detect the line of purple base values, not the smaller green training preview underneath it.
const OverviewScan=(()=>{
 const S=typeof module!=="undefined"?require("./scan.js"):StreamScan;
 const clamp=x=>Math.max(0,Math.min(1,x));
 const median=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)];
 function digits(img){
   const {data:d,width:w,height:h}=img,m=new Uint8Array(w*h),stack=[],parts=[];
   for(let i=0,k=0;i<m.length;i++,k+=4){
     const r=d[k],g=d[k+1],b=d[k+2];
     if(r>=65&&r<174&&g>53&&g<153&&r-g>=-7&&r-g<55&&b-r>=-8&&b-g<79&&b>=g-2)m[i]=1;
   }
   for(let start=0;start<m.length;start++){
    if(!m[start])continue;
    stack.push(start);m[start]=0;
    let l=w,t=h,r=0,b=0,n=0;
    while(stack.length){
     const j=stack.pop(),x=j%w,y=(j-x)/w;n++;
     l=Math.min(l,x);r=Math.max(r,x);b=Math.max(b,y);t=Math.min(t,y);
     if(x&&m[j-1]){m[j-1]=0;stack.push(j-1)}
     if(x<w-1&&m[j+1]){m[j+1]=0;stack.push(j+1)}
     if(m[j-w]){m[j-w]=0;stack.push(j-w)}
     if(m[j+w]){m[j+w]=0;stack.push(j+w)}
    }
    const W=r-l+1,H=b-t+1;
    if(H<8||W/H<.23||W/H>1.08||n<W*H*.19||H>h*.48)continue;
    let bg=0;
    for(let k=0;k<5;k++){
     const i=4*(Math.max(0,t-Math.max(1,Math.round(H*.15)))*w+Math.floor(l+W*(k+.5)/5));
     if(d[i]+d[i+1]+d[i+2]>650)bg++;
    }
    if(bg<4)continue;
    parts.push({x:(l+r+1)/2,y:(t+b+1)/2,l,t,r,b,W,H});
   }
   return parts;
 }
 function groups(img){
   const parts=digits(img).sort((a,b)=>a.y-b.y);
   const lines=[];
   for(const p of parts){
     let row=lines.find(r=>Math.abs(p.y-r[0].y)<.24*r[0].H&&p.H/r[0].H>.67&&p.H/r[0].H<1.49);
     if(!row)lines.push(row=[]);
     row.push(p);
   }
   const result=[];
   for(const line of lines){
     if(line.length<3)continue;
     const list=[];
     for(const d of line.sort((a,b)=>a.x-b.x)){
       const g=list.at(-1);
       if(!g||d.x-g.at(-1).x>1.34*d.H)list.push([d]);else g.push(d);
     }
     const words=list.filter(a=>a.length<=5).map(a=>({x:(a[0].l+a.at(-1).r+1)/2,y:median(a.map(d=>d.y)),H:median(a.map(d=>d.H)),parts:a}));
     for(let j=0;j<words.length-2;){
       const row=words.slice(j,j+3),[a,b,c]=row,h=median(row.map(d=>d.H)),s=(c.x-a.x)/352.8;
       if(s>.27&&Math.abs(b.x-.5*(c.x+a.x))<s*7&&Math.abs(s*26-h)<h*.25){
         const pitch=median(row.flatMap(k=>k.parts.slice(1).map((d,i)=>d.x-k.parts[i].x)).filter(v=>v/s>21&&v/s<25));
         const x=median([a.x+176.4*s,b.x,c.x-176.4*s]);
         result.push(refine(img,{x,y:median(row.map(d=>d.y)),s,words:row,pitch}));
         j+=3;
       }else j++;
     }
   }
   return result.sort((a,b)=>Math.abs(a.y-b.y)<Math.min(a.s,b.s)*25?a.x-b.x:a.y-b.y);
 }
 function refine(img,r){
   if(r.y/r.s<320)return r;
   const {width:w,data:d}=img,lines=[];
   for(let j=Math.floor(r.y-311*r.s);j<r.y-290*r.s;j++){
     const bright=x=>{const i=(j*w+x)*4;return x>=0&&x<w&&d[i]>218&&d[i+1]>218&&d[i+2]>218};
     let l=Math.floor(r.x-182*r.s),u=l;
     while(l>0&&bright(l-1)&&l>r.x-296*r.s)l--;
     while(bright(u)&&u<r.x-62*r.s)u++;
     if(u-l>164*r.s&&u-l<202*r.s&&Math.abs(u-r.x+92*r.s)<10*r.s)lines.push([l,u,j]);
   }
   if(lines.length>=Math.max(2,3*r.s)){
     const ss=(r.y-median(lines.map(k=>k[2]+.5)))/300.5,xx=Math.max(...lines.map(k=>k[1]))+92.5*ss;
     if(Math.abs(ss-r.s)<.029*r.s&&Math.abs(xx-r.x)<6*r.s)return {...r,s:ss,x:xx};
   }
   return r;
 }
 function patches(img,r){
   const k=S.kernel(img,r);
   const val=(d,dx=0,dy=0)=>k.feature((d.x-r.x)/r.s+dx,(d.y-r.y)/r.s+dy,23,27.5,12,15,v=>clamp((218-v)/104));
   const pressure=(i,dx=0,dy=0,bright=false)=>k.feature((-210.6+16.45*i)+dx,-396.5+dy,16.1,20,12,15,bright?v=>clamp((v-155)/90):v=>clamp((148-v)/88));
   const suffix=(n,dx=0,dy=0,bright=false)=>k.feature(-186.1+16.45*n+dx,-396.5+dy,59,20,30,11,bright?v=>clamp((v-155)/90):v=>clamp((148-v)/88));
   const name=(len,dx=0,dy=0)=>k.feature(-277.5+len*26+dx,-453.3+dy,52*len,50,16*len,17,v=>clamp((v-195)/52));
   const titles=(j,dx=0,dy=0)=>k.feature((j-1)*176.4+dx,-35.4+dy,54,27,20,10,v=>clamp((200-v)/113));
   return {val,pressure,suffix,name,titles};
 }
 function match(refs,pick,offset=1){
   const best=new Map();
   for(const [dx,dy] of [[0,0],[0,offset],[0,-offset],[offset,0],[-offset,0],[offset,offset],[-offset,-offset],[offset,-offset],[-offset,offset]]){
     const feat=pick(dx,dy);
     let norm=0;for(const q of feat)norm+=q*q;
     if(!norm)continue;
     norm=Math.sqrt(norm);
     for(const [key,ref] of refs){
       let v=0;for(let i=0;i<feat.length;i++)v+=feat[i]*ref[i];
       v/=norm;if(v>(best.get(key)||0))best.set(key,v);
     }
   }
   const a=[...best].sort((a,b)=>b[1]-a[1]);
   return {key:a[0]?.[0],score:a[0]?.[1]||0,margin:(a[0]?.[1]||0)-(a[1]?.[1]||0)};
 }
 function barValue(img,r){
   const at=(x,y)=>{
    const X=Math.floor(r.x+x*r.s),Y=Math.floor(r.y+y*r.s);
    if(X<0||X>=img.width||Y<0||Y>=img.height)return false;
    const i=4*(Y*img.width+X),v=img.data,R=v[i],G=v[i+1],B=v[i+2];
    return R>186&&G>123&&R-B>110&&G-B>68||G>155&&G-R>65&&G-B>35||R>188&&R-G>75&&R-B>69;
   };
   const xs=[];
   for(const y of [-12,-11,-10,10,11,12]){
     let x=-212,gap=0;
     for(;x<284;x++){if(at(x,-396.5+y))gap=0;else gap++;if(gap>=5)break}
     if(x>-209)xs.push(x-gap+4);
   }
   if(xs.length<4)return null;
   const val=Math.round((median(xs)+232)/5.17);
   return val<=5||val>100?null:val;
 }
 function scanOne(img,r,m){
   const k=patches(img,r),warnings=[],conf=[];
   const labelScores=[0,1,2].map(j=>match(m.tags,(x,y)=>k.titles(j,x,y),1.4));
   if(labelScores.filter((v,j)=>v.key==j&&v.score>.64).length<2)return null;
   const attrs=r.words.map((word,j)=>{
     let text="";
     for(const d of word.parts){
       const v=match(m.numeric,(x,y)=>k.val(d,x,y));
       conf.push(v);
       if(!v.key||v.score<.64)return null;
       if(v.score<.79||v.margin<.018)warnings.push(["意志","逻辑","感知"][j]);
       text+=v.key;
     }
     return Number(text);
   });
   let pressure=null,actor="",nameScore=0,pscore=0,bar=null;
   if(r.y/r.s>405){
     bar=barValue(img,r);
     const candidates=[];
     for(const inv of [false,true])for(const n of [1,2,3]){
       const sf=match(m.endText,(x,y)=>k.suffix(n,x,y,inv),1.05);
       const num=Array.from({length:n},(_,j)=>match(m.pressure.concat(m.numeric),(x,y)=>k.pressure(j,x,y,inv),.9));
       const str=num.map(v=>v.key).join(""),v=+str;
       if(str.length!==n||v>100||(n>1&&str.startsWith("0")))continue;
       const strength=num.reduce((a,b)=>a+b.score,0)/n;
       const score=.5*sf.score+.5*strength+(bar===v?.14:0);
       candidates.push({v,score,suffix:sf.score});
     }
     const cand=candidates.sort((a,b)=>b.score-a.score)[0];
     pscore=cand?.score||0;
     if(cand&&pscore>.69&&cand.suffix>.53)pressure=cand.v;
     if(bar!==null&&pressure===null){pressure=bar;warnings.push("按压力条估算")}
     if(bar!==null&&pressure!==null&&Math.abs(pressure-bar)>1)warnings.push("压力数字");
     if(pressure!==null&&pscore<.82)warnings.push("压力");
   }
   if(r.y/r.s>461){
     const matches=[];
     for(const n of [2,3,4,5,6]){
       const samples=m["names"+n];
       if(!samples)continue;
       const hit=match(samples,(x,y)=>k.name(n,x,y),2);
       matches.push(hit);
     }
     const best=matches.sort((a,b)=>b.score-a.score)[0];
     if(best&&best.score>.69&&best.margin>.02){actor=best.key;nameScore=best.score}
     if(actor&&best.score<.84)warnings.push("姓名");
   }
   if(!actor)warnings.push("未识别姓名");
   if(pressure===null)warnings.push("未识别压力");
   let green=0;
   for(let x=-212;x<=212;x+=2)for(let y=16;y<29;y+=2){
     const X=Math.floor(r.x+x*r.s),Y=Math.floor(r.y+y*r.s),i=(Y*img.width+X)*4,d=img.data;
     if(X>=0&&X<img.width&&Y<img.height&&d[i+1]>135&&d[i+1]-d[i+2]>75&&d[i+1]-d[i]>46)green++;
   }
   const preview=green>23;
   if(preview)warnings.push("训练预览，请核对行动前数值");
   const left=Math.max(0,r.x-282*r.s),top=Math.max(0,r.y-490*r.s);
   return {actor,pressure,attrs,preview,warnings:[...new Set(warnings)],box:{x:left,y:top,w:Math.min(img.width-left,r.x+282*r.s-left),h:Math.min(img.height-top,r.y+42*r.s-top)},quality:{pscore,bar,nameScore,conf}};
 }
 // Team view: locate a repeated line of four lime skill icons. Use the
 // three attribute strips to refine each card independently of the crop.
 function badgeRows(img){
   const {data:d,width:w,height:h}=img,mask=new Uint8Array(w*h),parts=[],stack=[];
   for(let i=0,j=0;i<mask.length;i++,j+=4){
     const r=d[j],g=d[j+1],b=d[j+2];
     if(g>170&&g-b>84&&r-b>47&&g-r>6&&d[j+3]>160)mask[i]=1;
   }
   for(let i=0;i<mask.length;i++){
     if(!mask[i])continue;
     let l=w,t=h,r=-1,b=-1,count=0;
     mask[i]=0;stack.push(i);
     while(stack.length){
       const n=stack.pop(),x=n%w,y=(n-x)/w;
       l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);count++;
       if(x&&mask[n-1]){mask[n-1]=0;stack.push(n-1)}
       if(x+1<w&&mask[n+1]){mask[n+1]=0;stack.push(n+1)}
       if(mask[n-w]){mask[n-w]=0;stack.push(n-w)}
       if(mask[n+w]){mask[n+w]=0;stack.push(n+w)}
     }
     const W=r-l+1,H=b-t+1;
     if(H>=11&&W>.75*H&&W<1.55*H&&count>W*H*.21&&t+3.35*H<h)parts.push({l,t,W,H});
   }
   const candidates=[];
   parts.sort((a,b)=>a.l-b.l);
   for(let i=0;i<parts.length&&candidates.length<32;i++){
     const a=parts[i],step=a.H*62/41,row=[a];
     for(let j=i+1;j<parts.length&&row.length<4;j++){
       const p=parts[j],n=row.length,gap=p.l-a.l;
       if(gap>step*1.25*n)break;
       if(Math.abs(p.t-a.t)>a.H*.17||Math.abs(p.H-a.H)>a.H*.22)continue;
       if(n===1?Math.abs(gap-step)<step*.22:Math.abs(gap-(row[1].l-a.l)*n)<step*.15)row.push(p);
     }
     if(row.length!==4)continue;
     const s=(row[3].l-row[0].l)/186;
     candidates.push({x:a.l,y:median(row.map(p=>p.t)),s});
   }
   return candidates.sort((a,b)=>Math.abs(a.y-b.y)<a.s*14?a.x-b.x:a.y-b.y);
 }
 function cardAnchor(img,r){
   const {data:d,width:w,height:h}=img;
   const strip=(x,y)=>{
     if(x<0||x>=w||y<0||y>=h)return false;
     const i=4*(y*w+x);
     return d[i]>57&&d[i]<164&&d[i+1]>57&&d[i+1]<164&&d[i+2]-d[i]<43&&Math.abs(d[i+1]-d[i])<32;
   };
   const sample=Math.round(r.x+190*r.s),lines=[];
   let first=-1;
   for(let y=Math.floor(r.y+42*r.s);y<Math.ceil(r.y+173*r.s);y++){
     if(strip(sample,y)){if(first<0)first=y;continue}
     if(first!==-1&&(y-first)>23*r.s&&(y-first)<39*r.s)lines.push((y+first)/2);
     first=-1;
   }
   if(lines.length!==3||lines.some((v,i)=>Math.abs(v-r.y-(67.8+38.3*i)*r.s)>6*r.s))return null;
   const left=[],right=[];
   for(const mid of lines){
     // Start inside the card. A resized black frame can leave a single
     // gray pixel outside the actual stat strip and skew the name crop.
     let a=Math.round(r.x-12*r.s),b=Math.round(r.x+318*r.s),y=Math.floor(mid);
     while(a<sample&&!(strip(a,y)&&strip(a+1,y)))a++;
     while(b>sample&&!(strip(b,y)&&strip(b-1,y)))b--;
     left.push(a);right.push(b+1);
   }
   const edge=median(right),s=(edge-median(left))/315.5;
   if(Math.abs(s-r.s)>.045*r.s)return null;
   const x=edge-310.5*s,y=median(lines.map((v,i)=>v-(67.8+38.3*i)*s));
   return {x,y,s,lines:lines.map(v=>(v-y)/s)};
 }
 function boardCard(img,r,m,live){
   const k=S.kernel(img,r),white=v=>clamp((v-142)/94),dark=v=>clamp((158-v)/96),warnings=[];
   const tags=r.lines.map((y,i)=>match(m.tags,(x,dy)=>k.feature(34+x,y+dy,59,27,20,10,white),1.4));
   if(tags.filter((v,j)=>v.key==j&&v.score>.54).length<2)return null;
   const attrs=r.lines.map((y,i)=>{
     const text=[],name=["意志","逻辑","感知"][i];
     for(let j=0;j<6;j++){
       const pick=(dx,dy)=>k.feature(295.9-15.65*j+dx,y+dy,15.55,23.4,9,13,white);
       const mass=pick(0,0).reduce((s,v)=>s+v,0);
       if(mass<4)break;
       const digit=match(live.numbers,pick,1.05);
       if(digit.score<.57||!/^[0-9]$/.test(digit.key)){warnings.push(name);return null}
       if(digit.score<.77||digit.margin<.014)warnings.push(name);
       text.unshift(digit.key);
     }
     if(!text.length){warnings.push(name);return null}
     return Number(text.join(""));
   });
   const samples=m.pressure.concat(m.numeric);
   const skill=[0,1,2,3].map(i=>{
     const digit=match(samples,(dx,dy)=>k.feature(37.5+i*62.1+dx,30.6+dy,14.6,17.7,12,15,dark),1.05);
     if(digit.score<.66||!digit.key){warnings.push(["唱歌","跳舞","游戏","杂谈"][i]);return null}
     if(digit.score<.8||digit.margin<.018)warnings.push(["唱歌","跳舞","游戏","杂谈"][i]);
     return Number(digit.key);
   });
   const actors=[];
   if(r.y>=66*r.s)for(const n of [2,3,4,5,6]){
     const labels=m["names"+n];
     if(labels)actors.push(match(labels,(x,y)=>k.feature(20.65*n+x,-42+y,41.3*n,39.7,16*n,17,v=>clamp((v-105)/115)),1.8));
   }
   actors.sort((a,b)=>b.score-a.score);
   const best=actors[0],gap=best?best.score-(actors[1]?.score||0):0;
   const actor=best&&best.score>=.76&&best.margin>.02&&gap>.012?best.key:"";
   if(!actor)warnings.push("未识别姓名");
   else if(best.score<.87||gap<.055)warnings.push("姓名");
   const x=Math.max(0,r.x-17*r.s),y=Math.max(0,r.y-72*r.s);
   const box={x,y,w:Math.min(img.width,r.x+323*r.s)-x,h:Math.min(img.height,r.y+166*r.s)-y};
   return {board:true,actor,attrs,skill,pressure:null,warnings,preview:false,box};
 }
 function board(img,model,live){
   const found=[];
   function inspect(r){
     if(r.x<0||r.x+305*r.s>img.width||found.some(a=>Math.hypot(a.rect.x-r.x,a.rect.y-r.y)<r.s*24))return;
     const rect=cardAnchor(img,r);if(!rect)return;
     const card=boardCard(img,rect,model,live);if(card)found.push({rect,card});
   }
   badgeRows(img).forEach(inspect);
   // Small JPEGs can break a connected icon into pieces. Use regular card
   // spacing as a second locator, then validate the labels as on any other card.
   for(const {rect:r} of found.slice())for(let j=-3;j<=3;j++){
     if(j)inspect({...r,x:r.x+j*372*r.s});
   }
   return found.sort((a,b)=>Math.abs(a.rect.y-b.rect.y)<a.rect.s*14?a.rect.x-b.rect.x:a.rect.y-b.rect.y).map(v=>v.card);
 }
 function recognize(img,model,live){
   if(live){
     const cards=board(img,model,live);
     if(cards.length)return cards;
   }
   return groups(img).slice(0,12).map(r=>scanOne(img,r,model)).filter(Boolean);
 }
 return {groups,recognize,patches,match,board};
})();
if(typeof module!=="undefined")module.exports=OverviewScan;
