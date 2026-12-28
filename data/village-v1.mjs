// Reference: 2012 building overview (forum.gamer.com.tw/C.php?bsn=19881&snA=3198)
// Virtual-day economy for headless play. Exact construction costs/time are experimental.
export const FACILITIES={
 hall:{name:"館",desc:"提升其他設施的可建設等級",element:"地"},
 rice:{name:"水田",desc:"提高每日兵糧收成",element:"水"},
 granary:{name:"米倉",desc:"增加收成可存兵糧的上限",element:"地"},
 treasury:{name:"寶物庫",desc:"提升五輪玉每日收成可儲存上限",element:"空"},
 hotSpring:{name:"溫泉",desc:"減少補兵耗糧、增加每日恢復",element:"水"},
 ultimateLab:{name:"奧義開發所",desc:"高階奧義開發及減少耗玉",element:"空"},
 dojo:{name:"連攜道場",desc:"加強連攜武將的奧義蓄積",element:"風"},
 fire:{name:"火修練場",desc:"火修練耗玉折減",element:"火"},
 earth:{name:"地修練場",desc:"地修練耗玉折減",element:"地"},
 wind:{name:"風修練場",desc:"風修練耗玉折減",element:"風"},
 water:{name:"水修練場",desc:"水修練耗玉折減",element:"水"},
 void:{name:"空修練場",desc:"空修練耗玉折減",element:"空"},
};
export const TRAIN_FACILITY={"火":"fire","地":"earth","風":"wind","水":"water","空":"void"};
export const VILLAGE_RULES={riceCap:2600,orbCap:1000,riceGain:90,riceSpace:400,orbSpace:250,trainDiscount:.04,craftDiscount:.04,recoveryGain:30,restDiscount:.06,linkCharge:4,upgradeNP:60,upgradeOrbs:25};
