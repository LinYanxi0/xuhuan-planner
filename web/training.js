"use strict";
// The game marks the main attribute of each training row with a lime tile.
// Find the three tiles, never the pressure cost or the position of the row.
const TrainingScan=(()=>{
  const S=typeof module!=="undefined"?require("./scan.js"):StreamScan;
  const O=typeof module!=="undefined"?require("./overview.js"):OverviewScan;
  const ink=v=>Math.max(0,Math.min(1,(190-v)/107));
  function tiles({width:w,height:h,data}){
    const mask=new Uint8Array(w*h),stack=[],out=[];
    for(let p=0,j=0;p<mask.length;p++,j+=4){
      const r=data[j],g=data[j+1],b=data[j+2];
      if(data[j+3]>180&&r>178&&g>211&&b>109&&g-r<58&&r-g<19&&b-g<23)
        mask[p]=g-b>43?2:1;
    }
    for(let i=0;i<mask.length;i++){
      if(!mask[i])continue;
      let l=w,t=h,r=-1,b=-1,n=0,lime=0;
      const visit=p=>{if(mask[p]){lime+=mask[p]===2;mask[p]=0;stack.push(p)}};
      visit(i);
      while(stack.length){
        const p=stack.pop(),x=p%w,y=(p-x)/w;
        if(x<l)l=x;if(x>r)r=x;if(y<t)t=y;if(y>b)b=y;
        n++;
        if(x)visit(p-1);
        if(x<w-1)visit(p+1);
        visit(p-w);visit(p+w);
      }
      const W=r+1-l,H=b+1-t;
      if(H>=36&&W/H>1.29&&W/H<1.52&&n>W*H*.60)
        out.push({l,t,W,H,x:l+W/2,y:t+H/2,main:lime>n*.55});
    }
    return out.sort((a,b)=>a.y-b.y);
  }
  function readTile(img,t,m,j){
    // Nominal tile size 160 x 114. Correct for rounding at small scales.
    const s=(t.W+t.H)/274,k=S.kernel(img,{x:t.x,y:t.y,s});
    const label=O.match(m.tags,(dx,dy)=>k.feature(dx,29+dy,54,27,20,10,ink),1.5);
    if(+label.key!==j||label.score<.63)return null;
    // The plus sign moves left by half a digit for each additional digit.
    // Match it independently so that a missing glyph never becomes a zero.
    let best=0,len=0;
    for(let n=1;n<=6;n++){
      const x=-1-10.95*n,plus=k.feature(x,-13,18,18,7,7,ink);
      let score=0;
      plus.forEach((v,i)=>{
        const a=Math.abs(i%7-3),b=Math.abs(Math.floor(i/7)-3);
        if(a===0||b===0)score+=v/13;
        if(a>=2&&b>=2)score-=(v/16);
      });
      if(score>best){best=score;len=n}
    }
    const unknown={value:null,check:true};
    if(best<.51)return unknown;
    let text="",check=best<.70||label.score<.8;
    for(let j=0;j<len;j++){
      const x=-1+(2*j+2-len)*10.95;
      const digit=O.match(m.numeric,(dx,dy)=>k.feature(x+dx,-16.5+dy,21.7,26,12,15,ink),1.3);
      if(digit.score<.80||digit.margin<.012||!/^\d$/.test(digit.key))return unknown;
      if(digit.score<.91||digit.margin<.034)check=true;
      text+=digit.key;
    }
    if(len>1&&text.startsWith("0"))return unknown;
    return {value:Number(text),check};
  }
  function recognize(img,model){
    const parts=tiles(img),out=[];
    for(const a of parts){
      if(!a.main||out.length>=12)continue;
      const line=parts.filter(b=>Math.abs(b.y-a.y)<.07*a.H&&Math.abs(b.W-a.W)<.08*a.W&&
        Math.abs(b.H-a.H)<.08*a.H&&Math.abs(b.x-a.x)<2.25*a.W).sort((x,y)=>x.x-y.x);
      const at=line.indexOf(a);
      for(let i=Math.max(0,at-2);i<=at&&i+2<line.length;i++){
        const row=line.slice(i,i+3);
        if(row.filter(p=>p.main).length!==1||row.some((p,j)=>j&&Math.abs((p.x-row[j-1].x)/a.W-1.056)>.065))continue;
        const hits=row.map((p,j)=>readTile(img,p,model,j));
        if(hits.some(v=>!v)||hits.every(v=>v.value===null))continue;
        const y=Math.min(...row.map(p=>p.t));
        out.push({kind:at-i,values:hits.map(v=>v.value),check:hits.map(v=>v.check),
          box:{x:row[0].l,y,w:row[2].l+row[2].W-row[0].l,h:Math.max(...row.map(p=>p.t+p.H))-y}});
        break;
      }
    }
    return out;
  }
  return {recognize};
})();
if(typeof module!=="undefined")module.exports=TrainingScan;
