import fs from "node:fs";
const read=p=>fs.readFileSync(p,"utf8");
let js=read("data/roster-2012.mjs").replace(/^export /gm,"")+"\n"+read("data/cards.mjs").replace(/^import .*\n/m,"").replace(/^export /gm,"")+"\n"+read("src/v2.mjs").replace(/^import .*\n/m,"").replace(/^export /gm,"")+"\n"+read("public/app.js").replace(/^import .*\n/gm,"");
// Module scopes have separate helpers; app needs distinct local names from engine.
const split=js.indexOf("const $=id=>");js=js.slice(0,split)+"\n{\n"+js.slice(split)+"\n}\n";
let html=read("public/index.html").replace('<link rel="stylesheet" href="style.css">',"<style>"+read("public/style.css")+"</style>").replace('<script type="module" src="app.js"></script>',()=>'<script type="module">\n'+js.replaceAll("</script>","<\\/script>")+'\n</script>');
fs.mkdirSync("dist",{recursive:true});fs.writeFileSync("dist/index.html",html);fs.writeFileSync("dist/app.js",read("public/app.js"));fs.writeFileSync("dist/style.css",read("public/style.css"));
