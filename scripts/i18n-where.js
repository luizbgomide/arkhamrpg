// Where each translatable string is used, so translators can see a string in context.
// Writes docs/translation-strings.csv: one row per string (the English, which is also the key in js/lang/<code>.js),
// what it belongs to (an enemy profile, adventure, archetype, tome… when it's game content) and every file:line it appears on.
// Run: node scripts/i18n-where.js            rewrites docs/translation-strings.csv
//      node scripts/i18n-where.js pt         prints the same table with a column for that language's current translation
//      node scripts/i18n-where.js --check    exits 1 if docs/translation-strings.csv is out of date (test/i18n.test.js runs this)
const fs=require('fs'),path=require('path');
const {keys,table}=require('./i18n-keys.js');
const root=path.join(__dirname,'..');
const OUT=path.join(root,'docs','translation-strings.csv');
const FILES=[...fs.readdirSync(path.join(root,'js')).filter(f=>f.endsWith('.js')).map(f=>'js/'+f),
  ...fs.readdirSync(path.join(root,'js/ledger')).filter(f=>f.endsWith('.js')).map(f=>'js/ledger/'+f),
  'index.html','play.html','admin.html','help.html','privacy.html','print.html','whatsnew.html']
  .filter(f=>f!=='js/i18n.js'&&fs.existsSync(path.join(root,f)));
// Game-data files, where a row also names the entry the string belongs to
const DATA={'js/npcs.js':'Enemy','js/adventures.js':'Adventure','js/tomes.js':'Tome','js/extras.js':'Ritual, relic or favor','js/catalog.js':'Catalog','js/house-rules.js':'House rule','js/whatsnew.js':"What's new"};
const src={};FILES.forEach(f=>{src[f]=fs.readFileSync(path.join(root,f),'utf8').split('\n');});
const jsq=s=>s.replace(/\\/g,'\\\\').replace(/'/g,"\\'").replace(/\n/g,'\\n');
const html=s=>s.replace(/&/g,'&amp;');
const ARCH=/^\s*([A-Z][A-Za-z ]+):\{/;
function owner(f,i){
  const L=src[f];
  // catalog.js packs many entries per line, so name one only from its own line
  for(let j=i;j>=0&&j>(f==='js/catalog.js'?i-1:i-60);j--){const l=L[j];
    let m=l.match(/\{n:\s*(?:tk\()?'((?:[^'\\]|\\.)*)'/)||l.match(/\{id:'([^']+)'/);
    if(m)return DATA[f]+': '+m[1].replace(/\\'/g,"'");
    if(f==='js/catalog.js'&&(m=l.match(ARCH)))return 'Archetype: '+m[1];
  }
  return DATA[f];
}
function rows(){
  const K=keys();
  return Object.keys(K).sort((a,b)=>a.localeCompare(b,'en')).map(k=>{
    const eng=k.replace(/\|[^|]*$/,'');
    const needles=[...new Set([k,eng,jsq(k),jsq(eng),html(k),html(eng)])].filter(Boolean);
    const where=[],what=new Set();
    const scan=test=>{for(const f of FILES){const L=src[f];
      for(let i=0;i<L.length&&where.length<12;i++)if(test(L[i])){where.push(f+':'+(i+1));if(DATA[f]){const o=owner(f,i);if(o)what.add(o);}}}};
    // the whole string, as written in the code ('…', `…`, "…") or the page (>…<, ="…"); else anywhere in a line
    const exact=needles.flatMap(n=>["'"+n+"'",'`'+n+'`','"'+n+'"','>'+n+'<',' '+n+':{']);
    scan(l=>exact.some(n=>l.includes(n)));
    if(!where.length)scan(l=>needles.some(n=>l.includes(n)));
    // a string built from pieces (e.g. gear text + a shared constant): look for its opening words
    if(!where.length){const head=jsq(eng.slice(0,30));scan(l=>l.includes(head));}
    return {k,kind:K[k],what:[...what].slice(0,4).join('; '),where:where.join(' ')};
  });
}
const cell=s=>/[",\n\r]/.test(s)?'"'+String(s).replace(/"/g,'""')+'"':String(s);
function csv(code){
  const T=code?table(code).strings:null;
  const head=['English','Kind','Belongs to'].concat(code?[code]:[]).concat(['Where']);
  return [head.map(cell).join(',')].concat(rows().map(r=>{
    const v=T?T[r.k]:null;
    return [r.k,r.kind,r.what].concat(code?[typeof v==='object'&&v?JSON.stringify(v):(v||'')]:[]).concat([r.where]).map(cell).join(',');
  })).join('\n')+'\n';
}
module.exports={csv,OUT};
if(require.main===module){
  const a=process.argv[2];
  if(a==='--check'){const now=csv();const old=fs.existsSync(OUT)?fs.readFileSync(OUT,'utf8'):'';
    if(now!==old){console.error('docs/translation-strings.csv is out of date: run node scripts/i18n-where.js');process.exit(1);}
    console.log('docs/translation-strings.csv is up to date');}
  else if(a){process.stdout.write(csv(a));}
  else{const s=csv();fs.writeFileSync(OUT,s);const r=s.split('\n').length-2;
    const lost=s.split('\n').slice(1).filter(l=>l&&/,$/.test(l)).length;
    console.log('wrote docs/translation-strings.csv: '+r+' strings'+(lost?', '+lost+' not found in the source':''));}
}
