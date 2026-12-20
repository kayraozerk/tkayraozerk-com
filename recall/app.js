'use strict';
const $=s=>document.querySelector(s);
const demo=[
 ['Pilot kararı','Atlas pilotu 12 Mart’a alındı. Ekibin iki ek gün istemesinin nedeni çevrimdışı arama testleri.\n[[Atlas]] · [[Arama deneyi]] · [[Kullanıcı görüşmeleri]] · [[Tasarım]] · [[Yol haritası]]'],
 ['Atlas','Atlas, doğa yürüyüşlerinde kullanılan çevrimdışı rota defterinin kod adı.\n[[Yol haritası]]'],
 ['Arama deneyi','Türkçe aramada ş ve s farkı sonuçları etkiliyordu. Ece, karakter normalizasyonunu deneyecek.\n[[Atlas]]'],
 ['Kullanıcı görüşmeleri','Görüşmelerde en sık istenen özellik harita üzerinde kaydedilen noktaları internetsiz bulmaktı.\n[[Tasarım]]'],
 ['Tasarım','Rota kartlarında mesafe ve yükseklik birlikte gösterilecek. Tasarım sorumlusu Deniz.'],
 ['Yol haritası','İlk sürümde rota arama var. Grup paylaşımı ikinci sürüme ertelendi.\n[[Atlas]]']
];
const fold=s=>s.toLocaleLowerCase('tr').replaceAll('ı','i').normalize('NFD').replace(/\p{M}/gu,'');
const words=s=>fold(s).match(/[a-z0-9]+/g)||[];
const normalized=s=>s.replace(/\[\[([^\]]+)\]\]/g,'$1');
const el=(p,t,s,cls)=>{let c=document.createElement(t);if(cls)c.className=cls;c.textContent=s;p.append(c);return c};
const button=(p,s,fn,cls)=>{let b=el(p,'button',s,cls);b.onclick=fn;return b};
let docs=[],group,custom=false;
function setup(rows,local=false){
 custom=local;docs=rows.map(([name,body])=>({name,body,links:new Set(),lines:body.split(/\r?\n/),title:words(name)}));
 const index=new Map();
 for(const d of docs){
  d.keys=d.lines.map(s=>words(normalized(s)));
  for(const n of new Set([d.name,d.name.split('/').pop()])){
   const key=fold(n);index.set(key,index.has(key)?null:d)
  }
 }
 for(const d of docs)for(const m of d.body.matchAll(/\[\[([^\]|#\n]+)/g)){
  const other=index.get(fold(m[1].trim().replace(/\.md$/i,'')));
  if(other&&other!==d){d.links.add(other);other.links.add(d)}
 }
 $('#reset').disabled=!custom;$('#mode').textContent=custom?'Yerel notlar':'Örnek çalışma alanı';
 $('#q').value='';$('#samples').replaceChildren();
 if(!custom)for(const q of ['Pilot tarihi','Türkçe arama','Tasarım sorumlusu'])button($('#samples'),q,()=>{$('#q').value=q;search()});
 else el($('#samples'),'small',docs.length+' yerel not · Dosyalar gönderilmedi');
 search()
}
function search(){
 const query=[...new Set(words($('#q').value))];
 const score=list=>query.reduce((n,w)=>n+(list.includes(w)?3:w.length>3&&list.some(t=>t.startsWith(w))?1:0),0);
 group=docs.map(d=>{
  let pos=0,best=-1;
  d.keys.forEach((keys,i)=>{const s=score(keys);if(s>best){pos=i;best=s}});
  return {d,pos,s:best+score(d.title)}
 }).filter(r=>!query.length||r.s>0).sort((a,b)=>b.s-a.s);
 $('#heading').textContent=query.length?'Kaynak eşleşmeleri':custom?'Yerel notlar':'Örnek notlar';
 $('#count').textContent=group.length+' / '+docs.length+' not';
 $('#results').replaceChildren();$('#results').scrollTop=0;
 if(!group.length){
  el($('#results'),'p','Eşleşme bulunamadı. Daha kısa bir sözcük dene.','empty');
  $('#graph').replaceChildren();$('#edges').textContent='';$('#detail').replaceChildren();return
 }
 let shown=0;
 function batch(){
  for(const r of group.slice(shown,shown+30)){
   const b=button($('#results'),'',()=>{focusNote(r.d);openNote(r.d,r.pos)},'note');r.btn=b;
   el(b,'strong',r.d.name);
   const line=normalized(r.d.lines[r.pos]).trim();
   el(b,'p',line.slice(0,175)+(line.length>175?'…':''));
   el(b,'div','Satır '+(r.pos+1)+'   ·   '+r.d.links.size+' bağlantı   ↗','meta')
  }
  shown+=30;
  if(shown<group.length){const more=button($('#results'),'Daha fazla göster',()=>{more.remove();batch()})}
 }
 batch();focusNote(group[0].d)
}
function display(title){
 $('#title').textContent=title;const c=$('#content');c.replaceChildren();
 if(!$('dialog').open)$('dialog').showModal();$('dialog').scrollTop=0;return c
}
function openNote(d,pos=0){
 const c=display(d.name);
 el(c,'small','Kaynak · '+d.name+' · Satır '+(pos+1));
 const lines=d.lines;
 if(pos)el(c,'p',lines.slice(0,pos).join('\n'));
 const mark=el(c,'mark',lines[pos]);
 el(c,'p',lines.slice(pos+1).join('\n'));
 for(const linked of d.links)button(c,linked.name+' ↗',()=>{focusNote(linked);openNote(linked)});
 if(pos>2)mark.scrollIntoView({block:'center'})
}
function focusNote(d){
 for(const r of group)r.btn?.setAttribute('aria-current',String(r.d===d));
 const graph=$('#graph'),detail=$('#detail');graph.replaceChildren();detail.replaceChildren();
 const neighbors=[...d.links].slice(0,6);
 $('#edges').textContent=d.links.size+' bağlantı';
 function svg(tag,props,parent=graph){
  const n=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [k,v] of Object.entries(props))n.setAttribute(k,v);parent.append(n);return n
 }
 function node(other,x,y,center=false){
  const g=svg('g',{role:'button',tabindex:0,'aria-label':other.name});
  svg('circle',{cx:x,cy:y,r:center?20:10,class:center?'center':'node'},g);
  const label=svg('text',{x,y:y+(center?41:29),'text-anchor':'middle'},g);
  const name=other.name.split('/').pop();
  label.textContent=name.length>16?name.slice(0,15)+'…':name;
  const run=()=>center?openNote(other):focusNote(other);
  g.onclick=run;g.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();run()}}
 }
 const points=neighbors.map((n,i)=>{const angle=i*2*Math.PI/neighbors.length-Math.PI/2;return [180+109*Math.cos(angle),143+104*Math.sin(angle)]});
 points.forEach(([x,y])=>svg('line',{x1:180,y1:143,x2:x,y2:y}));
 neighbors.forEach((n,i)=>node(n,...points[i]));node(d,180,143,true);
 el(detail,'strong',d.name);el(detail,'div',neighbors.length?'Bir noktaya dokunarak bağlantıları keşfet.':'Bağlantı oluşturmak için [[Not adı]] kullan.');button(detail,'Kaynağı aç ↗',()=>openNote(d),'primary')
}
$('#close').onclick=()=>$('dialog').close();
$('form').onsubmit=e=>{e.preventDefault();search()};
$('#q').oninput=()=>{if(!$('#q').value)search()};
$('#reset').onclick=()=>setup(demo);
$('#privacy').onclick=()=>{
 const c=display('Verilerin nerede?');
 el(c,'p','Bu sürüm yalnızca seçtiğin Markdown ve metin dosyalarını sekme belleğinde işler. Notlar, arama sorguları ve dosya adları sunucuya veya bir yapay zekâ servisine gönderilmez. Sayfa yenilendiğinde içe aktarılan notlar kaldırılır.');
 el(c,'p','Arama sözcük eşleşmesine dayanır. Harita [[not]] bağlantılarını gösterir. Örnek çalışma alanındaki tüm kayıtlar kurgusaldır.')
};
$('#import').onclick=()=>{
 const c=display('Yerel notlarını aç');
 el(c,'p','Seçtiğin notlar örneklerin yerini alır. Dosyaların değişmez. En fazla 500 dosya ve toplam 10 MB. Gizli klasörler atlanır.');
 button(c,'Dosyaları seç',()=>$('#files').click(),'primary');
 if('webkitdirectory' in $('#folder'))button(c,'Klasör seç',()=>$('#folder').click());
 el(c,'small','Markdown ve düz metin · UTF-8 · Yalnızca bu sekmede')
};
for(const input of [$('#files'),$('#folder')])input.onchange=async()=>{
 const selected=[...input.files].filter(f=>/\.(md|markdown|txt)$/i.test(f.name)&&!(f.webkitRelativePath||f.name).split('/').some(k=>k.startsWith('.')));
 input.value='';
 if(!selected.length||selected.length>500||selected.reduce((s,f)=>s+f.size,0)>1e7){el(display('Seçimi kontrol et'),'p','1–500 Markdown veya metin dosyası seç. Toplam boyut 10 MB’ı aşmamalı.');return}
 try{
 const rows=await Promise.all(selected.map(async f=>[(f.webkitRelativePath||f.name).replace(/^[^/]+\//,'').replace(/\.(md|markdown|txt)$/i,''),await f.text()]));
 setup(rows,true);$('dialog').close()
 }catch{el(display('Okuma hatası'),'p','Dosya erişimini kontrol edip tekrar dene.')}
};
$('dialog').onclose=()=>{if(!$('dialog').open){$('#content').replaceChildren();$('#title').textContent=''}};
setup(demo)
