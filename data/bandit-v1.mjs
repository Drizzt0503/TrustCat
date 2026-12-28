// Original territory names, intimacy ranks and facility effects are from early
// community archive tables. Enemy squads/reward amounts and later counts are
// adjustable TrustCat estimates, not claims about the original enemy database.
export const BANDIT_SOURCES={
 official:"https://www.gamecity.ne.jp/nobunyaga/niconico/nobunyaga.html",
 trustPatch:"https://www.gamecity.ne.jp/nobunyaga/news/body_0150.htm",
 ranksZh:"https://web.archive.org/web/20170409014712id_/http://nobunyagafb.wiki.fc2.com/wiki/%E5%A4%A7%E5%90%8D%E8%A6%AA%E5%AF%86%E5%BA%A6",
 ranksJp:"https://web.archive.org/web/20171214165825id_/http://nobunyaganoyabo.wiki.fc2.com/wiki/%E5%A4%A7%E5%90%8D%E3%81%A8%E3%81%AE%E8%A6%AA%E5%AF%86%E5%BA%A6",
 facilities:"https://web.archive.org/web/20170409014717id_/http://nobunyagafb.wiki.fc2.com/wiki/%E5%A4%A7%E5%90%8D%E8%A8%AD%E6%96%BD",
 world:"https://xm-game.yeyou.com/news/06132013/153946900.shtml",
 firstFour:"https://www.ptt.cc/bbs/Koei/M.1334684500.A.266.html",
 travel:"https://www.ptt.cc/bbs/nobunyaga/M.1353041916.A.205.html",
 player:"https://forum.gamer.com.tw/C.php?bsn=19881&snA=1835",
 trustReport:"https://nodamegumi.pixnet.net/blog/posts/7089631387",
 earlyNames:"https://www.ptt.cc/bbs/ONLINE/M.1298468073.A.10D.html"
};
const d=(id,name,castle,region,facility,bonus)=>({id,name,castle,region,facility,bonus});
export const DAIMYO=[
 d("date","伊達家","米澤城","東","松島","風"),
 d("mogami","最上家","山形城","東","櫻桃","buildTime"),
 d("hojo","北條家","小田原城","東","燈籠","地"),
 d("takeda","武田家","躑躅崎館","東","葡萄","空"),
 d("uesugi","上杉家","春日山城","東","大米","火"),
 d("tokugawa","德川家","濱松城","東","鰻魚","水"),
 d("oda","織田家","清洲城","中央","獸頭瓦","火"),
 d("saito","齋藤家","稻葉山城","中央","鸕鶿飼","空"),
 d("miyoshi","三好家","飯盛山城","中央","老虎","地"),
 d("ashikaga","足利家","二條御所","中央","金閣寺","火"),
 d("mori","毛利家","吉田郡山城","西","嚴島神社","空"),
 d("amago","尼子家","月山富田城","西","出雲大社","風"),
 d("chosokabe","長宗我部家","岡豐城","西","鰹魚","水"),
 d("ryuzoji","龍造寺家","佐嘉城","西","唐津神祭","buildTime"),
 d("otomo","大友家","府內城","西","高崎山","buildTime"),
 d("shimazu","島津家","內城","西","櫻島白蘿蔔","地")
];
// The 2012 player report specifies four one-star wins; 2017 Japanese table
// instead records three, second tier 10. Later counts were blank: estimated.
export const INTIMACY=[
 {name:"疏遠",min:1,max:1,required:4,requiredEvidence:"2012-player (2017:3)",permit:null},
 {name:"認識",min:1,max:2,required:10,requiredEvidence:"2017-fc2",permit:"樂市樂座"},
 {name:"關心",min:1,max:3,required:12,requiredEvidence:"estimate",permit:"溫泉"},
 {name:"好意",min:1,max:4,required:15,requiredEvidence:"estimate",permit:"合作道場／喵紋"},
 {name:"友好",min:2,max:5,required:18,requiredEvidence:"estimate",permit:"足輕、騎馬、鐵砲練兵場"},
 {name:"親密",min:3,max:6,required:20,requiredEvidence:"estimate",permit:null},
 {name:"信賴",min:1,max:7,required:null,requiredEvidence:"max",permit:"大名固有設施"}
];
export const BANDIT_RULES={facilityCost:222,facilityDays:3,orbBonus:.10,buildSpeedBonus:.10,buildEvidence:"2012/2015 FC2; build time 72h, one facility per daimyo, effects stack"};
// Tiers are deliberately approachable at level 1; each higher tier adds
// stronger original catalog generals, training and initial enemy HP.
// Original bandit troop lineups were not recovered: all rows are estimates.
export const BANDIT_TIERS=[
 {star:1,specialty:0,other:0,hp:380,skillSlots:1,winNP:12,winGems:35,winOrbs:6,groups:[
  {name:"野賊",ids:["4006","4049"],formation:"offense",map:"plain",weather:"clear"},
  {name:"山賊",ids:["4075","4067"],formation:"offense",map:"mountain",weather:"clear"},
  {name:"忍者眾",ids:["4042","4056"],formation:"offense",map:"plain",weather:"rain"}]},
 {star:2,specialty:2,other:1,hp:550,skillSlots:2,winNP:18,winGems:45,winOrbs:9,groups:[
  {name:"野賊",ids:["4021","4020","4056"],formation:"offense",map:"plain",weather:"clear"},
  {name:"一向眾",ids:["4030","4045","4075"],formation:"defense",map:"plain",weather:"clear"},
  {name:"忍者眾",ids:["4015","4022","4042"],formation:"raid",map:"mountain",weather:"rain"}]},
 {star:3,specialty:5,other:3,hp:700,skillSlots:2,winNP:25,winGems:55,winOrbs:13,groups:[
  {name:"野賊",ids:["4010","4014","4020","4021"],formation:"offense",map:"plain",weather:"clear"},
  {name:"海賊",ids:["4047","4048","4005","4020"],formation:"raid",map:"river",weather:"clear"},
  {name:"忍者眾",ids:["4094","4056","4015","4064"],formation:"raid",map:"mountain",weather:"rain"}]},
 {star:4,specialty:8,other:5,hp:820,skillSlots:3,winNP:35,winGems:65,winOrbs:18,groups:[
  {name:"野賊",ids:["4055","4050","4030","4026"],formation:"offense",map:"plain",weather:"clear"},
  {name:"一向眾",ids:["3019","4037","4082","4054"],formation:"defense",map:"mountain",weather:"clear"},
  {name:"海賊",ids:["3067","4014","4005","4047"],formation:"raid",map:"river",weather:"rain"}]},
 {star:5,specialty:12,other:8,hp:950,skillSlots:3,winNP:48,winGems:75,winOrbs:23,groups:[
  {name:"野賊",ids:["3065","3027","3060","3014","4014"],formation:"offense",map:"plain",weather:"clear"},
  {name:"一向眾",ids:["3019","3034","3046","4055"],formation:"protect",map:"mountain",weather:"clear"},
  {name:"忍者眾",ids:["3047","3037","3056","3069"],formation:"raid",map:"mountain",weather:"rain"}]},
 {star:6,specialty:16,other:12,hp:1000,skillSlots:3,winNP:65,winGems:90,winOrbs:28,groups:[
  {name:"精銳賊兵",ids:["1004","3011","3027","3074"],formation:"offense",map:"plain",weather:"clear"},
  {name:"精銳一向眾",ids:["3034","3066","3050","4030"],formation:"defense",map:"mountain",weather:"rain"},
  {name:"精銳海賊",ids:["2034","3067","3014","3085"],formation:"raid",map:"river",weather:"clear"}]},
 {star:7,specialty:20,other:15,hp:1000,skillSlots:3,winNP:85,winGems:100,winOrbs:35,groups:[
  {name:"強豪賊兵",ids:["1006","1004","3027","3046"],formation:"offense",map:"plain",weather:"clear"},
  {name:"強豪一向眾",ids:["1011","3034","3065","3046"],formation:"protect",map:"mountain",weather:"rain"},
  {name:"強豪海賊",ids:["1019","2034","3067","3014"],formation:"raid",map:"river",weather:"clear"}]}
];
// Rank 1–6 enemy army is a separate promotion encounter, not a regular bandit.
// Presets are historical-catalog proxies, not source-confirmed locked lineups.
export const PROMOTION_TIERS=[
 {specialty:1,other:0,hp:470,ids:["4004","4033","4045"],formation:"offense"},
 {specialty:4,other:2,hp:620,ids:["4012","4014","4030","4021"],formation:"defense"},
 {specialty:7,other:4,hp:760,ids:["4055","4050","4015","4030"],formation:"offense"},
 {specialty:10,other:6,hp:880,ids:["3065","3027","4014","3014"],formation:"raid"},
 {specialty:14,other:9,hp:980,ids:["3066","3034","3046","3065"],formation:"protect"},
 {specialty:18,other:12,hp:1000,ids:["1001","3027","3011","3046"],formation:"defense"}
];
