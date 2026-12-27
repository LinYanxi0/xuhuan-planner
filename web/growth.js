"use strict";
const Growth=(base=>{
 const {I,bits,num,core,tag,team}=base;
 const skills=["唱歌","跳舞","游戏","杂谈"],dims=["意志","逻辑","感知"],kinds=["体能训练","策略训练","表演训练"];
 const examples=["东爱璃","早稻叽","雪糕","永雏塔菲"];
 const samples=[[1,1,0,3],[2,1,0,1],[0,0,1,1],[0,0,2,0]];
 const rates=()=>[[66,24,22],[23,52,19],[20,18,39]];
 const nil=()=>[null,null,null],zeros=()=>[0,0,0];
 const copy=v=>JSON.parse(JSON.stringify(v));
 const card=(id=0)=>id===1?{title:"弹唱歌会",req:[1,1,0,1],fans:6916,pts:219,common:[0,25,0],extra:[0,38,0],host:-1}:
  id===2?{title:"外卖判官",req:[1,0,1,1],fans:6076,pts:198,common:[0,0,23],extra:[0,0,34],host:-1}:
  {title:"",req:[0,0,0,0],fans:null,pts:null,common:zeros(),extra:zeros(),host:-1};
 const goal=()=>({fans:null,chips:null,type:"person",value:null,count:1,grade:"",met:null,cards:null});
 const exampleGoal=()=>({...goal(),fans:13000,chips:21,grade:"E+"});
 const roundTwo=()=>({...goal(),fans:37600,chips:66,type:"cards",cards:3});
 const roundThree=()=>({...goal(),fans:68300,chips:93,type:"owned",cards:8});
 const goalForRound=r=>r===2?roundTwo():r===3?roundThree():goal();
 const thresholds=[[12,480],[13,560],[14,680]];
 const observed=[[[99,"E"],[113,"E"],[114,"E"],[199,"E+"],[219,"D−"],[222,"D−"],[265,"D"],[296,"D+"],[316,"D+"],[319,"D+"],[326,"D+"],[362,"D+"]],[[155,"E+"],[186,"E+"],[235,"D−"],[265,"D"],[277,"D+"],[295,"D+"],[301,"D+"],[329,"D+"],[374,"D+"],[392,"C−"],[398,"C−"],[426,"C−"]],[[55,"F+"],[152,"E+"],[172,"E+"],[174,"E+"],[229,"D−"],[248,"D"],[251,"D"],[268,"D"],[300,"D+"],[319,"D+"],[322,"D+"],[339,"D+"]]];
 // Fitted from the progress arcs, intentionally separate from manually entered grade gates.
 const tiers=[["E",90],["E+",150],["D−",210],["D",240],["D+",270],["C−",390],["C",450]];
 const estimate=tier=>tiers.find(([k])=>k===String(tier).trim().toUpperCase().replace(/[-－–]/g,"−").replace("＋","+"))?.[1];
 function gradeHint(k,v){
  if(v===null)return "";
   if(v>=90)return v>=450?"≥ C（估）":tiers.filter(a=>a[1]<=v).at(-1)[0]+"（估）";
  const arr=observed[k],low=arr.filter(x=>x[0]<=v).at(-1),high=arr.find(x=>x[0]>=v);
  if(!low)return "≤ "+high[1];
  if(!high)return "≥ "+low[1];
  return low[1]===high[1]?low[1]:low[1]+"～"+high[1];
 }
 function slots(s){
  const v=s.people.map(p=>p.v[2]);
  const total=s.sense??(v.every(x=>x!==null)?sum(v):null);
  const reached=total===null?null:thresholds.filter(([n,p])=>p<=total).at(-1);
  const next=total===null?null:thresholds.find(([n,p])=>p>total);
  return {total,reached:reached?.[0]??null,next:next?.[0]??null,gap:next?next[1]-total:null};
 }
 const person=name=>{
  const ix=examples.indexOf(name==="塔菲"?"永雏塔菲":name==="东爱璃Lovely"?"东爱璃":name);
  return {star:null,skill:ix<0?[null,null,null,null]:samples[ix].slice(),v:nil(),t:rates(),earned:zeros()};
 };
 const blank=names=>({rounds:5,limit:3,people:names.map(person),fans:null,pts:null,chips:null,fanAdd:0,ptAdd:0,
   goal:goal(),purchases:0,owned:null,sense:null,slots:null,capacity:36,shows:[],last:[],selected:-1,compact:false,boardSeen:false});
 function initial(){
  const o=base.initial();o.cores=[0,1];o.team=examples.slice();o.sim=blank(o.team);o.date=false;o.pick=-1;o.before=true;return o;
 }
 // A date correction changes only the time pointer. It never runs an action,
 // advances a match, or substitutes a different round's goals.
 function dates(rounds){
   return Array.from({length:rounds*3},(_,i)=>{
     const r=Math.floor(i/3)+1,slot=i%3+1,match=slot===3,day=(r-1)*2+Math.min(slot,2);
     return {r,day,slot,match,calendar:i+1,label:"第 "+(i+1)+" 天 · 第 "+r+" 轮 · "+(match?"比赛日":"养成日 "+day)};
   });
 }
 const currentDate=o=>base.calendar(o.day).day+Number(!!(o.match||o.directMatch));
 function setDate(o,value,initializing=false){
   const d=dates(o.sim.rounds)[value-1];
   if(!d||!Number.isInteger(value)||o.complete||(o.phase&&d.match!==!!o.match))return o;
   const result={...o,day:d.day};
   if(!o.phase&&d.match)result.directMatch=true;
   else delete result.directMatch;
   if(initializing)result.sim={...o.sim,goal:goalForRound(d.r)};
   return result;
 }
 function finishRoster(o){
   delete o.forming;
   for(const i of I)if(!o.team[i]){
     o.forming=true;
     o.p[i]=0;o.ban[i]=0;o.notes[i]="";o.pins[i]=-1;
     o.sim.people[i]={...person(""),t:[zeros(),zeros(),zeros()]};
   }
   return o;
 }
 function clearRoster(o,fromStart=false){
   const fresh=initial(),s=fresh.sim,prior=o.sim;
   fresh.team=["","","",""];
   fresh.talk=o.talk;fresh.nextTalk=fromStart?o.talk:o.nextTalk;
   fresh.before=o.before!==false;
   for(const k of ["rounds","limit","compact"])s[k]=prior[k];
   s.boardSeen=!!prior.boardSeen;
   if(!fromStart){
     for(const k of ["day","k","s","w","g","nextK"])fresh[k]=o[k];
     if(o.noStream)fresh.noStream=true;
     if(o.directMatch)fresh.directMatch=true;
     for(const k of ["fans","pts","chips","fanAdd","ptAdd","purchases","owned","slots","capacity","selected"])s[k]=prior[k];
     s.goal={...prior.goal,met:null};
     for(const k of ["shows","last"])s[k]=prior[k].map(q=>({...copy(q),host:-1}));
   }
   return finishRoster(fresh);
 }
 function upgrade(o){
  if(o.team)o.team=team(o);
  if(!o.sim)o.sim=blank(team(o));
  if(!o.cores)o.cores=[0,1];
  if(o.before===undefined)o.before=!o.phase;
  const s=o.sim;
  if(s.purchases===undefined)s.purchases=null;
  if(s.owned===undefined)s.owned=null;
  if(s.sense===undefined)s.sense=null;
  if(s.slots===undefined)s.slots=null;
  if(s.capacity===undefined)s.capacity=36;
  if(o.phase&&o.eve?.date){
    const z=base.plan(o)?.[0];
    if(z){o.dated=z.dateTarget;o.eve.actual=base.chat(o.eve.actual,o.dated,20);o.eve.date=false;o.eve.pick=-1}
  }
  if(o.day>o.sim.rounds*2){o.day=2*o.sim.rounds;o.lock=null;o.phase=0;o.preview=null;delete o.eve;delete o.complete}
  return o;
 }
 const numeric=x=>Number.isFinite(x)&&x>=0&&x<=1e12;
 const signed=x=>Number.isFinite(x)&&Math.abs(x)<=1e12;
 const blankDay=()=>I.map(()=>zeros());
 const adjusted=o=>!!o.daily?.some(row=>row.some(x=>x!==0));
 function withoutDay(o){const next={...o};delete next.daily;delete next.rerank;return next}
 const may=x=>x===null||numeric(x);
 const vec=(x,n,fn=numeric)=>Array.isArray(x)&&x.length===n&&x.every(fn);
 const range=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
 const str=(t,n)=>typeof t==="string"&&t.length<=n;
 const cardOK=c=>!!c&&str(c.title,40)&&vec(c.req,4,v=>range(v,0,9999))&&may(c.fans)&&may(c.pts)&&vec(c.common,3)&&vec(c.extra,3)&&range(c.host,-1,3);
 function simOK(s){
  const g=s?.goal;
  return !!g&&(s.boardSeen===undefined||typeof s.boardSeen==="boolean")&&range(s.rounds,1,5)&&range(s.limit,1,4)&&typeof s.compact==="boolean"&&
    vec(s.people,4,p=>p&&(p.star===null||range(p.star,1,5))&&vec(p.skill,4,x=>x===null||range(x,0,9999))&&vec(p.v,3,may)&&vec(p.earned,3,signed)&&vec(p.t,3,r=>vec(r,3)))&&
    [s.fans,s.pts,s.chips,g.fans,g.chips,g.value].every(may)&&numeric(s.fanAdd)&&numeric(s.ptAdd)&&
    range(g.count,1,4)&&["person","total","mean","cards","owned"].includes(g.type)&&str(g.grade,16)&&(g.met===null||range(g.met,0,4))&&
    [s.purchases,s.owned,s.sense,s.slots,s.capacity,g.cards].every(x=>x===undefined||may(x))&&
    [s.shows,s.last].every(a=>Array.isArray(a)&&a.length<=20&&a.every(cardOK))&&range(s.selected,-1,s.shows.length-1);
 }
 function valid(o){
  if(!o||typeof o!=="object"||("sim" in o&&!simOK(o.sim))||!vec(o.p,4,v=>range(v,0,100))||!base.valid(applied(o)))return false;
  if(o.daily!==undefined&&!vec(o.daily,4,r=>vec(r,3,x=>Number.isSafeInteger(x)&&Math.abs(x)<=1e9)))return false;
  if(o.rerank!==undefined&&typeof o.rerank!=="boolean")return false;
  if(o.before!==undefined&&typeof o.before!=="boolean")return false;
  if(o.directMatch!==undefined&&(o.directMatch!==true||o.phase||o.match||o.day%2||!o.sim))return false;
  if(o.complete&&((!o.phase&&!o.directMatch)||!o.sim||o.day!==2*o.sim.rounds||typeof o.complete.win!=="boolean"))return false;
  if(o.match&&(!o.phase||o.day%2||o.eve?.mode===1&&o.eve.lucky<0))return false;
  if(o.pick!==undefined&&!range(o.pick,-1,3)||o.dated!==undefined&&!range(o.dated,-1,3)||o.date!==undefined&&typeof o.date!=="boolean")return false;
  if(o.sim&&o.day>o.sim.rounds*2)return false;
  if(o.phase&&!o.lock.L&&((o.program??-1)!==-1||(o.anchor??-1)!==-1))return false;
  if(o.phase&&o.lock.L&&o.sim?.shows?.length&&(!range(o.program,0,o.sim.shows.length-1)||!I.includes(o.anchor)||!(o.lock.L&bits[o.anchor])))return false;
  return true;
 }
 const plus=(v,w)=>v.map((x,i)=>x+w[i]);
 const sum=a=>a.reduce((s,v)=>s+v,0);
 const has=(m,i)=>!!(m&bits[i]);
 function totalSkills(s,L){return skills.map((_,j)=>I.reduce((r,i)=>r+(has(L,i)?s.people[i].skill[j]||0:0),0))}
 function applied(o){
   return o.phase&&o.before&&o.date&&I.includes(o.dated)?{...o,p:base.chat(o.p,o.dated,20)}:o;
 }
 function starts(o){
   if(o.phase)return [applied(o)];
   if(!o.date||o.before===false)return [o];
   return (I.includes(o.pick)?[o.pick]:I).map(i=>({...o,date:false,pre:i,p:base.chat(o.p,i,20)}));
 }
 function forecastAction(o,i,code){
   const p=o.date&&o.before!==false&&(!I.includes(o.pick)||o.pick===i)?Math.max(0,o.p[i]-20):o.p[i];
   return base.pressure(p,code);
 }
 // A game event may rule out all streams even when pressure and skills permit one.
 function setNoStream(o,off){
   if(o.phase||o.match||o.directMatch||o.complete)return o;
   const next={...o,lock:null};
   if(off){
     next.noStream=true;
     // Keep pinned training/rest. A stream-only slot is free for the planner.
     next.pins=(o.pins||base.automatic()).map(v=>v<4?v:v===4?-1:v&3);
   }else delete next.noStream;
   return next;
 }
 function options(o){
   const map=new Map();
   for(const v of starts(o))if(!base.rules(v).why)for(const q of optionsFor(v))map.set(q.index+"-"+q.L,q);
   return [...map.values()].sort((a,b)=>a.missing-b.missing||num[a.L]-num[b.L]||a.L-b.L);
 }
 function optionsFor(o){
  const s=o.sim,bound=base.rules(o),items=[];
  if(!bound.size)return items;
  for(let L=1;L<16;L++){
    if(num[L]>s.limit||(L&bound.fixed)!==bound.live||I.some(i=>has(L,i)&&o.p[i]>=80))continue;
    const totals=totalSkills(s,L);
    s.shows.forEach((q,index)=>{
      if(s.selected!==-1&&s.selected!==index||q.host>=0&&!has(L,q.host))return;
      const gap=q.req.map((v,i)=>Math.max(0,v-totals[i]));
      items.push({index,L,totals,gap,missing:sum(gap)});
    });
  }
  return items.sort((a,b)=>a.missing-b.missing||num[a.L]-num[b.L]||a.L-b.L);
 }
 function rules(o){
   const a=starts(o).map(rulesFor);
   return a.find(v=>!v.why&&v.size)||a.find(v=>!v.why)||a.find(v=>!v.unsafe)||a[0];
 }
 function rulesFor(o){
  const a=base.rules(o),s=o.sim;
  if(a.why||o.phase)return a;
  if(!a.size){
    a.offReason=o.noStream?"今天已手动关闭直播，下一养成日恢复自动排班。":a.fixed?"按当前手动安排和压力，没有可参播的队员。":"全员参播后压力都会达到或超过 100。";
    return a;
  }
  if(!s?.shows.length)return a;
  const all=optionsFor(o);
  if(!all.length)a.offReason="当前主持人、参播上限、压力和手动安排下，没有可用的参播组合。";
  else if(all[0].missing){
    const x=all[0],title=s.shows[x.index].title||"直播";
    a.offReason="没有满足要求的场次。"+title+" 最接近的组合为 "+tag(x.L,o)+"，还差 "+skills.map((k,i)=>x.gap[i]?k+" "+x.gap[i]+" 点":"").filter(Boolean).join("、")+"。";
  }
  if(a.offReason){
    if(a.live)a.why=a.offReason+"请调整指定参播者或勾选「今日不开播」。";
    else a.size=0;
  }
  return a;
 }
 function showOf(o,z){return z?.L?o.sim?.shows?.[z.program]||null:null}
 function calc(o,z){
  const s=o.sim,q=showOf(o,z),jobs=base.actions(z,o,o.pins);
  const rows=I.map(i=>{
    const p=s.people[i],t=jobs[i]&3;
    const tr=t?p.t[[0,0,2,1][t]]:zeros(),live=zeros();
    if(has(z.L,i)){
      if(q)for(let j=0;j<3;j++)live[j]=q.common[j]+(z.anchor===i?q.extra[j]:0);
      else if(num[z.L]===o.k&&o.k===1&&o.s!=="?"){
        const coeff=[+o.s[0],2-o.s[0]-o.s[1],+o.s[1]];
        for(let j=0;j<3;j++)live[j]=Math.round(coeff[j]*p.t[j][j]/3);
      }else if(num[z.L]===o.k&&o.k>1){live[0]=Math.round(o.w*p.t[0][0]);live[2]=Math.round(o.g*p.t[2][2])}
    }
    const estimate=plus(tr,live),offset=o.daily?.[i]||zeros();
    // Each offset belongs to a player and this day only. Never change the
    // training matrix or broadcast reward; both can be reused the next day.
    const delta=estimate.map((x,j)=>p.v[j]===null?x+offset[j]:Math.max(-p.v[j],x+offset[j]));
    return {tr,live,estimate,offset,delta,post:p.v.map((v,j)=>v===null?null:v+delta[j])};
  });
  return {rows,fans:z.L?q?.fans??null:0,pts:z.L?q?.pts??null:0,will:sum(base.leaders(o).map(i=>rows[i].delta[0])),per:sum(rows.map(a=>a.delta[2])),count:num[z.T]};
 }
 function changeUnits(o,z){
  if(!adjusted(o))return 0;
  const rows=z?calc(o,z).rows:null;
  return sum(o.sim.people.map((p,i)=>{
   const points=rows?rows[i].delta[2]-rows[i].estimate[2]:o.daily[i][2];
   return p.t[2][2]>0?points/p.t[2][2]:0;
  }));
 }
 function progress(g,v){
  if(g.value===null)return null;
  const vals=v.filter(x=>x!==null).sort((a,b)=>b-a);
  if(g.type!=="person"){
    if(vals.length!==4)return null;
    const x=sum(vals)/(g.type==="mean"?4:1);
    return {x,goal:g.value,done:x>=g.value,score:Math.min(g.value,x),known:true};
  }
  const x=vals.filter(x=>x>=g.value).length;
  return {x,goal:g.count,done:x>=g.count,score:sum(vals.slice(0,g.count).map(x=>Math.min(g.value,x))),known:vals.length===4||x>=g.count};
 }
 const better=(u,v)=>{if(!v)return true;for(let i=0;i<u.length;i++)if(Math.abs(u[i]-v[i])>1e-6)return u[i]>v[i];return false};
 const val=(s,x)=>x===null?null:s+x;
 const board=(s,o)=>s.people.map(p=>p.v[2]);
 // Tomorrow's stream is not known. Compare legal rosters at the forecast size, using only training gains.
 function future(o,p){
  const k=base.allowed(p,o.nextK);
  const trainMask=I.reduce((m,i)=>m|(p[i]<70&&(o.ban?.[i]||0)<=1?bits[i]:0),0);
  const seen=new Map();
  for(let L=0;L<16;L++){
    if(num[L]!==k||I.some(i=>has(L,i)&&p[i]>=80))continue;
    const T=I.reduce((m,i)=>m|(has(trainMask,i)&&(!has(L,i)||p[i]<50)?bits[i]:0),0);
    const z=base.act(p,L,T,0,o.nextTalk);if(!z)continue;
    const h=z.day.indexOf(Math.max(...z.day));z.h=h;z.end=base.chat(z.day,h,o.nextTalk);
    const cost=sum(z.end)+Math.max(...z.end);
    if(!seen.has(T)||cost<seen.get(T).cost)seen.set(T,{...z,cost});
  }
  return [...seen.values()];
 }
 function variants(o,T,free){
  const a=[];
  const mask=core(o)&T&free;
  for(let flip=mask;;flip=(flip-1)&mask){
    a.push(flip);
    if(!flip)break;
  }
  return a;
 }
 function optimize(o){
  const s=o.sim,a=rulesFor(o),g=s.goal,first=o.day%2,finalRound=Math.ceil(o.day/2)===s.rounds,personal=g.value!==null;
  if(a.why)return null;
  const C=core(o),dayCards=s.shows.length>0;
  const opt=!a.size?[{L:0,index:-1}]:dayCards?optionsFor(o).filter(x=>!x.missing):
    Array.from({length:16},(_,L)=>({L,index:-1})).filter(x=>num[x.L]===a.size&&(x.L&a.fixed)===a.live);
  const fresh=board(s,o),cache=new Map(),tom={...withoutDay(o),k:o.nextK,s:"?",w:0,g:0,pins:base.automatic()};
  let best=null,score=null;
  const nextStates=p=>{
    const id=p.join("/");
    if(cache.has(id))return cache.get(id);
    const out=[];
    for(const z of future(o,p)){
      for(const flip of personal?variants(o,z.T,15):[0]){
        const zz={...z,flip},r=calc(tom,zz);
        out.push({z:zz,w:r.will,per:r.per,v:r.rows.map(x=>x.delta[2])});
      }
    }
    cache.set(id,out);return out;
  };
  for(const entry of opt){
    const {L,index}=entry,show=s.shows[index];
    const hosts=show?(show.host===-1?I.filter(i=>has(L,i)):[show.host]):[-1];
    const fans=show?.fans??0,fanTarget=g.fans!==null&&s.fans!==null?Math.max(0,g.fans-s.fans):0;
    const fanCoverage=Math.min(fanTarget,fans);
    for(let T=15;T>=0;T--){
      if((a.fixed&T)!==a.training||I.some(i=>o.ban?.[i]&&has(T,i)))continue;
      const z=base.act(o.p,L,T,0,o.talk);if(!z)continue;
      const variants0=personal?variants(o,T,~a.fixed):[0];
      for(const dated of (!o.date?[-1]:o.pick>=0?[o.pick]:I))for(const h of I){
        const adjusted=dated<0?z.day:base.chat(z.day,dated,20);
        if(adjusted[h]===0&&Math.max(...adjusted)>0)continue;
        const end=base.chat(adjusted,h,o.talk),next=first?nextStates(end):[null];
        for(const anchor of hosts)for(const flip of variants0){
          const current={...z,h,flip,end,adjusted,dated:o.pre??dated,program:index,anchor};
          const r=calc(o,current);
          for(const v of next){
            const final=v?v.z.end:end,train=r.count+(v?num[v.z.T]:0),W=r.will+(v?.w||0),P=r.per+(v?.per||0);
            const pc=personal?progress(g,fresh.map((x,i)=>val(r.rows[i].delta[2]+(v?.v[i]||0),x))):null;
            const pending=g.type==="person"&&g.grade&&!personal&&!(g.met!==null&&g.met>=g.count);
            const total=pc?.score??0;
            const conditions=+(pc?.done||false)+(fanTarget>0&&fanCoverage===fanTarget?1:0);
            const nextCount=v?num[v.z.L]:0;
            const room=finalRound?0:Math.min(3,base.allowed(final,3));
            const ready=finalRound?0:I.filter(i=>(bits[i]&C)&&final[i]<70).length;
            const support=finalRound?0:+(Math.min(...final)<50);
            const eff=sum(r.rows.map(row=>sum(row.live)));
            // A pre-action date may unlock a real stream for only one target.
            const priority=[dayCards?Number(L!==0):num[L],nextCount,conditions,fanCoverage,total,s.compact?-num[L]:0,W,
              ready,room,support,train,pending?P:0,fans,show?.pts??0,P,eff,-sum(final),-Math.max(...final),-sum(final.map(x=>x*x)),r.will,r.count,-Math.max(...z.day)];
            if(better(priority,score)){score=priority;best=v?[current,v.z]:[current]}
          }
        }
      }
    }
  }
  if(best)best[0].priority=score;
  return best;
 }
 function plan(o){
  if(o.forming||o.directMatch)return null;
  if(!o.sim)return base.plan(o);
  if(o.phase){
    const arr=base.plan(applied(o));
    if(arr)Object.assign(arr[0],{program:o.program??-1,anchor:o.anchor??-1,dated:o.dated??-1});
    return arr;
  }
  // By default recording an actual result leaves today's selected actions intact.
  if(adjusted(o)){
    if(!o.rerank)o=withoutDay(o);
    else if(o.need)o={...o,need:Math.max(0,o.need-changeUnits(o))};
  }
  if(o.date||o.sim.shows.length||o.sim.goal.value!==null||Math.ceil(o.day/2)===o.sim.rounds){
   let best=null;for(const v of starts(o)){const result=optimize(v);if(result&&(!best||better(result[0].priority,best[0].priority)))best=result}
   return best;
  }
  return base.plan(o);
 }
 function lock(o,arr){
  const v=base.lock(o,arr),z=arr[0];
  v.eve.actual=(z.adjusted||z.day).slice();
  return {...v,program:z.program??-1,anchor:z.anchor??-1,dated:z.dated??-1};
 }
 function apply(o,z){
  const s=copy(o.sim),res=calc(o,z);
  for(const [i,p] of s.people.entries()){p.v=res.rows[i].post;p.earned=plus(p.earned,res.rows[i].delta)}
  if(res.fans!==null){s.fans=val(res.fans,s.fans);s.fanAdd+=res.fans}
  if(res.pts!==null){s.pts=val(res.pts,s.pts);s.ptAdd+=res.pts}
  if(s.sense!=null)s.sense=Math.max(0,s.sense+res.per);
  return s;
 }
 function next(o,z,won=false){
  const a=base.forecast(o,z,won);if(!o.sim)return a;
  a.before=o.before!==false;
  if(o.day%2&&o.need&&adjusted(o))a.need=Math.max(0,Math.round((o.need-base.gain(z,o,o)[1]-changeUnits(o,z))*1e8)/1e8);
  const s=apply(o,z);if(s.shows.length)s.last=s.shows;
  s.shows=[];s.selected=-1;
  if(o.day%2===0)s.goal=goalForRound(o.day/2+1);
  a.sim=s;
  if(adjusted(o)||o.sim.shows.length||s.goal.value!==null||Math.ceil(a.day/2)===s.rounds)a.lock=null;
  a.k=Math.min(a.k,s.limit);
  return a;
 }
 function advance(o,z,win=false){
  if(o.directMatch){
    if(o.complete||o.forming)return o;
    if(o.day>=o.sim.rounds*2)return {...o,complete:{win}};
    // A competition entered from the calendar starts at the actual match-day
    // totals. Only the reported match result may change them.
    const a=base.forecast(o,{end:o.p,ban:(o.ban||[0,0,0,0]).map(v=>Math.max(0,v-1))},win);
    const s=copy(o.sim);
    if(s.shows.length)s.last=s.shows;
    s.shows=[];s.selected=-1;s.goal=goalForRound(o.day/2+1);
    a.sim=s;a.before=o.before!==false;
    return a;
  }
  if(z.pending)throw Error("先选出夜聊大会实际额外减压的队员");
  if(o.sim&&o.day>=o.sim.rounds*2)return {...o,complete:{win}};
  return next(o,z,win);
 }
 return {...base,initial,dates,currentDate,setDate,setNoStream,clearRoster,finishRoster,upgrade,examples,samples,skills,dims,kinds,rates,card,goal,exampleGoal,roundTwo,roundThree,goalForRound,tiers,estimate,thresholds,gradeHint,slots,observed,person,blank,copy,valid,totalSkills,options,rules,forecastAction,showOf,calc,progress,plan,lock,apply,forecast:next,advance,adjusted,withoutDay,blankDay,changeUnits};
})(typeof module!=="undefined"?require("./engine.js"):Engine);
if(typeof module!=="undefined")module.exports=Growth;
