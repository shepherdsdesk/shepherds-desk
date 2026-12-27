"use strict";
// Catalog mapping for the user's locally supplied EM_Orch-V2 SoundFont.
// No samples or musical material are bundled here.
const Orchestra=(()=>{
 const names={0:"플루트",1:"오보에",2:"클라리넷",3:"바순",4:"바이올린 18인조",5:"바이올린 11인조",6:"바이올린 앙상블",7:"비올라",8:"첼로",9:"콘트라베이스",10:"트럼펫 앙상블",12:"트롬본",13:"프렌치 호른",14:"어쿠스틱 피아노",15:"첼레스타",16:"플루트 (부드러운 음색)",35:"바이올린 (느린 비브라토)",39:"오보에 솔로",40:"오보에 (변형)",41:"팬플루트",42:"피들",43:"바이올린 솔로",44:"플루트 솔로",45:"플루트 (표현형)",46:"플루트 (비브라토)",47:"오카리나",48:"리코더",49:"트럼펫 솔로"};
 const groups={14:"건반",15:"건반",4:"현악",5:"현악",6:"현악",7:"현악",8:"현악",9:"현악",35:"현악",42:"현악",43:"현악",10:"금관",12:"금관",13:"금관",49:"금관"};
 const featured=[14,15,4,5,7,8,9,43,0,1,2,3,10,12,13,49,41,48];
 function is(font){return !!font?.presets?.some(p=>p.bank===20&&p.program===14&&/piano/i.test(p.name))&&font.presets.some(p=>p.bank===20&&p.program===4&&/violin/i.test(p.name))&&font.presets.some(p=>p.bank===20&&p.program===8&&/cello/i.test(p.name))}
 function label(p){return p.bank===20&&names[p.program]?names[p.program]:p.bank===128&&p.program===20?"오케스트라 타악기":p.name}
 function catalog(font,studio){let ps=font.presets.filter(p=>p.bank===20&&(studio||featured.includes(p.program)));return ps.sort((a,b)=>{let ga=["건반","현악","목관","금관"].indexOf(groups[a.program]||"목관"),gb=["건반","현악","목관","금관"].indexOf(groups[b.program]||"목관");return ga-gb||a.program-b.program}).map(p=>({patch:p.bank+":"+p.program,name:label(p),desc:groups[p.program]||"목관"}))}
 function gm(program){if(program<=7)return 14;if(program<=15)return 15;if(program<=23)return 14;if(program<=31)return 14;if(program<=39)return 9;const map={40:43,41:7,42:8,43:9,44:4,45:4,46:14,47:15,48:4,49:5,50:4,51:5,52:4,53:5,54:5,55:10,56:49,57:12,58:12,59:10,60:13,61:10,62:10,63:13,64:2,65:2,66:2,67:3,68:1,69:1,70:3,71:2,72:0,73:0,74:48,75:41,76:0,77:41,78:0,79:47};return map[program]??(program>=80&&program<=103?4:14)}
 function patch(font,bank,program,drum=false){if(drum){let p=font.presets.find(p=>p.bank===128&&p.program===20);return p?{bank:p.bank,program:p.program}:null}if(bank===20&&font.presets.some(p=>p.bank===bank&&p.program===program))return {bank,program};return {bank:20,program:gm(program)}}
 return {is,label,catalog,patch};
})();
