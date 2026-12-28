// Shared conversion from a published (attacker-side) immutable army to the
// opposing side. Only server-selected records enter authoritative mode actions.
export function snapshotEnemy(scenario,snapshot){
 const team=JSON.parse(JSON.stringify(snapshot.team));
 for(const u of team.units){u.id="b"+u.cardId;u.x=scenario.board.width-1-u.x;}
 for(const ult of team.ultimates??[]){ult.casterId="b"+ult.casterId.slice(1);ult.linkerId="b"+ult.linkerId.slice(1);}
 return team;
}
export function snapshotReference(snapshot){
 return {id:snapshot.id,playerId:snapshot.playerId,name:snapshot.name,kind:snapshot.kind,revision:snapshot.revision};
}
export function snapshotPower(team){
 return team.units.reduce((n,u)=>n+u.attack+u.defense+u.speed+u.virtue+u.strategy+u.skills.reduce((a,k)=>a+12+5*(u.skillLevels?.[k]??1),0),0);
}
