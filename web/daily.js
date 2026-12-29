"use strict";
function makeDailyEditor({E,$,esc,commit,note,readState}){
 const modal=$("deltaEditor"),form=$("deltaForm");
 const signed=n=>n>0?"+"+n:String(n||0);
 let source,day,baseline,values,mode,problems=null,preview=null;
 function nominal(i,j){
   const base=source.sim.people[i].v[j],raw=baseline.rows[i].estimate[j];
   if(mode==="final")return base===null?null:base+raw;
   return mode==="net"?raw:0;
 }
 function readValue(input){
   const s=input.value.normalize("NFKC").trim().replace(/\u2212/g,"-");
   if(!s)return null;
   return /^[+-]?\d+$/.test(s)?Number(s):NaN;
 }
 function readGrid(){
   const next=E.copy(values);problems=null;
   for(const i of E.I)for(let j=0;j<3;j++){
     const field=$("d"+i+j),base=source.sim.people[i].v[j],raw=baseline.rows[i].estimate[j],cell=field.closest(".deltaCell");
     if(field.disabled)continue;
     const v=readValue(field),extra=v===null?0:v-nominal(i,j);
     let reason="";
     if(!Number.isSafeInteger(extra)||Math.abs(extra)>1e9)reason="请填整数";
     else if(base!==null&&base+raw+extra<0&&v!==null&&extra!==values[i][j])reason="结算不能小于 0";
     cell.classList.toggle("bad",!!reason);
     field.setAttribute("aria-invalid",String(!!reason));
     if(reason){
       if(!problems)problems={field,reason:E.team(source)[i]+" · "+E.dims[j]+"，"+reason};
       cell.querySelector(".deltaResult").textContent=reason;
       continue;
     }
     next[i][j]=extra;
     const net=base===null?raw+extra:Math.max(-base,raw+extra);
     const final=base===null?"起点未填":String(base+net);
     cell.classList.toggle("edited",extra!==0);
     cell.querySelector(".deltaResult").textContent=mode==="final"?"变化 "+signed(net):mode==="adjust"?"合计 "+signed(net):base===null?"差额 "+signed(extra):"结算 "+final;
   }
   if(!problems)values=next;
   updateTotals();
   return !problems;
 }
 function updateTotals(){
   const warning=$("deltaMessage"),button=$("deltaApply");
   warning.classList.toggle("yellow",!!problems);
   if(problems){warning.textContent=problems.reason;button.disabled=true;$("deltaTotals").textContent="请先修正标记的数值。";return}
   const n=values.flat().filter(x=>x!==0).length;
   const candidate=E.withoutDay(source);
   if(n){candidate.daily=E.copy(values);candidate.rerank=!!(!source.phase&&$("rerank").checked)}
   const rerank=!!candidate.rerank;
   let actual=day;
   if(rerank)actual=E.plan(candidate)?.[0]||day;
   const r=E.calc(candidate,actual),s=E.slots(E.apply(candidate,actual));
   const diff=E.actions(actual,candidate,candidate.pins).some((x,i)=>x!==E.actions(day,source,source.pins)[i])||actual.anchor!==day.anchor||actual.program!==day.program||actual.dated!==day.dated;
   $("deltaTotals").innerHTML=`<span>${E.focusLabel(candidate)} <b>${signed(E.clean(r.focusGain))}</b></span><span>全队感知 <b>${signed(r.per)}</b></span>${s.total===null?"":'<span>感知合计 <b>'+E.clean(s.total)+'</b></span>'}`;
   warning.textContent=diff?"重新推荐将改变白天安排":n?`本日已修正 ${n} 项`:"全部按自动估算";
   $("deltaScope").textContent=source.phase?"仅修正这一天的属性。已完成的安排、压力和长期训练参数保持不变。":diff?"上表对照原安排填写，下方合计已按重新推荐的动作计算。修正差额跟随本人，只在今天有效。":"只保留今天与自动估算的差额。换行动时，差额会加在新估算上。进入下一天后自动清空。";
   button.disabled=!E.valid(candidate);
   if(button.disabled)warning.textContent="请核对填写的数值。";
   preview=candidate;
 }
 function paint(){
   const team=E.team(source);
   const noBase=source.sim.people.some(p=>p.v.some(v=>v===null));
   for(const b of $("deltaModes").children)b.setAttribute("aria-pressed",String(b.value===mode));
   $("deltaHelp").textContent={
     net:"填今天实际增加或减少的总点数。例如预计 +66、实际 +72，填 72。填 0 表示今天没有变化。",
     adjust:"只填事件或状态额外带来的点数。例如预计 +66，额外 +6 填 6，减少 10 填 -10。",
     final:"直接填行动结束后游戏显示的属性总值，系统按晨值反算变化。"+(noBase?"未录入晨值的项目，请改用「实际增减」。":"")
   }[mode];
   const html=E.I.map(i=>{
     const p=source.sim.people[i],name=esc(team[i]);
     const grid=E.dims.map((stat,j)=>{
       const raw=baseline.rows[i].estimate[j],base=p.v[j],automatic=nominal(i,j),extra=values[i][j];
       const disabled=automatic===null,id="d"+i+j;
       let v=disabled?"":String(automatic+extra);
       if(mode==="final"&&!disabled&&Number(v)<0)v="0";
       return `<div class="deltaCell ${extra?"edited":""}">
          <label for="${id}">${stat}<small>${mode==="final"?(base===null?"缺晨值":"晨值 "+base):"预计 "+signed(raw)}</small></label>
          <div class="entryField">
            <button type="button" class="switchSign" aria-label="切换${name}的${stat}正负号" ${mode==="final"?"hidden":""}>±</button>
            <input id="${id}" class="dailyNum" aria-label="${name} · ${stat}" inputmode="decimal" autocomplete="off" type="text" maxlength="13" value="${v}" placeholder="${disabled?"—":automatic}" ${disabled?"disabled":""}>
          </div>
          <span class="deltaResult">${disabled?"缺晨值":""}</span>
        </div>`;
     }).join("");
     return `<div class="deltaPerson"><div class="deltaName"><b>${name}</b><span>${E.isCore(source,i)?"核心":"辅助"}</span></div>${grid}</div>`;
   }).join("");
   $("deltaGrid").innerHTML=html;
   $("deltaGrid").querySelectorAll(".dailyNum").forEach(input=>{
     input.addEventListener("focus",()=>input.select());
     input.addEventListener("input",readGrid);
     input.addEventListener("keydown",e=>{
       if(e.key==="Enter"){e.preventDefault();input.blur()}
     });
     input.previousElementSibling.onclick=()=>{
       const n=readValue(input)??Number(input.placeholder);
       input.value=Number.isFinite(n)&&n!==0?String(-n):"-";
       input.focus();input.setSelectionRange(input.value.length,input.value.length);readGrid();
     };
   });
   readGrid();
 }
 function enter(o,z,i,j){
   if(!z||!o.sim)return;
   source=E.copy(o);day=z;mode="net";values=E.copy(o.daily||E.blankDay());
   baseline=E.calc(E.withoutDay(o),day);
   $("deltaTitle").textContent=`第 ${o.day} 养成日 · 修正属性变化`;
   $("rerankLine").hidden=!!o.phase;$("rerank").checked=!!o.rerank&&!o.phase;
   paint();modal.showModal();modal.scrollTop=0;
   if(i!==undefined){const target=$("d"+i+j);target.focus();target.select()}
 }
 for(const btn of $("deltaModes").children)btn.onclick=()=>{
   if(btn.value===mode)return;
   if(!readGrid()){problems.field.focus();return}
   mode=btn.value;paint();
 };
 $("restoreDay").onclick=()=>{values=E.blankDay();$("rerank").checked=false;paint()};
 $("rerank").onchange=()=>readGrid();
 $("deltaCancel").onclick=$("deltaClose").onclick=()=>modal.close();
 form.onsubmit=e=>{
   e.preventDefault();
   if(!readGrid()){problems.field.focus();return}
   if(!preview||!E.valid(preview))return;
   if(JSON.stringify(readState())!==JSON.stringify(source)){
     $("deltaMessage").textContent="进度有变化，请关闭后重新打开。";return;
   }
   modal.close();
   if(JSON.stringify(preview)===JSON.stringify(source))return;
   commit(preview);
   note(E.adjusted(preview)?"已更新第 "+source.day+" 养成日的属性变化":"已恢复自动估算");
 };
 return enter;
}
