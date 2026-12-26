"use strict";
const Programs=(()=>{
  // Observations from different days remain separate. No template fixes a particular host.
  const raw=[
    ["弹唱歌会","1101",6916,219,[0,25,0],[0,38,0]],
    ["弹唱歌会","1101",5236,178,[0,22,0],[0,33,0]],
    ["外卖判官","1011",6076,198,[0,0,23],[0,0,34]],
    ["外卖判官","1011",5236,178,[0,0,20],[0,0,29]],
    ["Boss挑战","1014",7854,198,[0,22,0],[10,42,22]],
    ["Boss挑战","1032",7854,198,[0,0,20],[10,25,37]],
    ["练琴回","1000",2618,79,[12,0,10],[0,0,0]],
    ["练琴回","1000",2618,79,[0,11,10],[0,0,0]],
    ["主题歌会","0111",5236,178,[0,22,0],[0,33,0]],
    ["特别演出","0321",7854,198,[0,0,20],[29,9,37]],
    ["演奏回","0100",2618,79,[12,0,10],[0,0,0]]
  ];
  const presets=raw.map(([title,digits,fans,pts,common,extra])=>({title,req:Array.from(digits,Number),fans,pts,common,extra,host:-1}));
  const key="xh.broadcast.templates.v1";
  const fields=["title","req","fans","pts","common","extra"];
  const usable=c=>c&&typeof c.title==="string"&&c.title.trim()&&c.title.length<=40&&
    [c.req,c.common,c.extra].every((r,i)=>Array.isArray(r)&&r.length===(i?3:4)&&r.every(v=>Number.isInteger(v)&&v>=0&&v<=(i?999999:9999)))&&
    [c.fans,c.pts].every(v=>v===null||(Number.isInteger(v)&&v>=0&&v<=999999999));
  function saved(){try{const a=JSON.parse(localStorage.getItem(key));return Array.isArray(a)?a.filter(usable):[]}catch{return []}}
  function store(list){try{localStorage.setItem(key,JSON.stringify(list));return true}catch{return false}}
  const sig=c=>JSON.stringify(fields.map(k=>c[k]));
  function add(c){
    if(!usable(c)||!c.title.trim()||/^直播\s*\d+$/.test(c.title)||c.title==="未命名直播")return "请先填写直播名称和有效数值";
    const a=saved(),v={...c,title:c.title.trim(),host:-1};
    if([...a,...presets].some(t=>sig(t)===sig(v)))return "同一组模板已存在";
    return store([v,...a])?"已存入本机模板":"保存失败，请检查浏览器本地存储";
  }
  function remove(c){return store(saved().filter(v=>sig(v)!==sig(c)))}
  function titles(){return [...new Set([...saved(),...presets].map(v=>v.title))]}
  function fallback(name){return !name?.trim()||/^直播\s*\d+$/.test(name)?"未命名直播":name.trim()}
  function draw({pane,E,source,apply,notify}){
    const items=saved();
    pane.replaceChildren();pane.className="templatePanel";
    const details=document.createElement("details"),summary=document.createElement("summary"),list=document.createElement("div"),hint=document.createElement("p");
    details.id="catalog";summary.textContent=`选择直播模板 · ${titles().length} 种名称 / ${items.length+presets.length} 组`;
    hint.className="helper";hint.textContent="选择后填入当前候选，保留主持人选项。数值来自不同场次，可继续修改。";
    list.className="presetList";
    details.append(summary,hint,list);pane.append(details);
    const actionbar=document.createElement("div");actionbar.className="row templateActions";
    const mk=(txt,cls)=>{const b=document.createElement("button");b.type="button";b.className=cls;b.textContent=txt;return b};
    const keep=mk("存为我的模板","textbtn"),clear=mk("清空当前填写","textbtn"),notice=document.createElement("span");
    keep.id="savePreset";clear.id="clearCard";notice.setAttribute("role","status");
    actionbar.append(keep,notice,clear);pane.append(actionbar);
    const nums=values=>values.map((n,i)=>n?["意","逻","感"][i]+"+"+n:"").filter(Boolean).join(" ")||"无";
    function section(label,rows,local){
      const labelEl=document.createElement("div");labelEl.className="presetLabel";labelEl.textContent=label;list.append(labelEl);
      for(const c of rows){
        const wrapper=document.createElement("div");wrapper.className="presetOption";
        const b=mk("","presetButton"),title=document.createElement("strong"),req=document.createElement("span"),bonus=document.createElement("small");
        title.textContent=c.title;
        req.textContent=c.req.map((n,i)=>n?["唱","舞","游","杂"][i]+n:"").filter(Boolean).join(" · ")||"专长不限";
        bonus.textContent=`粉丝 ${c.fans??"—"}　积分 ${c.pts??"—"}　参与者 ${nums(c.common)}　主持额外 ${nums(c.extra)}`;
        b.dataset.title=c.title;b.dataset.fans=c.fans??"";
        b.append(title,req,bonus);
        b.onclick=()=>{const current=source();if(current)apply({...E.copy(c),host:current.host})};
        wrapper.append(b);
        if(local){
          const del=mk("移除","textbtn delPreset");del.setAttribute("aria-label","移除 "+c.title+" 模板");
          del.onclick=()=>{if(!remove(c)){notify("无法移除模板");return}draw({pane,E,source,apply,notify});pane.querySelector("details").open=true;notify("已从本机模板移除")};
          wrapper.append(del);
        }
        list.append(wrapper);
      }
    }
    if(items.length)section("我的模板 · 保存在当前浏览器",items,true);
    section("截图参考模板",presets,false);
    keep.onclick=()=>{
      const c=source();if(!c)return;
      const message=add(c);
      if(message==="已存入本机模板"){
        const open=details.open;draw({pane,E,source,apply,notify});pane.querySelector("details").open=open;
        pane.querySelector("[role=status]").textContent=message;
      }else notice.textContent=message;
    };
    clear.onclick=()=>apply(E.card());
  }
  return {presets,titles,add,remove,saved,draw,fallback};
})();
if(typeof module!=="undefined")module.exports=Programs;
