"use strict";
// Music glyph outlines from Noto Music, Copyright 2018 Google Inc., SIL OFL 1.1. See NOTATION-LICENSE.txt.
const ScoreNotation=(()=>{
 const glyphs={"treble":["M314 801Q300 854 291.0 906.0Q282 958 282 1012Q282 1059 288.5 1100.5Q295 1142 307 1177Q320 1217 341.0 1252.5Q362 1288 385.5 1311.0Q409 1334 427 1334Q451 1334 493 1249Q514 1206 524.0 1156.0Q534 1106 534 1049Q534 978 515.0 907.5Q496 837 459.5 775.0Q423 713 372 666L407 498Q422 500 432.0 501.0Q442 502 447 502Q508 502 556.0 467.5Q604 433 632.5 377.0Q661 321 661 254Q661 177 621.5 115.5Q582 54 503 25Q508 8 532 -117Q538 -147 541.0 -164.5Q544 -182 545.0 -195.0Q546 -208 546 -225Q546 -275 521.5 -314.5Q497 -354 455.5 -376.0Q414 -398 363 -398Q311 -398 271.0 -378.5Q231 -359 208.0 -324.5Q185 -290 185 -245Q185 -197 211.5 -165.0Q238 -133 287 -133Q329 -133 355.5 -163.5Q382 -194 382 -236Q382 -272 357.0 -299.0Q332 -326 292 -326H282Q308 -365 364 -365Q433 -365 472.0 -320.0Q511 -275 511 -205Q511 -188 507.0 -159.5Q503 -131 493 -91Q483 -51 477.5 -25.0Q472 1 470 12Q436 2 390 2Q304 2 222 52Q142 102 96.0 184.0Q50 266 50 361Q50 451 91 530Q132 609 192.5 675.0Q253 741 314 801ZM341 826Q364 838 390.0 870.5Q416 903 440.0 945.0Q464 987 479.0 1029.5Q494 1072 494 1106Q494 1142 483.0 1163.0Q472 1184 445 1184Q421 1184 398.5 1162.0Q376 1140 358.5 1103.5Q341 1067 331.0 1022.0Q321 977 321 930Q321 898 327.5 872.0Q334 846 341 826ZM398 379Q371 373 347.0 353.5Q323 334 308.5 306.5Q294 279 294 248Q294 223 307.0 196.5Q320 170 339 154Q352 142 365 136Q380 129 380 123Q380 120 370 117Q332 126 301.5 151.0Q271 176 253.5 211.5Q236 247 236 287Q236 330 253.5 370.0Q271 410 302.5 442.0Q334 474 374 490L345 641Q229 547 174.5 456.5Q120 366 120 277Q120 212 154.0 156.0Q188 100 247.0 65.5Q306 31 380 31Q400 31 420.5 35.0Q441 39 464 45ZM495 55Q593 97 593 227Q593 270 571.0 305.5Q549 341 512.0 362.0Q475 383 429 383Z",50,-398,661,1334],"bass":["M50 123Q216 231 288 301Q336 348 373.0 408.5Q410 469 431.5 536.0Q453 603 453 669Q453 728 435.0 773.5Q417 819 383.0 845.0Q349 871 302 871Q284 871 264.5 867.0Q245 863 224 855Q181 839 158.0 813.5Q135 788 135 765Q135 756 143.0 752.0Q151 748 158 748Q168 748 183 752Q190 754 196.5 755.0Q203 756 210 756Q248 756 272.0 733.5Q296 711 296 674Q296 638 266.0 612.0Q236 586 195 586Q146 586 111.0 617.0Q76 648 76 697Q76 756 109.0 802.0Q142 848 198.5 874.0Q255 900 324 900Q400 900 460.0 867.0Q520 834 555.5 776.5Q591 719 591 646Q591 551 538 464Q511 419 476.5 379.0Q442 339 389.0 297.5Q336 256 256.0 208.0Q176 160 57 101ZM687 809Q710 809 726.0 793.0Q742 777 742 754Q742 731 726.0 715.5Q710 700 687 700Q664 700 648.0 715.5Q632 731 632 754Q632 777 648.0 793.0Q664 809 687 809ZM687 589Q710 589 726.0 573.0Q742 557 742 534Q742 511 726.0 495.5Q710 480 687 480Q664 480 648.0 495.5Q632 511 632 534Q632 557 648.0 573.0Q664 589 687 589Z",50,101,742,900],"quarter":["M147 878 307 683Q257 624 230.0 581.0Q203 538 203 494Q203 457 227.0 416.5Q251 376 303 314L287 292Q243 320 205 320Q177 320 163.0 301.5Q149 283 149 257Q149 225 162.5 196.5Q176 168 199 142L186 123Q117 173 84.0 214.0Q51 255 51 303Q51 346 78.0 366.0Q105 386 143 386Q173 386 221 363V365L67 570Q168 659 168 736Q168 797 104 878Z",51,123,307,878],"eighth":["M155 269 251 609Q230 590 203.5 582.0Q177 574 151 574Q108 574 79.0 597.0Q50 620 50 663Q50 691 70.0 710.5Q90 730 121 730Q150 730 168.5 711.5Q187 693 187 662Q187 640 177 623Q177 617 189 617Q244 617 294 703H312L191 269Z",50,269,312,730],"16th":["M155 147 251 487Q230 468 203.5 460.0Q177 452 151 452Q108 452 79.0 475.0Q50 498 50 541Q50 569 69.5 588.5Q89 608 121 608Q150 608 168.5 589.5Q187 571 187 540Q187 518 177 501Q177 495 189 495Q230 495 267 541L319 731Q298 712 271.5 704.0Q245 696 219 696Q176 696 147.0 719.0Q118 742 118 785Q118 813 138.0 832.5Q158 852 189 852Q219 852 237.0 833.0Q255 814 255 784Q255 774 252.0 763.5Q249 753 245 745Q245 739 257 739Q312 739 362 825H380L191 147Z",50,147,380,852],"32nd":["M155 -4 251 336Q230 317 203.5 309.0Q177 301 151 301Q108 301 79.0 324.0Q50 347 50 390Q50 417 70.0 437.0Q90 457 121 457Q150 457 168.5 438.5Q187 420 187 389Q187 367 177 350Q177 344 189 344Q230 344 267 390L319 580Q298 561 271.5 553.0Q245 545 219 545Q176 545 147.0 568.0Q118 591 118 634Q118 663 138.0 682.0Q158 701 189 701Q219 701 237.0 682.0Q255 663 255 633Q255 623 252.0 612.5Q249 602 245 594Q245 588 257 588Q298 588 334 633L390 834Q369 815 342.5 807.0Q316 799 290 799Q247 799 218.0 822.0Q189 845 189 888Q189 917 209.0 936.0Q229 955 260 955Q290 955 308.0 936.0Q326 917 326 887Q326 877 323.0 866.5Q320 856 316 848Q316 842 328 842Q382 842 433 928H451L191 -4Z",50,-4,451,955],"64th":["M155 -130 251 210Q230 191 203.5 183.0Q177 175 151 175Q108 175 79.0 198.0Q50 221 50 264Q50 291 70.0 311.0Q90 331 121 331Q150 331 168.5 312.5Q187 294 187 263Q187 241 177 224Q177 218 189 218Q230 218 267 264L319 454Q298 435 271.5 427.0Q245 419 219 419Q176 419 147.0 442.0Q118 465 118 508Q118 537 138.0 556.0Q158 575 189 575Q219 575 237.0 556.0Q255 537 255 507Q255 497 252.0 486.5Q249 476 245 468Q245 462 257 462Q298 462 334 507L390 708Q369 689 342.5 681.0Q316 673 290 673Q247 673 218.0 696.0Q189 719 189 762Q189 791 209.0 810.0Q229 829 260 829Q290 829 308.0 810.0Q326 791 326 761Q326 751 323.0 740.5Q320 730 316 722Q316 716 328 716Q368 716 405 761L460 960Q439 941 412.5 933.0Q386 925 360 925Q317 925 288.0 948.0Q259 971 259 1014Q259 1041 279.0 1061.0Q299 1081 330 1081Q359 1081 377.5 1062.5Q396 1044 396 1013Q396 991 386 974Q386 968 398 968Q453 968 503 1054H521L191 -130Z",50,-130,521,1081],"flat":["M51 524H88V179Q117 220 148.0 243.5Q179 267 209 267Q250 267 273.0 242.0Q296 217 296 173Q296 115 263 70Q241 40 208.0 19.0Q175 -2 138.5 -13.5Q102 -25 69 -25H51ZM88 141V3Q115 3 153 25Q192 47 215.5 83.0Q239 119 239 162Q239 191 230.5 206.5Q222 222 199 222Q171 222 140.5 198.0Q110 174 88 141Z",51,-25,296,524],"natural":["M306 -213H259V-59L51 -156V404H98V264L306 361ZM259 19V261L98 186V-57Z",51,-213,306,404],"sharp":["M502 82 404 39V-135H357V20L196 -58V-233H149V-77L51 -124V-46L149 0V245L51 198V276L149 323V482H196V342L357 420V590H404V439L502 485V408L404 361V116L502 160ZM357 97V342L196 264V19Z",51,-233,502,590]};
 const xmlEsc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"}[c]));
 const labels=["소프라노","알토","테너","베이스"], steps={C:0,D:1,E:2,F:3,G:4,A:5,B:6};
 function parse(xml){
  const doc=new DOMParser().parseFromString(xml,"application/xml");
  if(doc.querySelector("parsererror"))throw Error("4부 악보를 읽지 못했습니다.");
  const root=doc.documentElement,parts=[...root.children].filter(e=>e.localName==="part");
  if(parts.length!==4)throw Error("4성부 악보가 아닙니다.");
  let val=(e,name)=>e.querySelector(name)?.textContent,first=parts[0].querySelector("measure"),beats=+val(first,"time beats"),beatType=+val(first,"time beat-type"),fifths=+val(first,"key fifths"),div=+val(first,"divisions");
  if(!div||!beats||!beatType||Math.abs(fifths)>7)throw Error("악보 박자 또는 조성 정보가 잘못되었습니다.");
  const tracks=parts.map(p=>[...p.querySelectorAll("measure")].map(m=>{let start=0;return [...m.children].filter(n=>n.localName==="note").map(n=>{
   let duration=+val(n,"duration"),pitch=n.querySelector("pitch"),step=pitch?val(pitch,"step"):null,octave=pitch?+val(pitch,"octave"):null,alter=pitch?+(val(pitch,"alter")||0):0;
   let o={start,duration,step,octave,alter,type:val(n,"type")||"quarter",dot:!!n.querySelector("dot"),triplet:!!n.querySelector("time-modification"),rest:!pitch,tieStart:!!n.querySelector('tie[type="start"]'),tieStop:!!n.querySelector('tie[type="stop"]')};start+=duration;return o;
  })}));
  const barCount=tracks[0].length;if(!barCount||tracks.some(t=>t.length!==barCount))throw Error("성부별 마디 수가 다릅니다.");
  const measures=Array.from({length:barCount},(_,i)=>{
   const voices=tracks.map(t=>t[i]),onsets=[...new Set(voices.flat().map(n=>n.start))].sort((a,b)=>a-b);
   return {voices,onsets,width:Math.max(134,34+onsets.length*27)};
  });
  const prefix=148+Math.abs(fifths)*10,systems=[];let start=0,used=0;
  for(let i=0;i<measures.length;i++){if(i>start&&(used+measures[i].width>1020-prefix-24||i-start>=4)){systems.push({start,end:i});start=i;used=0}used+=measures[i].width}
  systems.push({start,end:measures.length});
  return {title:val(root,"work-title")||"4부 편곡",beats,beatType,fifths,div,measures,systems,prefix};
 }
 function glyph(name,x,y,height){let g=glyphs[name];if(!g)return "";let [d,l,b,r,t]=g,s=height/(t-b);return '<path d="'+d+'" transform="translate('+x+' '+y+') scale('+s+' '+(-s)+') translate('+(-(l+r)/2)+' '+(-t)+')" fill="#1c252b"/>'}
 const line=(x1,y1,x2,y2,w=1)=>'<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'" stroke="#25323b" stroke-width="'+w+'"/>';
 const text=(x,y,v,size=12,extra="")=>'<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="#24323b" '+extra+'>'+xmlEsc(v)+'</text>';
 const dia=(step,oct)=>oct*7+steps[step],pitchY=(n,v)=>40-(dia(n.step,n.octave)-(v<2?dia("E",4):dia("G",2)))*5;
 const sharpOrder=["F","C","G","D","A","E","B"],flatOrder=["B","E","A","D","G","C","F"];
 function render(model,index){
  let sys=model.systems[index];if(!sys)throw Error("악보 페이지가 없습니다.");
  const list=model.measures.slice(sys.start,sys.end),sum=list.reduce((n,m)=>n+m.width,0),width=Math.max(1020,model.prefix+sum+24),scale=(width-model.prefix-24)/sum;
  let top=26,staffs=[];
  for(let v=0;v<4;v++){let ys=list.flatMap(m=>m.voices[v].filter(n=>!n.rest).map(n=>pitchY(n,v)));let lo=Math.min(0,...ys),hi=Math.max(40,...ys);let y=top+Math.max(25,-lo+12);staffs.push(y);top=y+Math.max(78,hi+32)}
  let height=top+12,body='<rect width="'+width+'" height="'+height+'" fill="#fff"/>'+text(12,17,(sys.start+1)+"–"+sys.end+"마디",11);
  const sigSteps=model.fifths>=0?sharpOrder:flatOrder,alter=model.fifths>=0?1:-1,signature=new Map(sigSteps.slice(0,Math.abs(model.fifths)).map(s=>[s,alter]));
  for(let v=0;v<4;v++){
   let y=staffs[v];body+=text(12,y+23,labels[v],12);
   for(let k=0;k<5;k++)body+=line(80,y+k*10,width-24,y+k*10);
   body+=glyph(v<2?"treble":"bass",96,v<2?y-14:y+1,v<2?66:35);
   const qs=model.fifths>=0?(v<2?[5,5,5,5,4,5,4]:[3,3,3,3,2,3,2]):(v<2?[4,5,4,5,4,5,4]:[2,3,2,3,2,3,2]);
   for(let j=0;j<Math.abs(model.fifths);j++)body+=glyph(model.fifths>=0?"sharp":"flat",116+j*10,y+pitchY({step:sigSteps[j],octave:qs[j]},v)-13,19);
   let tx=model.prefix-15;body+=text(tx,y+17,model.beats,17,'text-anchor="middle" font-weight="bold"')+text(tx,y+36,model.beatType,17,'text-anchor="middle" font-weight="bold"');
  }
  body+=line(80,staffs[0],80,staffs[3]+40,1.4);
  let x=model.prefix,prevTie=Array(4).fill(null);
  for(let mi=0;mi<list.length;mi++){
   let m=list[mi],w=m.width*scale,left=x,right=x+w,gap=(w-30)/Math.max(1,m.onsets.length),coords=new Map(m.onsets.map((t,i)=>[t,left+17+i*gap]));
   for(let v=0;v<4;v++){
    let y=staffs[v],acc=new Map();body+=line(right,y,right,y+40,mi===list.length-1&&sys.end===model.measures.length?2:1);
    for(let n of m.voices[v]){
     let nx=coords.get(n.start);
     if(n.rest){
      if(n.type==="whole"||n.type==="half")body+='<rect x="'+(nx-5)+'" y="'+(y+(n.type==="whole"?10:15))+'" width="10" height="5" fill="#25323b"/>';
      else body+=glyph(n.type,nx,y+6,Math.min(36,n.type==="quarter"?28:29));
      if(n.dot)body+='<circle cx="'+(nx+9)+'" cy="'+(y+22)+'" r="1.7" fill="#25323b"/>';
      if(n.triplet)body+=text(nx,y-7,"3",10,'text-anchor="middle"');prevTie[v]=null;continue;
     }
     let ny=y+pitchY(n,v),open=n.type==="whole"||n.type==="half",up=ny>=y+20;
     for(let ly=y-10;ly>=ny-1;ly-=10)body+=line(nx-9,ly,nx+9,ly);
     for(let ly=y+50;ly<=ny+1;ly+=10)body+=line(nx-9,ly,nx+9,ly);
     let akey=n.step+n.octave,old=acc.has(akey)?acc.get(akey):(signature.get(n.step)||0);
     if(old!==n.alter&&!n.tieStop)body+=glyph(n.alter===0?"natural":n.alter>0?"sharp":"flat",nx-13,ny-13,19);
     acc.set(akey,n.alter);
     body+='<ellipse cx="'+nx+'" cy="'+ny+'" rx="'+(n.type==="whole"?7:5.7)+'" ry="3.9" transform="rotate(-16 '+nx+' '+ny+')" fill="'+(open?"white":"#1c252b")+'" stroke="#1c252b" stroke-width="1.6"/>';
     if(n.type!=="whole"){
      let sx=nx+(up?5:-5),sy=ny+(up?-29:29);body+=line(sx,ny,sx,sy,1.35);
      let flags=({"eighth":1,"16th":2,"32nd":3,"64th":4})[n.type]||0;
      for(let f=0;f<flags;f++){let fy=sy+(up?f*6:-f*6);body+='<path d="M'+sx+' '+fy+' q '+13+' '+(up?6:-6)+' '+5+' '+(up?15:-15)+'" stroke="#1c252b" fill="none" stroke-width="2"/>'}
      if(n.triplet)body+=text(sx,sy+(up?-5:12),"3",10,'text-anchor="middle"');
     }else if(n.triplet)body+=text(nx,ny-12,"3",10,'text-anchor="middle"');
     if(n.dot){let dy=(Math.abs((ny-y)%10)<.1)?ny-4:ny;body+='<circle cx="'+(nx+9)+'" cy="'+dy+'" r="1.7" fill="#1c252b"/>'}
     if(n.tieStop){let from=prevTie[v]?.x??Math.max(model.prefix,nx-15),fy=prevTie[v]?.y??ny;body+='<path d="M'+(from+5)+' '+(fy+6)+' Q'+((from+nx)/2)+' '+(Math.max(fy,ny)+17)+' '+(nx-5)+' '+(ny+6)+'" stroke="#25323b" fill="none" stroke-width="1.3"/>'}
     prevTie[v]=n.tieStart?{x:nx,y:ny}:null;
    }
   }
   x=right;
  }
  for(let v=0;v<4;v++)if(prevTie[v]){let p=prevTie[v];body+='<path d="M'+(p.x+5)+' '+(p.y+6)+' Q'+((p.x+width-24)/2)+' '+(p.y+17)+' '+(width-24)+' '+(p.y+8)+'" stroke="#25323b" fill="none"/>'}
  return '<svg class="satb-system" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+width+' '+height+'" role="img" aria-label="'+(sys.start+1)+'~'+sys.end+'마디 4성부 악보">'+body+'</svg>';
 }
 function print(model,autoPrint=true){
  if(model.systems.length>300)throw Error("인쇄 분량이 너무 많습니다. MusicXML로 저장해 주세요.");
  const win=window.open("","_blank");if(!win)throw Error("인쇄 창이 차단되었습니다. 팝업을 허용해 주세요.");
  const html=model.systems.map((_,i)=>'<div class="system">'+render(model,i)+'</div>').join("");
  win.document.open();win.document.write('<!doctype html><html lang="ko"><meta charset="utf-8"><title>'+xmlEsc(model.title)+'</title><style>@page{size:A4 portrait;margin:12mm}body{font:13px system-ui;color:#20272d;margin:16px}h1{font-size:22px;margin:0 0 6px;text-align:center}p{text-align:center;color:#44515c}.system{break-inside:avoid;page-break-inside:avoid;margin:8px 0}.system svg{width:100%;height:auto;display:block}@media print{body{margin:0}.print{display:none}}</style><h1>'+xmlEsc(model.title)+'</h1><p>소프라노 · 알토 · 테너 · 베이스 | 자동 편곡 검토용</p><button class="print" onclick="window.print()">인쇄 / PDF 저장</button>'+html+'</html>');win.document.close();win.focus();if(autoPrint)setTimeout(()=>win.print(),250);
 }
 return {parse,render,print};
})();
