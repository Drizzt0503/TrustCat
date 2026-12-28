import fs from "node:fs";
import path from "node:path";
const read=p=>fs.readFileSync(p,"utf8");
// Tiny static bundler for this dependency-free project. Each source module gets its
// own lexical scope; named imports/exports are resolved from the dependency graph.
const modules=new Map(),chunks=[];
function bundle(p){
 p=path.normalize(p);if(modules.has(p))return modules.get(p);
 const id="module_"+modules.size;modules.set(p,id);
 let source=read(p),exports=[];
 source=source.replace(/^import\s+\{([^}]+)\}\s+from\s+["']([^"']+)["'];?\s*$/gm,(_,names,rel)=>{
  const dep=bundle(path.join(path.dirname(p),rel));const fields=names.split(",").map(x=>x.trim().replace(/\s+as\s+/," : "));return "const {"+fields.join(",")+"}="+dep+";";
 });
 source=source.replace(/^export\s+(const|let|function|class)\s+([A-Za-z_$][\w$]*)/gm,(_,kind,name)=>{exports.push(name);return kind+" "+name;});
 if(/^\s*(import|export)\s/m.test(source))throw new Error("Unsupported module syntax in "+p);
 chunks.push("const "+id+"=(()=>{\n"+source+"\nreturn {"+exports.join(",")+"};\n})();\n");return id;
}
bundle("public/app.js");const js=chunks.join("\n");
const html=read("public/index.html").replace('<link rel="stylesheet" href="style.css">',"<style>"+read("public/style.css")+"</style>").replace('<script type="module" src="app.js"></script>',()=>'<script type="module">\n'+js.replaceAll("</script>","<\\/script>")+'\n</script>');
fs.mkdirSync("dist",{recursive:true});fs.writeFileSync("dist/index.html",html);fs.writeFileSync("dist/app.js",read("public/app.js"));fs.writeFileSync("dist/style.css",read("public/style.css"));
