/* Revisão Policial — app offline. Conteúdo em topics.json, content/<id>.json e lei/<id>.json.
   Progresso fica no aparelho (localStorage, chaves rp_*). */
(function(){
'use strict';
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=s=>esc(s).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/\[\[(.+?)\]\]/g,'<button class="lac" type="button">$1</button>').replace(/\n/g,'<br>');
const plain=s=>String(s??'').replace(/\*\*|\[\[|\]\]/g,'');
const today=()=>new Date().toLocaleDateString('sv');
const addDays=n=>{const d=new Date();d.setDate(d.getDate()+n);return d.toLocaleDateString('sv')};
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};

/* ---------- armazenamento ---------- */
const S={get(k,d){try{const v=localStorage.getItem('rp_'+k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem('rp_'+k,JSON.stringify(v))}catch(e){}}};
let DONE=S.get('done',{}),LVL=S.get('lvl',{}),NEXT=S.get('next',{}),QS=S.get('q',{}),CARDS=S.get('cards',{});
const save=()=>{S.set('done',DONE);S.set('lvl',LVL);S.set('next',NEXT);S.set('q',QS);S.set('cards',CARDS)};

/* ---------- dados ---------- */
let DATA=[];const CACHE={},LEIC={};
const all=()=>DATA.flatMap(c=>c.topics.map(t=>({...t,c})));
const byId=id=>all().find(t=>t.id===id);
async function content(id){if(!CACHE[id]){const r=await fetch('content/'+id+'.json');if(!r.ok)throw new Error('sem');CACHE[id]=await r.json()}return CACHE[id]}
async function lei(id){if(LEIC[id])return LEIC[id];let a=[];try{const r=await fetch('lei/'+id+'.json');if(r.ok)a=await r.json()}catch(e){}
  if(!a.length){try{const c=await content(id);a=c.lei||[]}catch(e){}}return LEIC[id]=a}
const AVAIL=new Set();
function checkAvail(){all().forEach(t=>{if(t.ok)AVAIL.add(t.id)})}

/* ---------- estatística de questões ---------- */
const qkey=(id,k,i)=>id+':'+k+i;
function record(key,ok){const o=QS[key]||{n:0,a:0};o.n++;if(ok)o.a++;o.last=ok?1:0;o.d=today();QS[key]=o;save()}
function topicStats(id){let n=0,a=0;for(const k in QS)if(k.startsWith(id+':')){n+=QS[k].n;a+=QS[k].a}return{n,a,p:n?Math.round(a/n*100):null}}
const errKeys=()=>Object.keys(QS).filter(k=>QS[k].last===0);

/* ---------- views ---------- */
let VIEW='inicio',filtro='todos',busca='';
function setView(v){VIEW=v;document.querySelectorAll('#menu button').forEach(b=>b.setAttribute('aria-current',b.dataset.v===v));render();window.scrollTo(0,0)}
$('#menu').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(b)setView(b.dataset.v)});
function menuBadges(){const h=all().filter(t=>NEXT[t.id]&&NEXT[t.id]<=today()).length;const e=errKeys().length;
  document.querySelector('[data-v=hoje]').innerHTML='Revisar hoje'+(h?`<span class="n">${h}</span>`:'');
  document.querySelector('[data-v=erros]').innerHTML='Caderno de erros'+(e?`<span class="n">${e}</span>`:'')}
function render(){menuBadges();({inicio:vInicio,hoje:vHoje,flash:vFlash,simulado:vSim,erros:vErros,desempenho:vDes,busca:vBusca,vespera:vVesp}[VIEW]||vInicio)()}

const MCOR={'Penal':'#b3261e','Processo Penal':'#17171c','Leis especiais':'#2f63c9','Estadual PE':'#c2410c','Constitucional':'#7c3aed','Administrativo':'#0f766e','Língua Portuguesa':'#be185d','Informática':'#0891b2','Raciocínio Lógico':'#4d7c0f','Contabilidade':'#a16207','Estatística':'#4338ca','Redação':'#9d174d'};
const mcor=m=>MCOR[m]||'#b3261e';
const MATS=[['Penal','PENAL',''],['Processo Penal','CPP','cpp'],['Leis especiais','LEIS','leis'],['Estadual PE','ESTADUAL','mat'],['Constitucional','CONST.','mat'],['Administrativo','ADM.','mat'],['Língua Portuguesa','PORTUG.','mat'],['Informática','INFO.','mat'],['Raciocínio Lógico','RL','mat'],['Contabilidade','CONTAB.','mat'],['Estatística','ESTAT.','mat'],['Redação','REDAÇÃO','mat']];
function topicRow(t){const lv=LVL[t.id],nx=NEXT[t.id],st=topicStats(t.id),ok=AVAIL.has(t.id);
  return `<li><button class="ck" role="checkbox" aria-checked="${!!DONE[t.id]}" data-ck="${t.id}" aria-label="Marcar ${esc(t.t)} como estudado"><span>${DONE[t.id]?'✓':''}</span></button>
  <div class="tt">${esc(t.t)}${lv?`<span class="lvl ${lv}">${{f:'difícil',m:'médio',o:'fácil'}[lv]}</span>`:''}${st.p!==null?`<span class="pct">${st.p}% de acerto</span>`:''}
  <small>${t.pg?'PDF págs. '+esc(t.pg):(t.id[0]==='l'?'Lei especial':'Material do edital PC-PE')}${nx?` · ${nx<=today()?'<span class="due">revisar hoje</span>':'próxima revisão '+nx.slice(8)+'/'+nx.slice(5,7)}`:''}${ok?'':' · em preparação'}</small></div>
  <button class="go" data-go="${t.id}">Revisar</button></li>`}
function vInicio(){
  const ms=MATS.map(([m])=>{const ts=all().filter(t=>t.c.m===m);const d=ts.filter(t=>DONE[t.id]).length;const p=ts.length?Math.round(d/ts.length*100):0;
    return `<div class="meter" style="border-top:3px solid ${mcor(m)}">${m}<b>${d}/${ts.length}</b><div class="bar"><i style="width:${p}%;background:${mcor(m)}"></i></div></div>`});
  const hj=all().filter(t=>NEXT[t.id]&&NEXT[t.id]<=today()).length;
  ms.push(`<div class="meter">Revisões hoje<b>${hj}</b><div class="bar"><i style="width:${hj?100:0}%;background:var(--ink)"></i></div></div>`);
  const q=busca.toLowerCase();
  const list=DATA.map(c=>{const ts=c.topics.filter(t=>{if(q&&!(t.t+' '+c.t).toLowerCase().includes(q))return false;
      if(filtro==='nao')return !DONE[t.id];if(filtro==='sim')return !!DONE[t.id];return true});
    if(!ts.length)return '';const mm=MATS.find(x=>x[0]===c.m)||MATS[0];
    return `<section class="ch" style="--mc:${mcor(c.m)}"><div class="tab" style="background:${mcor(c.m)}">${mm[1]}</div><div><h2>${esc(c.t)}</h2><div class="meta">${c.topics.filter(t=>DONE[t.id]).length}/${c.topics.length} estudados</div></div><ul class="tl">${ts.map(topicRow).join('')}</ul></section>`}).join('');
  $('#main').innerHTML=`<div class="meters">${ms.join('')}</div>
   <div class="tools"><input id="busca" type="search" placeholder="Buscar tópico (ex.: peculato, flagrante, drogas)" aria-label="Buscar tópico" value="${esc(busca)}">
   ${[['todos','Todos'],['nao','Não estudados'],['sim','Estudados']].map(([k,l])=>`<button class="chip" data-f="${k}" aria-pressed="${filtro===k}">${l}</button>`).join('')}</div>
   ${list||'<p class="empty">Nenhum tópico neste filtro.</p>'}
   <details class="panel"><summary><b>Backup do progresso</b></summary><p class="hint">Copie o código para guardar ou passar para outro aparelho. Para restaurar, cole e toque em Restaurar.</p>
   <textarea id="bk" aria-label="Código do progresso"></textarea><div class="row2"><button class="btn" id="bkc">Gerar código</button><button class="btn" id="bkr">Restaurar</button><span id="bkm" class="hint"></span></div></details>`;
  const bi=$('#busca');bi.oninput=e=>{busca=e.target.value;const pos=bi.selectionStart;vInicio();const n=$('#busca');n.focus();n.setSelectionRange(pos,pos)};
  $('#bkc').onclick=()=>{$('#bk').value=btoa(unescape(encodeURIComponent(JSON.stringify({DONE,LVL,NEXT,QS,CARDS}))));$('#bk').select();try{navigator.clipboard.writeText($('#bk').value);$('#bkm').textContent='Copiado.'}catch(e){}};
  $('#bkr').onclick=()=>{try{const o=JSON.parse(decodeURIComponent(escape(atob($('#bk').value.trim()))));({DONE,LVL,NEXT,QS,CARDS}=Object.assign({DONE:{},LVL:{},NEXT:{},QS:{},CARDS:{}},o));save();render()}catch(e){$('#bkm').textContent='Código inválido.'}};
}
$('#main').addEventListener('click',e=>{
  const ck=e.target.closest('[data-ck]');if(ck){const id=ck.dataset.ck;if(DONE[id])delete DONE[id];else DONE[id]=1;save();render();return}
  const go=e.target.closest('[data-go]');if(go){openRev(go.dataset.go);return}
  const f=e.target.closest('[data-f]');if(f){filtro=f.dataset.f;render()}
});
function vHoje(){const ts=all().filter(t=>NEXT[t.id]&&NEXT[t.id]<=today()).sort((a,b)=>NEXT[a.id]<NEXT[b.id]?-1:1);
  const nao=all().filter(t=>DONE[t.id]&&!NEXT[t.id]);
  $('#main').innerHTML=`<h2 style="margin:18px 0 6px">Revisar hoje</h2><p class="hint">Tópicos que você avaliou (difícil, médio ou fácil) e cuja próxima revisão chegou.</p>
  ${ts.length?`<ul class="tl">${ts.map(topicRow).join('')}</ul>`:'<p class="empty">Nada para revisar hoje.</p>'}
  ${nao.length?`<h3 style="margin:24px 0 6px">Estudados e ainda sem avaliação</h3><ul class="tl">${nao.map(topicRow).join('')}</ul>`:''}`}

/* ---------- revisão de um tópico ---------- */
const TABS=[['resumo','Resumo'],['quadros','Quadros'],['prova','Cai em prova'],['flash','Flashcards'],['quest','Questões'],['ofic','Questões de banca'],['lei','Lei seca'],['fim','Avaliar']];
let CUR=null,C=null,tab='resumo',fi=0,fb=false,treino=false,flashList=null;
async function openRev(id,t0){CUR=byId(id);if(!CUR)return;C=null;tab=t0||'resumo';fi=0;fb=false;flashList=null;
  $('#rtitle').textContent=CUR.t;$('#rev').classList.add('on');document.body.style.overflow='hidden';history.pushState({rev:1},'');
  drawTabs();$('#rin').innerHTML='<p class="empty">Abrindo…</p>';
  try{C=await content(id)}catch(e){C={}}drawBody()}
function closeRev(fromPop){stopTTS();$('#rev').classList.remove('on');document.body.style.overflow='';CUR=null;if(!fromPop&&history.state&&history.state.rev)history.back();render()}
window.addEventListener('popstate',()=>{if(CUR)closeRev(true)});
$('#close').onclick=()=>closeRev();
document.addEventListener('keydown',e=>{if(!CUR)return;if(e.key==='Escape')closeRev();if(tab==='flash'&&flashList){if(e.key==='ArrowRight')mvF(1);if(e.key==='ArrowLeft')mvF(-1);if(e.key===' '&&e.target.tagName!=='BUTTON'){e.preventDefault();fb=!fb;drawBody()}}});
function drawTabs(){$('#tabs').innerHTML=TABS.map(([k,l])=>`<button role="tab" data-t="${k}" aria-selected="${tab===k}">${l}</button>`).join('')}
$('#tabs').addEventListener('click',e=>{const b=e.target.closest('[data-t]');if(!b)return;stopTTS();tab=b.dataset.t;fi=0;fb=false;drawTabs();drawBody();$('#rbody').scrollTop=0});
$('#rin').addEventListener('click',e=>{const l=e.target.closest('.lac');if(l)l.classList.toggle('v')});

function noContent(){return `<div class="empty"><p>O conteúdo deste tópico ainda está em preparação.</p><p>Enquanto isso, a aba Lei seca já funciona.</p></div>`}
function drawBody(){const el=$('#rin');const R=C||{};
  if(tab!=='lei'&&tab!=='fim'&&!R.resumo){el.innerHTML=noContent();return}
  if(tab==='resumo'){const S=R.resumo||[];
    el.innerHTML=`<p class="hint">Toque nos trechos tracejados para revelar. Tente lembrar antes.</p>
    <div class="nav"><button id="revall">Revelar tudo</button><button id="openall">Abrir todas</button>${ttsOK?'<button id="ttsall">Ouvir resumo</button>':''}</div>`+
    S.map((s,i)=>`<details class="sec" ${i<1?'open':''}><summary>${esc(s.titulo)}</summary><div class="sb">
      ${ttsOK?`<button class="ouvir" data-say="${i}">▶ Ouvir</button>`:''}
      ${(s.texto||[]).map(p=>`<p>${fmt(p)}</p>`).join('')}
      ${s.lei?`<div class="box lei"><b>Lei</b><p>${fmt(s.lei)}</p></div>`:''}
      ${(s.itens||[]).length?`<b>Pontos-chave</b><ul>${s.itens.map(x=>`<li>${fmt(x)}</li>`).join('')}</ul>`:''}
      ${s.exemplo?`<div class="box ex"><b>Exemplo</b><p>${fmt(s.exemplo)}</p></div>`:''}
      ${(s.juris||[]).length?`<div class="box ju"><b>Jurisprudência</b><ul>${s.juris.map(j=>`<li>${j.status&&j.status!=='vigente'?`<span class="st">[${esc(j.status)}]</span> `:''}${fmt(j.t)}${/^https:\/\//.test(j.fonte||'')?` <a href="${esc(j.fonte)}" target="_blank" rel="noopener">fonte</a>`:''}</li>`).join('')}</ul></div>`:''}
      ${s.atencao?`<div class="box at"><b>Atenção</b><p>${fmt(s.atencao)}</p></div>`:''}<div class="slot" data-s="${i}"></div></div></details>`).join('')+
    ((R.mnem||[]).length?`<div class="qd" style="--b:var(--roxob);--c:var(--roxo)"><h3>Mnemônicos do material</h3><ul>${R.mnem.map(m=>`<li><b>${esc(m.sigla)}</b>: ${esc(m.significado)}</li>`).join('')}</ul></div>`:'');
    fillSlots(el,S,R,CUR.id);
    $('#revall').onclick=()=>el.querySelectorAll('.lac').forEach(b=>b.classList.add('v'));
    $('#openall').onclick=()=>el.querySelectorAll('details').forEach(d=>d.open=true);
    if(ttsOK){$('#ttsall').onclick=()=>speak(S.map(secText));el.querySelectorAll('[data-say]').forEach(b=>b.onclick=e=>{e.preventDefault();speak([secText(S[+b.dataset.say])])})}
    return}
  if(tab==='quadros'){el.innerHTML=(R.quadros||[]).map(q=>{const c=['azul','vermelho','verde','roxo','laranja'].includes(q.cor)?q.cor:'azul';
    return `<div class="qd" style="--b:var(--${c}b);--c:var(--${c})"><h3>${esc(q.titulo)}</h3><ul>${(q.linhas||[]).map(l=>`<li>${fmt(l)}</li>`).join('')}</ul>${q.caiEmProva?`<div class="cep">${esc(q.caiEmProva)}</div>`:''}</div>`}).join('');return}
  if(tab==='prova'){el.innerHTML=`<p class="hint">Como Cebraspe e AOCP costumam cobrar o assunto (tendência de estilo, não estatística oficial).</p>`+(R.prova||[]).map(p=>`<div class="pt"><span class="bn ${esc(p.banca)}">${esc(p.banca)}</span><b>${fmt(p.ponto)}</b><div style="margin-top:4px;color:var(--mute)">${fmt(p.como)}</div></div>`).join('');return}
  if(tab==='flash'){flashList=flashList||(R.flash||[]).map((c,i)=>({...c,k:CUR.id+':'+i}));drawFlash(el,flashList,'Cartões do tópico');return}
  if(tab==='quest'||tab==='ofic'){const Q=(R[tab]||[]).map((q,i)=>({...q,key:qkey(CUR.id,tab==='quest'?'q':'o',i)}));
    if(!Q.length){el.innerHTML=`<p class="empty">${tab==='ofic'?'Não há questões de banca deste tópico no material. Use a aba Questões.':'Sem questões.'}</p>`;return}
    el.innerHTML=(tab==='ofic'?'<p class="hint">Questões reais de provas, com o gabarito oficial. O comentário é nosso.</p>':'<p class="hint">Questões inéditas de treino no estilo Cebraspe (certo/errado) e AOCP (múltipla escolha).</p>')+`<div id="qs"></div>`;
    quiz($('#qs'),Q,{instant:true});return}
  if(tab==='lei'){drawLei(el);return}
  if(tab==='fim'){const lv=LVL[CUR.id],st=topicStats(CUR.id);
    el.innerHTML=`<h3>Como foi este tópico?</h3><p class="hint">A avaliação agenda a próxima revisão e marca o tópico como estudado.${lv?' Última avaliação: '+{f:'difícil',m:'médio',o:'fácil'}[lv]+'.':''}${st.p!==null?' Acerto nas questões: '+st.p+'% ('+st.a+' de '+st.n+').':''}</p>
    <div class="rate"><button data-r="f">Difícil<br><small>amanhã</small></button><button data-r="m">Médio<br><small>em 3 dias</small></button><button data-r="o">Fácil<br><small>em 7 dias</small></button></div><p id="rmsg" class="hint" style="margin-top:12px"></p>`;
    el.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{const r=b.dataset.r;const prev=LVL[CUR.id];LVL[CUR.id]=r;
      const base={f:1,m:3,o:7}[r];const n=prev===r&&r!=='f'?base*2:base;NEXT[CUR.id]=addDays(n);DONE[CUR.id]=1;save();$('#rmsg').textContent='Salvo. Próxima revisão em '+n+' dia'+(n>1?'s':'')+'.'});
    return}
}
function secText(s){return [s.titulo,...(s.texto||[]),...(s.itens||[]),s.exemplo?'Exemplo: '+s.exemplo:'',s.atencao?'Atenção: '+s.atencao:''].filter(Boolean).map(plain).join('. ')}

/* lei seca e questões dentro de cada seção do resumo */
function artNums(txt){const out=new Set();const t=String(txt||'');
  const re=/\barts?\.?\s*((?:\d+[º°]?(?:-[A-Z])?(?:\s*(?:,|;|e|a|ao|ou|\/)\s*(?=\d))?)+)/gi;let m;
  while((m=re.exec(t))){const parts=m[1].split(/(\s+ao?\s+|\s+e\s+|\s+ou\s+|\s*[,;\/]\s*)/i).filter(x=>x!==undefined&&x!=='');let prev=null,sep=null;
    for(let p of parts){if(/^(\s+ao?\s+|\s+e\s+|\s+ou\s+|\s*[,;\/]\s*)$/i.test(p)){sep=p.trim().toLowerCase();continue}p=p.trim();
      const n=p.match(/^(\d+)[º°]?(-([A-Z]))?$/);if(!n)continue;const num=+n[1],key=n[1]+(n[3]?'-'+n[3]:'');
      if((sep==='a'||sep==='ao')&&prev!==null&&!n[3]&&num>prev&&num-prev<=12){for(let k=prev;k<=num;k++)out.add(String(k))}else out.add(key);
      prev=num;sep=null}}
  return out}
function artKey(a){const m=String(a).match(/(\d+)[º°]?(?:-([A-Z]))?/);return m?m[1]+(m[2]?'-'+m[2]:''):''}
function artHTML(x){return esc(x).split('\n').map(l=>{const t=l.trim();if(!t)return'';if(/^[A-ZÁÉÍÓÚ][^.;:§]{2,60}$/.test(t)&&!/^Art\./.test(t))return `<div class="nm">${t}</div>`;
  return `<p>${t.replace(/^(Art\. ?[\dº°]+(-[A-Z])?\.?|§ ?\d+[ºo°]?(-[A-Z])?\.?|Parágrafo único\.?)/,'<b>$1</b>')}</p>`}).join('')}
async function fillSlots(el,S,R,id){const L=await lei(id);if(CUR?.id!==id||tab!=='resumo')return;
  const byKey={};L.forEach(a=>{const k=artKey(a.a);if(k)(byKey[k]=byKey[k]||[]).push(a)});
  const qs=[];(R.ofic||[]).forEach((q,i)=>qs.push({...q,key:qkey(id,'o',i),_o:1,_n:artNums([q.enunciado,(q.alternativas||[]).join(' '),q.comentario].join(' '))}));
  (R.quest||[]).forEach((q,i)=>qs.push({...q,key:qkey(id,'q',i),_n:artNums([q.enunciado,q.comentario].join(' '))}));
  S.forEach((s,i)=>{const slot=el.querySelector(`.slot[data-s="${i}"]`);if(!slot)return;
    const nums=artNums([s.titulo,(s.texto||[]).join(' '),s.lei,(s.itens||[]).join(' '),s.atencao].join(' '));
    const arts=[];nums.forEach(k=>{(byKey[k]||[]).forEach(a=>{if(!arts.includes(a))arts.push(a)})});
    const shown=arts.slice(0,8);
    const qm=qs.filter(q=>[...q._n].some(k=>nums.has(k))).sort((a,b)=>(b._o?1:0)-(a._o?1:0)).slice(0,3);
    let h='';
    if(shown.length)h+=`<details class="mini"><summary>Lei seca desta seção (${shown.length}${arts.length>shown.length?' de '+arts.length:''} artigo${shown.length>1?'s':''})</summary>${shown.map(a=>`<article class="art">${artHTML(a.x)}</article>`).join('')}${arts.length>shown.length?'<p class="hint">Os demais artigos estão na aba Lei seca.</p>':''}</details>`;
    if(qm.length)h+=`<details class="mini"><summary>Questões que caem neste trecho (${qm.length})</summary><div class="mq"></div></details>`;
    if(!h)return;slot.innerHTML=h;const box=slot.querySelector('.mq');if(box)quiz(box,qm,{instant:true})})}
async function drawLei(el){const isP=CUR.c.m==='Penal',isC=CUR.c.m==='Processo Penal';
  const url=isP?'https://www.planalto.gov.br/ccivil_03/decreto-lei/del2848compilado.htm':isC?'https://www.planalto.gov.br/ccivil_03/decreto-lei/del3689compilado.htm':'https://www4.planalto.gov.br/legislacao/';
  el.innerHTML='<p class="empty">Abrindo…</p>';const L=await lei(CUR.id);if(tab!=='lei')return;
  const blank=x=>x.replace(/(reclusão|detenção|prisão simples)(, de [^.;]*?(anos|meses|dias))/gi,'$1<button class="lac" type="button">$2</button>').replace(/\b(\d+ ?(\([a-zà-ú ]+\) )?(dias|horas|anos|meses))\b/gi,'<button class="lac" type="button">$1</button>').replace(/\b(um sexto|um terço|metade|dois terços|o dobro|o triplo)\b/gi,'<button class="lac" type="button">$1</button>');
  const show=x=>esc(x).split('\n').map(l=>{const t=l.trim();if(/^[A-ZÁÉÍÓÚ][^.;:§]{2,60}$/.test(t)&&!/^Art\./.test(t))return `<div class="nm">${t}</div>`;
    let h=treino?blank(t):t;return `<p>${h.replace(/^(Art\. ?[\dº°]+(-[A-Z])?\.?|§ ?\d+[ºo°]?(-[A-Z])?\.?|Parágrafo único\.?)/,'<b>$1</b>')}</p>`}).join('');
  el.innerHTML=`<p class="hint">Texto literal${isP||isC?' do '+(isP?'Código Penal':'Código de Processo Penal'):''}. Confira sempre no <a href="${url}" target="_blank" rel="noopener">Planalto</a>.</p>
  <div class="nav"><button id="tr" aria-pressed="${treino}">${treino?'Sair do modo treino':'Modo treino: esconder penas, prazos e frações'}</button></div>`+
  (L.length?L.map(a=>`<article class="art">${show(a.x)}</article>`).join(''):`<p class="empty">Sem artigos transcritos para este tópico. Leia no <a href="${url}" target="_blank" rel="noopener">Planalto</a>.</p>`);
  $('#tr').onclick=()=>{treino=!treino;drawLei(el)}}

/* flashcards com repetição espaçada (caixas 0 a 5) */
const BOX=[0,1,3,7,15,30];
function drawFlash(el,list,title){if(!list.length){el.innerHTML='<p class="empty">Nenhum cartão.</p>';return}
  if(fi>=list.length)fi=0;const c=list[fi],st=CARDS[c.k];
  el.innerHTML=`<p class="hint">${esc(title)} · toque no cartão para virar e diga como foi.</p>
  <div class="card"><button class="fc ${fb?'b':''}" id="fc"><small>${fb?'Resposta':'Pergunta'} · ${fi+1}/${list.length}${st?' · caixa '+st.b:''}${c.t?' · '+esc(c.t):''}</small>${fmt(fb?c.v:c.f)}</button></div>
  ${fb?`<div class="rate"><button data-c="0">Errei</button><button data-c="1">Difícil</button><button data-c="2">Acertei</button></div>`:''}
  <div class="nav" style="margin-top:12px"><button id="fp">← Anterior</button><button id="fs">Embaralhar</button><button id="fn">Próximo →</button></div>`;
  $('#fc').onclick=()=>{fb=!fb;drawFlash(el,list,title)};$('#fp').onclick=()=>{fi=(fi-1+list.length)%list.length;fb=false;drawFlash(el,list,title)};
  $('#fn').onclick=()=>{fi=(fi+1)%list.length;fb=false;drawFlash(el,list,title)};$('#fs').onclick=()=>{shuffle(list);fi=0;fb=false;drawFlash(el,list,title)};
  el.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{const r=+b.dataset.c;const o=CARDS[c.k]||{b:0};o.b=r===0?0:r===1?Math.max(1,o.b):Math.min(5,o.b+1);o.due=addDays(BOX[o.b]||1);CARDS[c.k]=o;save();
    if(list.daily&&r>0){list.splice(fi,1);if(!list.length){el.innerHTML='<p class="empty">Pronto! Você revisou todos os cartões de hoje.</p>';return}}else fi=(fi+1)%list.length;fb=false;drawFlash(el,list,title)})}
function mvF(d){if(!flashList)return;fi=(fi+d+flashList.length)%flashList.length;fb=false;drawBody()}

/* questões: modo imediato (por questão) ou simulado (corrige no fim) */
function quiz(box,Q,opt){let ac=0,er=0,resp=0;const ans={};
  const head=opt.instant?`<div class="score" id="sc"></div>`:'';
  box.innerHTML=head+Q.map((q,i)=>{const ce=q.tipo==='ce';const op=ce?['Certo','Errado']:(q.alternativas||[]);
    const src=q.src?esc(q.src)+' · ':'';const h=q.banca?[q.banca,q.ano,q.cargo].filter(Boolean).join(' · '):'Inédita · estilo '+(q.estilo||'');
    return `<div class="q" data-i="${i}"><div class="h">${opt.num?'<b>'+(i+1)+'.</b> ':''}${src}${esc(h)}</div><p>${fmt(q.enunciado)}</p><div class="opts ${ce?'ce':''}">${op.map((o,j)=>`<button type="button" data-o="${j}">${esc(o)}</button>`).join('')}</div><div class="cmw"></div></div>`}).join('');
  const right=q=>{const g=String(q.gabarito||'').trim().toUpperCase();return q.tipo==='ce'?(g[0]==='C'?0:1):Math.max(0,'ABCDE'.indexOf(g[0]))};
  const upd=()=>{const s=box.querySelector('#sc');if(s)s.textContent=`Acertos: ${ac} de ${resp} respondidas · ${Q.length} no total`};upd();
  const reveal=(div,q,j)=>{const r=right(q);div.querySelectorAll('[data-o]').forEach((x,k)=>{x.classList.remove('sel');if(k===r)x.classList.add('ok');else if(k===j)x.classList.add('no')});
    const g=q.tipo==='ce'?(r===0?'Certo':'Errado'):'ABCDE'[r];
    div.querySelector('.cmw').innerHTML=`<div class="cm"><b>${j===undefined?'Em branco.':j===r?'Acertou.':'Errou.'} Gabarito: ${g}</b>${q.comentario?'<br>'+fmt(q.comentario):''}</div>`};
  box.querySelectorAll('.q').forEach(div=>div.addEventListener('click',e=>{const b=e.target.closest('[data-o]');if(!b||div.dataset.done)return;const i=+div.dataset.i,q=Q[i],j=+b.dataset.o;
    if(opt.instant){div.dataset.done=1;resp++;const ok=j===right(q);if(ok)ac++;else er++;record(q.key,ok);reveal(div,q,j);upd();opt.onAnswer&&opt.onAnswer(q,ok)}
    else{if(ans[i]===j){delete ans[i];b.classList.remove('sel')}else{ans[i]=j;div.querySelectorAll('[data-o]').forEach(x=>x.classList.toggle('sel',x===b))}}}));
  return{finish(){let ceA=0,ceE=0,meA=0,ceN=0,meN=0,bl=0;box.querySelectorAll('.q').forEach(div=>{const i=+div.dataset.i,q=Q[i],j=ans[i];div.dataset.done=1;
      if(q.tipo==='ce')ceN++;else meN++;if(j===undefined){bl++;reveal(div,q);return}const ok=j===right(q);record(q.key,ok);if(q.tipo==='ce'){ok?ceA++:ceE++}else if(ok)meA++;reveal(div,q,j)});
    return{ceA,ceE,meA,ceN,meN,bl}}}}

/* ---------- views globais ---------- */
async function loadMany(ids){const out=[];await Promise.all(ids.map(async id=>{try{out.push([id,await content(id)])}catch(e){}}));return out}
async function vFlash(){$('#main').innerHTML='<p class="empty">Juntando os cartões…</p>';
  const ids=all().filter(t=>DONE[t.id]&&AVAIL.has(t.id)).map(t=>t.id);const L=await loadMany(ids);if(VIEW!=='flash')return;
  const list=[];for(const [id,c] of L)(c.flash||[]).forEach((x,i)=>{const k=id+':'+i,st=CARDS[k];if(!st||st.due<=today())list.push({...x,k,t:byId(id).t})});
  shuffle(list);list.daily=true;fi=0;fb=false;
  $('#main').innerHTML=`<h2 style="margin:18px 0 6px">Flashcards do dia</h2><p class="hint">Cartões novos e vencidos dos tópicos que você marcou como estudados. Quem você erra volta amanhã; quem acerta demora mais a voltar (1, 3, 7, 15 e 30 dias).</p><div id="fd"></div>`;
  if(!ids.length){$('#fd').innerHTML='<p class="empty">Marque tópicos como estudados para montar seus cartões do dia.</p>';return}
  drawFlash($('#fd'),list,'Revisão do dia')}
function vErros(){const ks=errKeys();
  $('#main').innerHTML=`<h2 style="margin:18px 0 6px">Caderno de erros</h2><p class="hint">Questões cuja última resposta foi errada. Acertou de novo, ela sai daqui.</p><div id="ers">${ks.length?'<p class="empty">Carregando…</p>':'<p class="empty">Nenhum erro guardado. Responda questões nos tópicos ou faça um simulado.</p>'}</div>`;
  if(!ks.length)return;const ids=[...new Set(ks.map(k=>k.split(':')[0]))];
  loadMany(ids).then(L=>{if(VIEW!=='erros')return;const M=Object.fromEntries(L);const Q=[];
    for(const k of ks){const [id,r]=k.split(':');const c=M[id];if(!c)continue;const arr=r[0]==='q'?c.quest:c.ofic;const q=(arr||[])[+r.slice(1)];if(q)Q.push({...q,key:k,src:byId(id)?.t})}
    quiz($('#ers'),Q,{instant:true,onAnswer:()=>menuBadges()})})}
function vDes(){const rows=all().map(t=>({t,s:topicStats(t.id)})).filter(r=>r.s.n);rows.sort((a,b)=>a.s.p-b.s.p);
  const tot=rows.reduce((a,r)=>[a[0]+r.s.a,a[1]+r.s.n],[0,0]);const cards=Object.keys(CARDS).length;
  $('#main').innerHTML=`<h2 style="margin:18px 0 6px">Desempenho</h2>
  <div class="meters"><div class="meter">Acerto geral<b>${tot[1]?Math.round(tot[0]/tot[1]*100)+'%':'–'}</b>${tot[1]} respostas</div><div class="meter">Tópicos estudados<b>${Object.keys(DONE).length}</b>de ${all().length}</div><div class="meter">Erros a revisar<b>${errKeys().length}</b>no caderno</div><div class="meter">Cartões vistos<b>${cards}</b>flashcards</div></div>
  <p class="hint">Do pior para o melhor: comece revisando os de cima.</p>
  ${rows.length?`<table class="perf"><thead><tr><th>Tópico</th><th class="n">Acerto</th><th class="n">Respostas</th></tr></thead><tbody>${rows.map(r=>`<tr><td><a href="#" data-go="${r.t.id}">${esc(r.t.t)}</a></td><td class="n">${r.s.p}%</td><td class="n">${r.s.n}</td></tr>`).join('')}</tbody></table>`:'<p class="empty">Ainda sem respostas.</p>'}`;
  $('#main').querySelectorAll('a[data-go]').forEach(a=>a.onclick=e=>{e.preventDefault();openRev(a.dataset.go,'quest')})}

/* ---------- busca no conteúdo ---------- */
let IDX=null,IDXP=null,bq='';
const SECS=[['resumo','Resumo'],['quadros','Quadros'],['prova','Cai em prova'],['flash','Flashcards'],['quest','Questões'],['lei','Lei seca']];
const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function strs(o,out){if(o==null)return;if(typeof o==='string')out.push(o);else if(Array.isArray(o))o.forEach(x=>strs(x,out));else if(typeof o==='object')Object.values(o).forEach(x=>strs(x,out))}
function buildIdx(){if(IDXP)return IDXP;const ts=all().filter(t=>AVAIL.has(t.id));
  IDXP=loadMany(ts.map(t=>t.id)).then(L=>{IDX=[];const M=Object.fromEntries(L);
    for(const t of ts){const c=M[t.id];if(!c)continue;for(const [k,lab] of SECS){const out=[];strs(c[k],out);
      for(const raw of out){const x=raw.replace(/\[\[|\]\]/g,'').replace(/\*\*/g,'');if(x.length<12)continue;IDX.push({id:t.id,t:t.t,k,lab,x,n:norm(x)})}}}
    return IDX});return IDXP}
function vBusca(){
  $('#main').innerHTML=`<h2 style="margin:18px 0 6px">Buscar no conteúdo</h2><p class="hint">Procura em resumos, quadros, “cai em prova”, flashcards, questões e lei seca de todos os tópicos. Funciona offline.</p>
  <div class="tools"><input id="bq" type="search" placeholder="Ex.: prescrição, art. 312, Súmula 691, crase" aria-label="Buscar no conteúdo" value="${esc(bq)}"></div><div id="br"><p class="empty">${IDX?'Digite ao menos 3 letras.':'Indexando o conteúdo…'}</p></div>`;
  const inp=$('#bq');const go=async()=>{bq=inp.value;const q=norm(bq.trim());const box=$('#br');if(q.length<3){box.innerHTML='<p class="empty">Digite ao menos 3 letras.</p>';return}
    await buildIdx();if(VIEW!=='busca')return;const ws=q.split(/\s+/).filter(Boolean);
    const hits=IDX.filter(r=>ws.every(w=>r.n.includes(w)));
    if(!hits.length){box.innerHTML='<p class="empty">Nada encontrado.</p>';return}
    const by={};for(const h of hits){(by[h.id]=by[h.id]||{t:h.t,r:[]}).r.push(h)}
    const ids=Object.keys(by).sort((a,b)=>by[b].r.length-by[a].r.length).slice(0,25);
    const hl=x=>{const i=r=>norm(x).indexOf(ws[0]);const p=i();const a=Math.max(0,p-60),b=Math.min(x.length,p+100);let sn=(a?'…':'')+x.slice(a,b)+(b<x.length?'…':'');sn=esc(sn);ws.forEach(w=>{try{sn=sn.replace(new RegExp('('+w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+')','gi'),'<mark>$1</mark>')}catch(e){}});return sn};
    box.innerHTML=`<p class="hint">${hits.length} trechos em ${Object.keys(by).length} tópicos${Object.keys(by).length>25?' (mostrando os 25 com mais ocorrências)':''}.</p>`+ids.map(id=>{const g=by[id];const seen=new Set();const rs=g.r.filter(h=>{const key=h.k;if(seen.has(key+h.x.slice(0,30)))return false;seen.add(key+h.x.slice(0,30));return true}).slice(0,3);
      return `<div class="panel"><b>${esc(g.t)}</b> <small>(${g.r.length})</small>${rs.map(h=>`<p style="margin:6px 0"><small>${h.lab}</small><br>${hl(h.x)} <a href="#" data-bgo="${id}" data-btab="${h.k}">abrir</a></p>`).join('')}</div>`}).join('');
    box.querySelectorAll('[data-bgo]').forEach(a=>a.onclick=e=>{e.preventDefault();openRev(a.dataset.bgo,a.dataset.btab)})};
  let tm;inp.oninput=()=>{clearTimeout(tm);tm=setTimeout(go,250)};if(bq)go();inp.focus()}

/* ---------- revisão de véspera ---------- */
let VESP=null;
function vVesp(){
  const marc=all().filter(t=>AVAIL.has(t.id)&&(LVL[t.id]==='f'||(topicStats(t.id).p!==null&&topicStats(t.id).p<70)||errKeys().some(k=>k.startsWith(t.id+':'))));
  const sel=VESP||new Set(marc.map(t=>t.id));
  $('#main').innerHTML=`<h2 style="margin:18px 0 6px">Revisão de véspera</h2>
  <p class="hint">Reúne os tópicos que você marcou como difíceis, com acerto abaixo de 70% ou com erros no caderno. Desmarque o que não quiser e leia só os pontos que mais caem.</p>
  ${marc.length?`<ul class="tl">${marc.map(t=>`<li><label style="display:flex;gap:10px;align-items:center;min-height:44px;padding:0 6px"><input type="checkbox" data-vs="${t.id}" ${sel.has(t.id)?'checked':''}><span>${esc(t.t)}</span></label></li>`).join('')}</ul>
  <div class="row2"><button class="btn" id="vgo">Montar roteiro (${sel.size})</button></div><div id="vout"></div>`:'<p class="empty">Ainda não há tópicos difíceis, com acerto baixo ou com erros. Marque a dificuldade ao avaliar um tópico e responda questões.</p>'}`;
  $('#main').querySelectorAll('[data-vs]').forEach(c=>c.onchange=()=>{const s=new Set(VESP||marc.map(t=>t.id));c.checked?s.add(c.dataset.vs):s.delete(c.dataset.vs);VESP=s;const b=$('#vgo');if(b)b.textContent='Montar roteiro ('+s.size+')'});
  const g=$('#vgo');if(g)g.onclick=async()=>{const ids=[...(VESP||new Set(marc.map(t=>t.id)))];const out=$('#vout');out.innerHTML='<p class="empty">Carregando…</p>';
    const L=await loadMany(ids);if(VIEW!=='vespera')return;const M=Object.fromEntries(L);
    const clean=x=>esc(String(x).replace(/\[\[(.+?)\]\]/g,'$1').replace(/\*\*(.+?)\*\*/g,'$1'));
    out.innerHTML=ids.map(id=>{const c=M[id];if(!c)return '';const t=byId(id);
      return `<section class="panel"><h3 style="margin:0 0 6px">${esc(t.t)}</h3>
      ${(c.prova||[]).map(p=>`<p style="margin:4px 0"><b>${clean(p.ponto)}</b><br><small>${clean(p.como)}</small></p>`).join('')}
      <div class="row2"><button class="btn" data-go="${id}">Abrir tópico</button></div></section>`}).join('')+
      `<div class="row2"><button class="btn" id="verr">Fazer o caderno de erros (${errKeys().length})</button></div>`;
    const e=$('#verr');if(e)e.onclick=()=>setView('erros')}}

let SIM=null,simT=null;
function vSim(){if(SIM)return drawSim();
  $('#main').innerHTML=`<h2 style="margin:18px 0 6px">Simulado</h2><p class="hint">Mistura questões de vários tópicos e corrige no fim. Na prova da PC-PE (Agente) os itens são de múltipla escolha, 1 ponto cada e sem desconto por erro: use "Só múltipla escolha". Nos itens certo/errado (outras provas do Cebraspe) cada erro anula um acerto; em branco não conta.</p>
  <div class="panel"><label for="so">Tópicos</label><select id="so"><option value="estudados">Só os que marquei como estudados</option><option value="pcpeD">PC-PE Agente: Noções de Direito (todas)</option><option value="pcpeE">PC-PE Agente: Conhecimentos Específicos (todas)</option>${MATS.map(([m])=>`<option value="${m}">${m}</option>`).join('')}<option value="todos">Todos</option></select>
  <label for="st">Tipo de questão</label><select id="st"><option value="mix">Certo/errado e múltipla escolha</option><option value="ce">Só certo/errado (Cebraspe)</option><option value="me">Só múltipla escolha (AOCP)</option></select>
  <label for="sq">Origem</label><select id="sq"><option value="ambas">Banca e inéditas</option><option value="ofic">Só questões de banca</option><option value="quest">Só inéditas</option></select>
  <label for="sn">Quantidade</label><select id="sn"><option>20</option><option selected>40</option><option>60</option><option>100</option></select>
  <label for="sm">Tempo</label><select id="sm"><option value="0">Sem cronômetro</option><option value="3">3 min por questão</option><option value="2">2 min por questão</option></select>
  <div style="margin-top:16px"><button class="btn p" id="sgo">Começar simulado</button> <span id="smsg" class="hint"></span></div></div>`;
  $('#sgo').onclick=startSim}
async function startSim(){const so=$('#so').value,ty=$('#st').value,or=$('#sq').value,n=+$('#sn').value,min=+$('#sm').value;
  let ts=all().filter(t=>AVAIL.has(t.id));const GD=['Penal','Processo Penal','Leis especiais','Estadual PE','Constitucional','Administrativo'],GE=['Língua Portuguesa','Informática','Raciocínio Lógico','Contabilidade','Estatística'];ts=so==='estudados'?ts.filter(t=>DONE[t.id]):so==='todos'?ts:so==='pcpeD'?ts.filter(t=>GD.includes(t.c.m)):so==='pcpeE'?ts.filter(t=>GE.includes(t.c.m)):ts.filter(t=>t.c.m===so);
  if(!ts.length){$('#smsg').textContent=so==='estudados'?'Marque tópicos como estudados primeiro.':'Sem tópicos prontos.';return}
  $('#smsg').textContent='Montando…';const L=await loadMany(ts.map(t=>t.id));let pool=[];
  for(const [id,c] of L){for(const k of ['quest','ofic']){if(or!=='ambas'&&or!==k)continue;(c[k]||[]).forEach((q,i)=>{if(ty!=='mix'&&q.tipo!==ty)return;pool.push({...q,key:qkey(id,k==='quest'?'q':'o',i),src:byId(id).t})})}}
  if(!pool.length){$('#smsg').textContent='Não há questões com esses filtros.';return}
  pool=shuffle(pool).slice(0,n);SIM={Q:pool,end:min?Date.now()+min*60000*pool.length:0,done:false};drawSim()}
function drawSim(){const Q=SIM.Q;
  $('#main').innerHTML=`<div class="score"><span id="sclk" class="timer"></span> ${Q.length} questões · marque e corrija no fim <button class="btn d" id="sfim" style="margin-left:8px">Corrigir</button> <button class="btn" id="ssai">Sair</button></div><div id="sbox"></div><div id="sres"></div>`;
  const qz=quiz($('#sbox'),Q,{instant:false,num:true});
  const fin=()=>{clearInterval(simT);const r=qz.finish();const liq=r.ceA-r.ceE;
    $('#sres').innerHTML=`<div class="panel"><h3>Resultado</h3>${r.ceN?`<p>Certo/errado: ${r.ceA} certos, ${r.ceE} errados · nota líquida Cebraspe <b>${liq}</b> de ${r.ceN}</p>`:''}${r.meN?`<p>Múltipla escolha: <b>${r.meA}</b> de ${r.meN}</p>`:''}<p>Em branco: ${r.bl}. Os erros foram para o Caderno de erros.</p><button class="btn p" id="snovo">Novo simulado</button></div>`;
    $('#sfim').remove();$('#snovo').onclick=()=>{SIM=null;vSim()};$('#sres').scrollIntoView({behavior:'smooth'});menuBadges()};
  $('#sfim').onclick=fin;$('#ssai').onclick=()=>{clearInterval(simT);SIM=null;vSim()};
  clearInterval(simT);if(SIM.end){const tick=()=>{const s=Math.max(0,Math.round((SIM.end-Date.now())/1000));const c=$('#sclk');if(!c){clearInterval(simT);return}c.textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0');if(!s&&$('#sfim'))fin()};tick();simT=setInterval(tick,1000)}}

/* ---------- leitura em voz (funciona offline no aparelho) ---------- */
const ttsOK='speechSynthesis' in window;
let VOZES=[];const FALAS=[];
if(ttsOK){const carregaVozes=()=>{VOZES=speechSynthesis.getVoices()};carregaVozes();speechSynthesis.addEventListener('voiceschanged',carregaVozes)}
let PAUSADO=false;
function escolheVoz(vs){const pt=vs.filter(x=>/^pt/i.test(x.lang));
  const pref=[/natural|neural|online/i,/google/i,/francisca|antonio|maria|daniel/i];
  for(const r of pref){const v=pt.find(x=>r.test(x.name)&&/pt-BR/i.test(x.lang));if(v)return v}
  return pt.find(x=>/pt-BR/i.test(x.lang))||pt[0]||null}
function barraTTS(on){const b=$('#ttsbar');if(b)b.hidden=!on}
function atualizaPausa(){const b=$('#ttspp');if(b)b.textContent=PAUSADO?'▶ Continuar':'⏸ Pausar'}
function stopTTS(){if(ttsOK){speechSynthesis.cancel();FALAS.length=0;PAUSADO=false;atualizaPausa();barraTTS(false)}}
function pausaTTS(){if(!ttsOK)return;
  if(PAUSADO){speechSynthesis.resume();PAUSADO=false}
  else if(speechSynthesis.speaking){speechSynthesis.pause();PAUSADO=true}
  atualizaPausa()}
function speak(parts){if(!ttsOK)return;stopTTS();
  const vs=VOZES.length?VOZES:speechSynthesis.getVoices();const v=escolheVoz(vs);
  const frases=parts.join('. ').match(/[^.!?]+[.!?]?/g)||[parts.join('. ')];
  const grupos=[];let atual='';
  frases.forEach(f=>{if((atual+f).length>260&&atual){grupos.push(atual);atual=f}else atual+=f});
  if(atual)grupos.push(atual);
  grupos.forEach(c=>{const u=new SpeechSynthesisUtterance(c.trim());u.lang='pt-BR';if(v)u.voice=v;u.rate=0.95;u.pitch=1;
    const solta=()=>{const i=FALAS.indexOf(u);if(i>-1)FALAS.splice(i,1);if(!FALAS.length)barraTTS(false)};u.onend=solta;u.onerror=solta;
    FALAS.push(u);speechSynthesis.speak(u)});
  if(FALAS.length)barraTTS(true)}
if(ttsOK){$('#ttspp').onclick=pausaTTS;$('#ttsstop').onclick=stopTTS}

/* ---------- início ---------- */
const net=()=>{$('#net').textContent=navigator.onLine?'':'sem internet · funcionando offline'};window.addEventListener('online',net);window.addEventListener('offline',net);net();
fetch('topics.json').then(r=>r.json()).then(async d=>{DATA=d;checkAvail();setView('inicio')}).catch(()=>{$('#main').innerHTML='<p class="empty">Não consegui carregar os tópicos.</p>'});
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
})();
