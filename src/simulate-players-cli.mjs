import {PlayerPvpStore} from "./player-pvp-v1.mjs";
import {runPopulation,verifyPopulation} from "./simulated-players-v1.mjs";
const args=process.argv.slice(2),arg=(name,def)=>{const i=args.indexOf(name);return i===-1?def:args[i+1];};
const db=arg("--db",process.env.TRUSTCAT_PLAYER_DB);
if(!db)throw Error("Specify --db <SQLite path> or TRUSTCAT_PLAYER_DB");
const store=new PlayerPvpStore(db);
try{
 const results=args.includes("--verify-only")?verifyPopulation(store,arg("--pool","research")):runPopulation(store,{pool:arg("--pool","research"),players:Number(arg("--players",100)),days:Number(arg("--days",10)),seed:Number(arg("--seed",42)),publishEvery:Number(arg("--publish-every",3)),spread:args.includes("--spread"),onProgress:(r,i,n)=>{if(i%10===0||i===n)console.error(i+"/"+n+" · "+r.strategy+" · day "+r.day);}});
 console.log(JSON.stringify(results,null,2));
}finally{store.close();}
