// Writing-system based language guess. Used to route typed text and live captions.
const SCRIPT={ko:/[\uac00-\ud7a3\u3131-\u318e]/g,ja:/[\u3040-\u30ff]/g,zh:/[\u4e00-\u9fff]/g,ru:/[\u0400-\u04ff]/g,mn:/[\u0400-\u04ff]/g,th:/[\u0e00-\u0e7f]/g};
const LATIN=/[a-z\u00c0-\u024f\u1e00-\u1eff]/gi;
const count=(text,re)=>(text.match(re)||[]).length;
function score(text,lang){
 if(lang==='ja'){const kana=count(text,SCRIPT.ja);return kana?kana*3+count(text,SCRIPT.zh):0}
 if(lang==='zh')return count(text,SCRIPT.ja)?0:count(text,SCRIPT.zh)*2;
 // One Hangul syllable carries roughly as much as two or three Latin letters.
 if(lang==='ko')return count(text,SCRIPT.ko)*2.5;
 return count(text,SCRIPT[lang]||LATIN);
}
const family=l=>SCRIPT[l]?(l==='mn'?'ru':l):'latin';
// Returns a or b, or null when the text does not tell them apart (e.g. English/Spanish).
export function guessBetween(text,a,b){
 if(family(a)===family(b))return null;
 const x=score(String(text),a),y=score(String(text),b);
 return x===y?null:x>y?a:b;
}
