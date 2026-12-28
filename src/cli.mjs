import {GAME_MODE_CATALOG} from "./game-modes-v1.mjs";
import {runExperiment} from "./experiments-v1.mjs";
import {createCampaign,campaignStep} from "./campaign-v1.mjs";
import {readFileSync} from "node:fs";
import {runBattle as simulate,runBatch as batch} from "./dispatch.mjs";
try {
  const [mode,file="examples/historical.json",seedText="1",countText="100",...rest]=process.argv.slice(2);
  if(mode==="campaign-new"){console.log(JSON.stringify(createCampaign({seed:Number(process.argv[3]??1),starter:process.argv[4]??"3049"})));}
  else if(mode==="experiment"){console.log(JSON.stringify(runExperiment(JSON.parse(readFileSync(file,"utf8")))));}
  else if(mode==="modes-catalog"){console.log(JSON.stringify(GAME_MODE_CATALOG));}
  else if(mode==="campaign-step"||mode==="mode-step"){const data=JSON.parse(readFileSync(file,"utf8"));console.log(JSON.stringify(campaignStep(data.state,data.action,{trace:data.trace??false})));}
  else { const scenario=JSON.parse(readFileSync(file,"utf8")),seed=Number(seedText);
  const out=mode==="battle"?simulate(scenario,{seed,trace:countText!=="--no-trace"}):mode==="batch"?batch(scenario,{seed,count:Number(countText)}):null;
  if(!out||rest.length)throw new Error("Usage: node src/cli.mjs battle [scenario.json] [seed] [--no-trace] | batch [scenario.json] [seed] [count]");
  console.log(JSON.stringify(out)); }
}catch(e){console.error(e.message);process.exitCode=1;}
