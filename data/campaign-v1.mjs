// Fictional, local campaign prototype. Historical sources establish structure,
// not the new economy's exact numbers (see docs/campaign-v1.md).
export const CAMPAIGN_VERSION=1;
export const ELEMENTS=["火","地","風","水","空"];
export const ATTRIBUTE={火:"attack",地:"defense",風:"speed",水:"virtue",空:"strategy"};
export const FACTIONS={takeda:"武田軍",uesugi:"上杉軍"};
export const CAMPAIGN_NAME="川中島之戰";
export const STARTER_CARDS=["1003","3027","3014","3002","3015"];
export const STARTER_CHOICES=["3049","3027","3011"];
export const HISTORICAL_STARTERS=["4030","4014","4015","4005","4064"];
export const RESERVE_CARDS=["3046","2002"];
export const CAMPAIGN_RULES={
 maxDays:5,maxStreak:10,maxOwned:400,maxTraining:20,initialCapacity:50,maxCapacity:80,capacityStep:5,capacityNP:100,
 growthScale:.045,growthFlat:.5,trainingCostBase:20,trainingCostStep:4,historicalGrowth:1,specialtyLimit:1,trainingMerit:1,battleRounds:10,survivorDecision:1,
 historicalProgression:1,trainingCostScale:.10,trainingFacilityLimit:1,historicalCampaign:1,skillGrowth:1,opponentStyles:1,gemDrawCost:100,legacyTicketGems:300,transferNP:90,capacityMaterialNP:90,dismissNP:25,convertOrbRice:.4,convertOrbOther:.66,
 startRice:900,startNP:500,startOrbs:180,startGems:1000,harvestGems:100,harvestRice:450,harvestNP:60,harvestOrbs:35,dailyRecovery:100,restHpPerRice:20,
 riceScale:1,retreatRice:25,winGems:100,drawGems:60,lossGems:40,endWinGems:300,winNP:85,drawNP:40,lossNP:25,winOrbs:15,drawOrbs:8,lossOrbs:5,skillOrbBonus:2,
 winMerit:1,drawMerit:1,lossMerit:1,winScore:20,drawScore:6,lossScore:2,streakScore:2,
 allyMin:8,allyMax:22,rivalMin:10,rivalMax:23,frontLimit:3,dayRewardNP:45,endWinNP:250,endDrawNP:140,endLossNP:100,
 gemOdds:{普:.60,珍:.30,稀:.08,極:.015,寶:.005},
};
export const RARITIES=["普","珍","稀","極","寶"];
// 2011 strategy-guide community transcription; food cost changed in later patches.
// Tuple [max merit, title, five-wheel reward multiplier, raw rice, retained wound fraction].
export const MERIT_RANKS=[
 [20,"雜兵",.85,100,.75],[50,"徒士頭",.90,140,.72],[90,"馬迴",.95,190,.69],[120,"組頭",1,250,.66],
 [150,"足輕大將",1.05,320,.63],[180,"軍目付",1.10,400,.60],[200,"軍奉行",1.15,490,.57],
 [225,"侍大將",1.20,590,.54],[254,"宿將",1.25,700,.51],[255,"名將",1.30,820,.48]
];
// Distinct NPC presets for each lane; three gradations (scout, regular, elite).
// All IDs refer to the existing historical catalog; these are not reconstructed historical armies.
export const LANES=[
 {id:"north",name:"上路 · 平原",map:"plain",weather:"clear",description:"騎兵進攻；平原適合高機動部隊。",opponents:[
  [["3002","3020","3039","3034"],["3011","3020","3014","3027"]],
  [["3011","3027","3031","3014"],["3004","3041","3002","3046"]],
  [["1006","1004","3027","3046"],["1001","3027","3011","3039","3020"]]]},
 {id:"center",name:"中路 · 渡河",map:"river",weather:"clear",description:"水域限制行軍，中央窄口可集中護衛。",opponents:[
  [["3012","3024","3014","3034"],["3010","3034","3047","3019"]],
  [["3036","3013","3014","3027"],["3040","3012","3034","3051"]],
  [["1003","3013","3027","3014"],["1007","3036","3034","3014","3024"]]]},
 {id:"south",name:"下路 · 山岳",map:"mountain",weather:"rain",description:"山地與雨天，足輕適合此路。",opponents:[
  [["3060","3047","3039","3034"],["3059","3061","3015","3047"]],
  [["3066","3062","3046","3015"],["3059","3060","3064","3070"]],
  [["1011","3015","3034","3046"],["1014","3062","3066","3046"]]]}
];
export const CAMPAIGN_SOURCES={
 official:"https://gvo.wasabii.com.tw/notice/noticeContent.aspx?K=17583",
 campaign:"https://xm-game.yeyou.com/ziliao/yxts_all.shtml",
 merit:"https://forum.gamer.com.tw/C.php?bsn=19881&snA=1394",
 training:"https://forum.gamer.com.tw/C.php?bsn=19881&snA=1835",
 gacha:"https://forum.gamer.com.tw/Co.php?bsn=19881&sn=22148",
};
