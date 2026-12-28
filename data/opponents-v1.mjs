// Hand-authored NPC tactics, not a claim about historical armies or online users.
export const NPC_STYLES={
 north:[
  [{label:"騎兵突擊",formation:"offense",hint:"靠機動與單體攻擊搶先擊破主將"},{label:"高速突進",formation:"raid",hint:"高速騎兵牽制及迴避"}],
  [{label:"騎兵護衛",formation:"defense",hint:"騎兵前排兼護衛，後排補師"},{label:"騎兵指揮",formation:"raid",hint:"軍配與鼓舞提高團隊效率"}],
  [{label:"精銳騎兵指揮",formation:"offense",hint:"高火強攻與支援技"},{label:"高速騎兵軍團",formation:"raid",hint:"高機動、主力突擊及治療"}]],
 center:[
  [{label:"鐵砲射擊",formation:"defense",hint:"靠射程與護衛保持距離"},{label:"遠射支援",formation:"raid",hint:"遠距攻擊、增益與伏兵"}],
  [{label:"狙擊破陣",formation:"offense",hint:"遠距狙擊與高火武將"},{label:"三段射擊",formation:"defense",hint:"鐵砲多段攻擊，具雨天能力"}],
  [{label:"鐵砲重火力",formation:"offense",hint:"高火鐵砲多段火力"},{label:"高速狙擊",formation:"raid",hint:"狙擊和行動速度搶先手"}]],
 south:[
  [{label:"山地遊擊",formation:"raid",hint:"伏兵、投石與適地足輕"},{label:"山岳盾隊",formation:"defense",hint:"足輕防禦與補師"}],
  [{label:"反擊護衛",formation:"defense",hint:"反擊、守護與雙治療"},{label:"消耗治療",formation:"defense",hint:"以兩名治療者延長戰鬥"}],
  [{label:"劍豪續戰",formation:"offense",hint:"強力連擊加雙補師"},{label:"劍豪爆發",formation:"offense",hint:"近戰固有技能與反擊"}]],
};
export const NPC_TIER_RULES=[{hp:650,skillSlots:1,level:1,specialty:0,other:0},{hp:900,skillSlots:2,level:2,specialty:4,other:2},{hp:1000,skillSlots:3,level:3,specialty:8,other:4}];
