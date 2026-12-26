import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {resolve,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";

const root=fileURLToPath(new URL("../",import.meta.url));
const text=f=>readFileSync(resolve(root,"web",f),"utf8").replace(/\r\n?/g,"\n");
const body=f=>{
  const m=text(f).match(/<body [^>]+>([\s\S]*)<\/body>/);
  if(!m)throw new Error("Missing page body in "+f);
  return m[1].replaceAll('href="plan.html"','href="#plan"').replaceAll('href="index.html"','href="#guide"');
};
const logo="data:image/svg+xml;base64,"+Buffer.from(text("logo.svg")).toString("base64");
const boot=`const inPlan=location.hash==="#plan"||location.hash.startsWith("#p=");document.body.dataset.page=inPlan?"plan":"guide";document.body.append(document.getElementById(inPlan?"live":"quick").content.cloneNode(true));window.addEventListener("hashchange",()=>location.reload());`;
const files=[...text("plan.html").matchAll(/<script defer src="([a-z0-9-]+\.js)"><\/script>/g)].map(m=>m[1]);
if(files.at(-1)!=="site.js"||!files.includes("transfer.js")||!files.includes("version.js"))throw new Error("Unexpected script manifest");
const sources=[boot,...files.map(f=>f!=="site.js"?text(f):text(f)
  .replaceAll('href="index.html"','href="#guide"').replaceAll('href="plan.html"','href="#plan"')
  .replace('?"index.html":"plan.html"','?"#guide":"#plan"')
  .replace('src="logo.svg"','src="'+logo+'"')
  .replace('location.pathname+location.search','"#plan"')
  .replace('const offline=location.protocol==="file:"','const offline=true'))];
if(sources.some(s=>/<\/script/i.test(s)))throw new Error("Script content cannot be inlined safely");
const hashes=sources.map(s=>"'sha256-"+createHash("sha256").update(s).digest("base64")+"'").join(" ");
const policy="default-src 'none'; script-src "+hashes+"; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'; base-uri 'none'; form-action 'none'; object-src 'none'";
const html=[
  '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">',
  '<meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="'+policy+'">',
  '<title>虚环 · 养成助手（离线版）</title><link rel="icon" href="'+logo+'"><style>'+text("site.css")+'</style></head><body>',
  '<template id="quick">'+body("index.html")+'</template><template id="live">'+body("plan.html")+'</template>',
  ...sources.map(s=>'<script>'+s+'</script>'),'</body></html>'
].join("\n");
const output=resolve(root,"release","虚环养成助手.html");
mkdirSync(dirname(output),{recursive:true});
writeFileSync(output,html,"utf8");
console.log("Built release/虚环养成助手.html");
