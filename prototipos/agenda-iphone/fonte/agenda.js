(()=>{
'use strict';
const id=k=>document.getElementById(k), root=document.documentElement, page=id('page'), modal=id('overlay');
const link=document.body.dataset.link, unico=link==='loja'&&pessoas.length===1, fixo=link==='loja'?(unico?pessoas[0]:null):link;
const zero=location.hash==='#sem-vagas';
let offline=location.hash==='#sem-rede',dark=temaInicial;
let lng=linguaInicial,t=traducoes[lng.slice(0,2)],ag=criarAgenda(momento(),zero),query,noticia='',expandido=false;
let popup='',origem='',mesAberto,selecionado,ultClique,confirmado=false;
let visual='grade';
const coletiva=!fixo&&pessoas.length>1;
const local=valores=>valores[lng.startsWith('en')?1:lng.startsWith('es')?2:0];
const fuso=()=>t.zona+loja.cidade;
document.title=loja.nome+' · Aurset';
root.style.setProperty('--amarelo',loja.cor);
root.dataset.marca=loja.id;

const icones={
 grade:'<rect x="3" y="3" width="7" height="7" rx="1.4"/><rect x="14" y="3" width="7" height="7" rx="1.4"/><rect x="3" y="14" width="7" height="7" rx="1.4"/><rect x="14" y="14" width="7" height="7" rx="1.4"/>',
 lista:'<path d="M8 5.5H21M8 12H21M8 18.5H21"/><path stroke-width="3" d="M3 5.5h.02M3 12h.02M3 18.5h.02"/>',
 perfil:'<circle cx="12" cy="7" r="4"/><path d="M4 21a8 8 0 1 1 16 0"/>',
 lupa:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
 insta:'<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.1"/><path d="M17.4 6.6h.05" stroke-width="3"/>',
 lua:'<path d="M20.8 14.1A9.3 9.3 0 0 1 9.8 3a9.2 9.2 0 1 0 11 11.1Z"/>',
 aurora:'<path d="M2 17h20M5 21h14M7 17a5 5 0 0 1 10 0M12 3v5M9 6l3-3 3 3M4.5 9.5 6 11m12 0 1.5-1.5M2 14h1m18 0h1"/>',
 sol:'<circle cx="12" cy="12" r="4.2"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
 pin:'<path d="M12 21s7-7 7-12a7 7 0 1 0-14 0c0 5 7 12 7 12Z"/><circle cx="12" cy="9" r="2.4"/>',
 mundo:'<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4" ry="9.5"/><path d="M3 12h18"/>',
 todos:'<circle cx="9.2" cy="8" r="3.4"/><path d="M2.5 20a6.7 6.7 0 1 1 13.4 0M15 5a3.2 3.2 0 0 1 0 6.2M17 14a6.3 6.3 0 0 1 4.5 6"/>',
 seta:'<path d="M5 12h14m-6-6 6 6-6 6"/>',ok:'<path d="m4 12 5 5L20 6"/>',x:'<path d="m6 6 12 12M6 18 18 6"/>',
 down:'<path d="m6 9 6 6 6-6"/>',prev:'<path d="m15 6-6 6 6 6"/>',avanca:'<path d="m9 6 6 6-6 6"/>',
 data:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18M7 14h2m3 0h2m-7 3h2"/>',
 voltar:'<path d="M4 4v6h6M4 10a8.3 8.3 0 1 1 2 8"/>',
 tempo:'<circle cx="12" cy="12" r="9.4"/><path d="M12 6v6l4 2"/>',
 tesoura:'<circle cx="6.5" cy="6" r="3.2"/><circle cx="6.5" cy="18" r="3.2"/><path d="m9 8 12 12M9 16 21 4"/>'};
const ic=n=>`<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${icones[n]}</svg>`;
const btn=(key,v,cl='',atr='')=>`<button type="button" id="${key}" class="${cl}" ${atr}>${v}</button>`;
const press=b=>` aria-pressed="${b}"`, rotulo=x=>` aria-label="${x}"`;
const img=k=>`<img src="${photos[k]}" alt="">`;
function data(d,opt){return new Intl.DateTimeFormat(lng,{timeZone:'UTC',...opt}).format(utc(d)).replaceAll('.','')}
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1), diaSemana=d=>cap(data(d,{weekday:'short'}));
const longo=d=>cap(data(d,{dateStyle:'full'})), nomeMes=d=>cap(data(d,{month:'long',year:'numeric'}));
const curto=d=>d===ag.now.dia?t.hoje:d===soma(ag.now.dia,1)?t.amanha:data(d,{day:'numeric',month:'short'});
const valor=s=>new Intl.NumberFormat(lng,{style:'currency',currency:loja.moeda}).format(s.preco),nome=s=>s.nomes?local(s.nomes):t.itens[s.idx],periodo=m=>m<720?0:m<1080?1:2;
const h=m=>lng.startsWith('pt')?Math.floor(m/60)+'h'+(m%60?dois(m%60):''):relogio(m);
function limpar(){query={p:fixo,s:null,d:null,m:null,diaEscolhido:false};noticia='';expandido=false;confirmado=false}
function atualizar(){
 const novo=momento();
 if(novo.dia!==ag.now.dia||novo.min!==ag.now.min)ag=criarAgenda(novo,zero)
}
function ajustar(){
 const q=query, rec=[];
 if(fixo)q.p=fixo;
 if(q.p&&q.s&&!q.s[q.p]){q.s=null;rec.push(t.esgotado)}
 let dias=ag.datas(q.p,q.s);
 if(!dias.length&&q.s){q.s=null;dias=ag.datas(q.p,null);rec.push(t.esgotado)}
 if(!q.diaEscolhido||!dias.includes(q.d)){
  if(q.diaEscolhido&&q.d&&dias.length)rec.push(t.diaMudou);
  q.diaEscolhido=false;
  q.d=dias[0]||null;q.m=null;
 }
 const vagas=ag.vagas(q.d,q.p,q.s);
 const horas=Array.from(new Set(vagas.map(v=>v.m)));
 if(q.m!==null&&!horas.includes(q.m)){q.m=null;rec.push(t.perdeu)}

 if(rec.length&&!noticia)noticia=rec.join(' ');
 const base=q.m===null?ag.servicosDisponiveis(q.p):ag.vagas(q.d,q.p,null).filter(v=>v.m===q.m);
 const lista=catalogo.filter(s=>base.some(v=>v.op.includes(s)));
 const agora=ag.primeira(q.p,q.s);
 return {dias,horas,base,lista,agora}
}
function status(){
 const j=funcionamento(ag.now);if(!j)return t.encerrado;
 let hoje=j.d===ag.now.dia?t.hoje.toLocaleLowerCase(lng):data(j.d,{weekday:'long'});
 return j.aberto?t.aberto+' '+h(j.m):t.abre+' '+hoje+' '+t.as+' '+h(j.m)
}
function cabeca(){
 const nomeTopo=fixo?nomes[fixo]:'',st=status(),dow=utc(ag.now.dia).getUTCDay();
 const horaPainel=loja.expediente.map(({dias,intervalo,rotulo})=>`<div><span>${local(rotulo)}${dias.includes(dow)?' · '+t.hoje:''}</span><b>${intervalo?intervalo.map(relogio).join(' – '):t.encerrado}</b></div>`).join('');
 const social=loja.social?btn('instagram',ic('insta'),'livre',rotulo('Instagram · '+loja.nome)):'';
 const assinatura=loja.logotipo?`<h1><span>${img(loja.simbolo)}</span><img alt="${loja.nome}" src="${photos[loja.logotipo]}"></h1>`:`<h1 class="tipografica">${loja.nome}</h1>`;
 const titulo=nomeTopo?'<strong><span class="solo">'+retrato(fixo)+'</span>'+nomeTopo+'</strong>':'';
 return `<header class="marca">
 <div class="foto"><div class="imagem">${loja.capa?img(loja.capa):''}</div>
 <div class="curva" aria-hidden="true"></div>
 <div class="barra">${social}${btn('tema',ic(dark?'sol':'lua'),'livre',rotulo(dark?t.claro:t.escuro))}</div>
 ${assinatura}</div>
 <p class="lema">${local(loja.lema)}</p>
 ${btn('expediente',titulo+'<span>'+st+'</span>'+ic('down'),'turno'+(nomeTopo?'':' reduzido'),'aria-expanded="'+expandido+'" aria-controls="funcionamento" '+rotulo((nomeTopo?nomeTopo+' · ':'')+st+'. '+t.expediente))}
 <section id="funcionamento" ${expandido?'':'hidden'}><h2>${t.expediente}</h2>${horaPainel}<small>${fuso()}</small></section>
 </header>`
}
function rodape(){
 const pin=loja.endereco?btn('mapa',ic('pin')+'<span>'+t.endereco+'</span>','','aria-haspopup="dialog"'):'';
 const idioma=btn('idioma',ic('mundo')+lng.slice(0,2).toUpperCase(),'',rotulo(t.idioma+' · '+idiomas[lng])+' aria-haspopup="dialog"');
 const politicas=loja.legal?`<hr><div class="legal">
 <a href="${loja.legal}/privacidade" target="_blank" rel="noopener noreferrer">${t.priv}</a>
 <a href="${loja.legal}/termos" target="_blank" rel="noopener noreferrer">${t.termos}</a>
 </div>`:'';
 return `<footer><div class="atalhos">${pin}${idioma}</div>${politicas}</footer>`
}
const ordem=fixo?[fixo]:ordemDaPagina(pessoas);
const muitos=ordem.length>6;
const simplificar=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
function compativeis(){
 const ids=new Set(selecionado.base.filter(v=>v.op.includes(query.s)).map(v=>v.p));
 return ordem.filter(p=>ids.has(p))
}
function retrato(p){
 const perfil=profissionais.get(p);
 if(perfil?.foto&&photos[perfil.foto])return img(perfil.foto);
 if(Number.isInteger(perfil?.quadro)){
   const pos=perfil.quadro,x=pos%6,y=Math.floor(pos/6);
   const px=(x*256+3)/(1536-250)*100,py=(y*256+3)/(1024-250)*100;
   return `<span aria-hidden="true" class="ficticio" data-foto="${pos}" style="background-position:${px}% ${py}%"></span>`
 }
 const par=nomes[p].split(' '),letras=par[0][0]+(par.length>1?par.at(-1)[0]:'');
 return `<span class="monograma" aria-hidden="true">${letras}</span>`
}
const destino=()=>visual==='grade'?'lista':'grade';
function conteudoModo(){
 const v=destino();
 return `<span class="indicio" aria-hidden="true">${t.trocaVista[v]}</span><span class="glifo" aria-hidden="true">${ic(v)}</span>`
}
function seletor(){
 if(!coletiva)return '';
 const para=destino(),legenda=t.trocaVista[para];
 return btn('alternar',conteudoModo(),'modo',rotulo(legenda)+` title="${legenda}" data-destino="${para}" aria-controls="grade"`)
}
function alternar(){
 if(!coletiva)return;
 visual=destino();root.dataset.visual=visual;
 const botao=id('alternar'),para=destino();
 botao.setAttribute('aria-label',t.trocaVista[para]);botao.title=t.trocaVista[para];
 botao.dataset.destino=para;botao.innerHTML=conteudoModo();
 foco('alternar');dizer(t.modo+' · '+t[visual])
}
function pesquisa(){
 return `<div class="pesquisa"><label for="busca">${ic('lupa')}<span class="sr">${t.buscar}</span></label>
 <input id="busca" aria-controls="grade" placeholder="${t.buscar}" autocomplete="off" maxlength="80" autocapitalize="words" spellcheck="false">
 ${btn('limpa',ic('x'),'soIcone','hidden '+rotulo(t.limparBusca))}</div>`
}
function filtros(){
 if(fixo||ordem.length<=1)return '';
 const cards=ordem.map(p=>{
   const ativo=query.p===p;
   const nome=`<span class="nome">${nomes[p]}</span>`;
   const corpo=nome+ic(ativo?'ok':'seta');
   const controle=btn(p,corpo,'escolher',press(ativo)+(offline?' disabled':''));
   return `<li class="profissional"><div class="retrato foto-${p}" aria-hidden="true">${retrato(p)}</div>${controle}</li>`
 }).join('');
 const limparFiltro=query.p?btn('todos',t.limparPessoa,'toda',rotulo(t.limparPessoa)+(offline?' disabled':'')):'';
 const pulo=muitos&&!offline&&query.d?btn('irServicos',ic('tesoura')+t.verServicos,'toda'):'';
 return `<section class="equipe folha ${muitos?'numerosa':ordem.length>2?'media':''}" id="tituloEquipe" tabindex="-1" aria-label="${t.tituloEquipe}">
 ${muitos||limparFiltro?'<div class="barraBusca">'+(muitos?pesquisa():'')+(limparFiltro||pulo)+'</div>':''}
 ${muitos?'<div id="resultado" role="status"></div>':''}
 <ul id="grade" class="galeria">${cards}</ul></section>`
}
function listar(){
 const campo=id('busca'),termos=simplificar(campo.value).split(/\s+/);
 const op=ordem.filter(p=>termos.every(term=>simplificar(nomes[p]).includes(term)));
 for(const p of ordem)id(p).parentElement.hidden=!op.includes(p);
 id('limpa').hidden=campo.value==='';

 id('resultado').textContent=op.length?'':t.ninguem;
 if(op.length)dizer(op.length+' '+(op.length===1?t.pessoa:t.pessoas));
 return op
}
function limparBusca(){id('busca').value='';listar();foco('busca')}
function ligarBusca(){
 if(!id('busca'))return;
 id('busca').closest('.pesquisa').addEventListener('click',ev=>{
   if(!ev.target.closest('button,input'))id('busca').focus()
 });
 id('busca').addEventListener('input',listar);
 id('busca').addEventListener('keydown',e=>{
  if(e.isComposing)return;
  if(e.key==='Escape'){e.preventDefault();limparBusca();return}
  const op=[...document.querySelectorAll('.profissional:not([hidden]) button:enabled')];
  if(e.key==='Enter'&&op.length===1){e.preventDefault();op[0].click()}
  if(e.key==='ArrowDown'&&op.length){e.preventDefault();op[0].focus()}
 })
}
function topo(v){
 let vaga='';
 if(offline)vaga=btn('tentar',t.tentar,'principal');
 else if(!v)vaga='<p id="vazio" role="status">'+t.vazio+'</p>';
 else{
  const quando=curto(v.d)+', '+relogio(v.m)+(v.p?' · '+nomes[v.p]:'');
  const inteiro=`<span class="inteiro"><strong>${t.proximo}</strong><span>${quando}</span></span>`;
  const curtoDia=v.d===ag.now.dia?t.hoje:data(v.d,{day:'2-digit',month:'2-digit'});
  const resumo=`<span class="compacto" aria-hidden="true"><span>${curtoDia}</span><b>${relogio(v.m)}</b></span>`;
  vaga=btn('proximo',inteiro+(coletiva?resumo:''),'principal','data-slot="'+chave(v)+'" '+rotulo(t.proximo+' · '+quando))
 }
 const linha=coletiva?`<div class="dupla">${vaga}${seletor()}</div>`:vaga;
 return `<section class="cab">${offline?'<p role="alert">'+t.offline+'</p>':''}${linha}${filtros()}${noticia&&noticia!==t.todos&&noticia!==t.diaMudou?'<p class="aviso" id="aviso" tabindex="-1">'+noticia+'</p>':''}</section>`
}
const chave=v=>v?[v.d,v.m,v.p||'',v.ofertas.map(o=>[o.p,o.fim,...o.op.map(s=>s.idx)].join('.')).sort().join(',')].join('|'):'';
function titulo(icon,label,ref){return `<h2 tabindex="-1" id="${ref}">${ic(icon)}<span>${label}</span></h2>`}
function agenda({dias,horas}){
 const q=query, i=dias.indexOf(q.d),start=i<9?0:Math.min(i,dias.length-9);
 const grupo=dias.slice(start,start+9),a=grupo[0],b=grupo.at(-1);
 const stamp=a.slice(0,7)===b.slice(0,7)?nomeMes(a):cap(data(a,{month:'short'}))+' / '+data(b,{month:'short',year:'numeric'});
 const botoes=grupo.map(d=>btn('d-'+d,`<span>${diaSemana(d)}</span> <b>${d.slice(-2)}</b>`,'dia',rotulo(longo(d))+press(q.d===d))).join('');
 const blocos=t.partes.map((txt,k)=>{
  const vagas=horas.filter(m=>periodo(m)===k);
  const titulo=`<h3 id="periodo-${k}">${ic(['aurora','sol','lua'][k])}${txt}</h3>`;
  if(!vagas.length)return `<div class="faixa sem">${titulo}<span>${t.sem}</span></div>`;
  const opcoes=vagas.map(m=>btn('h-'+m,relogio(m),'hora',press(q.m===m))).join('');
  return `<div class="faixa">${titulo}<div class="horas" role="group" aria-labelledby="periodo-${k}">${opcoes}</div></div>`
 }).join('');
 return `<section class="agenda folha" aria-labelledby="dia">
 <div class="linha">${titulo('data',t.data,'dia')}<span>${stamp}</span></div>
 ${noticia===t.diaMudou?'<p class="aviso" id="aviso" tabindex="-1">'+t.diaMudou+'</p>':''}
 <div class="datas" role="group"  aria-labelledby="dia">${botoes}</div>
 <div class="par">${btn('mais',ic('data')+'<span>'+t.datas+'</span>','sec','aria-haspopup="dialog"')}${btn('reset',ic('voltar')+'<span>'+t.reset+'</span>','sec')}</div>
 <section class="disponiveis" aria-labelledby="horas">
 <div class="linha horaTop">${titulo('tempo',t.hora,'horas')}<span>${curto(q.d)}</span></div>
 <a class="salto" href="#servicos">${t.pular}</a>
 <div class="periodos">${blocos}</div>
 <small class="fuso">${fuso()}</small>
 </section>
 </section>`
}
function servicos({lista,base}){
 const q=query;
 const itens=lista.map(s=>{
  const tempos=Array.from(new Set(base.filter(v=>v.op.includes(s)).map(v=>s[v.p]))).sort((a,b)=>a-b);
  let dur=tempos.join('–')+' min';
  return btn('s-'+s.idx,(s.foto?img(s.foto):'<span class="ilustracao">'+ic('tesoura')+'</span>')+`<span><strong>${nome(s)}</strong><small>${dur}</small></span><b>${valor(s)}</b>${ic(q.s===s?'ok':'avanca')}`,'servico',press(q.s===s))
 }).join('');
 return `<section class="servicos folha" aria-labelledby="servicos">
 ${muitos&&q.p?'<div class="voltarEquipe">'+btn('trocar',ic('perfil')+'<span>'+nomes[q.p]+'</span>'+ic('down'),'sec',rotulo(t.tituloEquipe+' · '+nomes[q.p]))+'</div>':''}
 <div class="linha">${titulo('tesoura',q.m!==null?t.filtro+' '+relogio(q.m):t.servicos,'servicos')}</div>
 ${q.m!==null?'<div class="horaAtiva"><strong>'+(nomes[q.p]||t.equipe)+' · '+curto(q.d)+'</strong>'+btn('remover',ic('x')+t.tirar,'sec')+'</div>':noticia===t.todos?'<p class="tirado" id="aviso">'+t.todos+'</p>':''}<div class="lista">${itens}</div></section>`
}
function resumo({base}){
 const q=query;if(q.m===null||!q.s)return '';
 if(!q.p){
  const aptos=compativeis();
  return `<section class="final aptos" id="revisao" tabindex="-1"><strong>${t.aQuem}</strong><div class="opcoes">${aptos.map(p=>btn('com-'+p,'<span class="mini">'+retrato(p)+'</span><span>'+nomes[p]+'</span>'+ic('avanca'),'pessoa')).join('')}</div></section>`

 }
 return `<section class="final" id="revisao" tabindex="-1"><div><strong>${nome(q.s)} · ${nomes[q.p]}</strong><br><small>${curto(q.d)}, ${relogio(q.m)} · ${q.s[q.p]} min · ${valor(q.s)}</small></div>${btn('rever',t.revisar+ic('seta'),'principal')}</section>`
}
function dizer(msg){
 let el=id('speak');el.textContent='';requestAnimationFrame(()=>{if(!sinal.aborted)el.textContent=msg})
}
function limitesDaTela(){
 const css=getComputedStyle(root);
 const topo=parseFloat(css.scrollPaddingTop)||0;
 const base=innerHeight-(parseFloat(css.scrollPaddingBottom)||0);
 return {topo,base}
}
function foco(key,alinhar=false){
 let el=id(key);if(!el)return;
 el.focus({preventScroll:true});
 if(el.closest('.miolo')){
   el.scrollIntoView({block:'nearest',behavior:'instant'});
   return
 }
 const r=el.getBoundingClientRect(),{topo,base}=limitesDaTela();
 if(key==='dia'&&r.y>topo+(base-topo)*.4)alinhar=true;
 if(alinhar||r.y<topo+9||r.bottom>base-9)el.scrollIntoView({block:alinhar?'start':'nearest',behavior:'instant'});
}
// O recorte é CSS. Só os controles somem um pouco antes de atingir a margem,
// para que não sobrem pedaços dos ícones nem botões invisíveis ao toque.
let barraDaFoto,quadro=0;
function ajustarBarra(){
 const barra=barraDaFoto;
 if(!barra||sinal.aborted)return;
 const fim=barra.parentElement.getBoundingClientRect().bottom;
 if(fim<=0&&barra.style.opacity==='0')return;
 const css=getComputedStyle(barra);
 const folga=fim-parseFloat(css.marginBottom)-barra.offsetHeight-parseFloat(css.top);
 const visibilidade=Math.max(0,Math.min(1,(folga+4)/22));
 const nivel=String(visibilidade);
 if(barra.style.opacity!==nivel){
  barra.style.opacity=nivel;
  barra.style.pointerEvents=visibilidade<.35?'none':'';
 }
}
function agendarBarra(){
 if(!quadro)quadro=requestAnimationFrame(()=>{quadro=0;ajustarBarra()})
}
window.addEventListener('scroll',agendarBarra,{passive:true,signal:sinal});
window.addEventListener('resize',agendarBarra,{passive:true,signal:sinal});
window.visualViewport?.addEventListener('resize',agendarBarra,{passive:true,signal:sinal});
page.addEventListener('focusin',ev=>{
 if(barraDaFoto?.contains(ev.target)&&ev.target.matches(':focus-visible')&&Number(barraDaFoto.style.opacity)<1){
  barraDaFoto.parentElement.scrollIntoView({block:'start',behavior:'instant'});
  ajustarBarra()
 }
},{signal:sinal});
function mostrar(key='',salto=false){
 const model=ajustar();selecionado=model;
 root.lang=lng;root.dataset.visual=visual;root.dataset.tema=dark?'escuro':'claro';
 const corpo=offline||!model.dias.length?'':'<div class="escolhas">'+servicos(model)+'</div>'+agenda(model)+resumo(model);
 page.innerHTML=(loja.aviso?'<p class="ensaio">'+local(loja.aviso)+'</p>':'')+'<div class="conteudo">'+cabeca()+'<main class="painel">'+topo(model.agora)+corpo+'</main></div><div class="simulacao">'+t.demo+btn('exemplos',t.teste,'','aria-haspopup="dialog"')+'</div>'+rodape();
 barraDaFoto=page.querySelector('.barra');
 ligarBusca();
 if(key)foco(id(key)?key:(offline?'tentar':model.agora?'proximo':'expediente'),salto);
 ajustarBarra();
}
function mesHtml(){
 const dias=selecionado.dias.filter(d=>d.startsWith(mesAberto.slice(0,7)));
 const primeiro=mes(ag.now.dia,0),ultimo=mes(ag.ultimo,0);
 const diaFoco=dias.includes(query.d)?query.d:dias[0];
 const caps=Array.from({length:7},(_,i)=>'<span>'+diaSemana(soma('2026-12-13',i)).slice(0,2)+'</span>').join('');
 let inicio=utc(mesAberto).getUTCDay();
 let botoes='<i></i>'.repeat(inicio);
 for(let d=mesAberto;d<mes(mesAberto,1);d=soma(d,1)){
   if(!dias.includes(d)){botoes+='<span class="indisponivel">'+Number(d.slice(-2))+'</span>';continue}
   botoes+=btn('cal-'+d,'<span>'+Number(d.slice(-2))+'</span><span class="longo">'+data(d,{weekday:'long',day:'numeric',month:'long'})+'</span>','calDia',rotulo(longo(d))+press(query.d===d)+' tabindex="'+(d===diaFoco?'0':'-1')+'"')
 }
 return `<div class="mes">${btn('anterior',ic('prev'),'soIcone',rotulo(t.anterior)+(primeiro===mesAberto?' disabled':''))}<h3 id="mesAtual" tabindex="-1" aria-live="polite">${nomeMes(mesAberto)}</h3>${btn('seguinte',ic('avanca'),'soIcone',rotulo(t.seguinte)+(ultimo===mesAberto?' disabled':''))}</div><div class="semana" aria-hidden="true">${caps}</div><div class="cal">${dias.length?botoes:'<p>'+t.vazio+'</p>'}</div>`
}
function abrir(tipo,focar=''){
 if(!modal.open)origem=tipo;
 popup=tipo;
 let capitulo='',conteudo='',quem='fechar';
 if(tipo==='exemplos'){
  capitulo=t.teste;
  conteudo='<small>'+t.avisoTeste+'</small>'+exemplos.map((item,i)=>{
   const n=item.perfis.length;
   return btn('exemplo-'+i,n+' '+(n===1?t.pessoa:t.pessoas)+(loja===item?ic('ok'):''),'lingua',press(loja===item))
  }).join('');
  quem='exemplo-'+exemplos.indexOf(loja)
 }
 if(tipo==='idioma'){
  capitulo=t.idioma;quem='lng-'+lng;
  conteudo=Object.entries(idiomas).map(([cod,n])=>btn('lng-'+cod,'<span lang="'+cod+'">'+n+'</span>'+(lng===cod?ic('ok'):''),'lingua',press(lng===cod))).join('')
 }
 if(tipo==='instagram'||tipo==='mapa'){
  capitulo=tipo==='mapa'?t.endereco:'Instagram';
  conteudo='<p>'+(tipo==='mapa'?loja.endereco:loja.social)+'</p><small>'+t.somente+'</small>'
 }
 if(tipo==='mais'){
   capitulo=t.datas;conteudo=mesHtml();quem='cal-'+query.d
 }
 if(tipo==='rever'||tipo==='fim'){
  const q=query;capitulo=tipo==='rever'?t.resumo:t.feito;
  conteudo=`<div class="detalhes"><b>${loja.nome} · ${nomes[q.p]}</b><span>${nome(q.s)} · ${q.s[q.p]} min</span><span>${longo(q.d)}, ${relogio(q.m)}</span><strong>${valor(q.s)}</strong></div><small>${t.demo}</small>`+(tipo==='rever'?btn('simular',t.simular,'principal')+btn('voltar',t.voltar):btn('novo',t.novo,'principal'));
  quem='caption'
 }
 modal.innerHTML=`<header><h2 tabindex="-1" id="caption">${capitulo}</h2>${btn('fechar',ic('x'),'soIcone',rotulo(t.fechar))}</header><div class="miolo">${conteudo}</div>`;
 if(!modal.open)modal.showModal();
 const alvo=focar||quem;
 foco(id(alvo)&&!id(alvo).disabled?alvo:'mesAtual')
}
function fechar(retorna=true){
 if(!modal.open)return;modal.close();popup='';modal.innerHTML='';
 if(confirmado){limpar();mostrar('proximo');return}
 if(retorna)foco(origem)
}
function esconde(){
 expandido=false;
 id('expediente').setAttribute('aria-expanded','false');id('funcionamento').hidden=true;
 foco('expediente')
}
function sequencia(item){
 const q=query;
 if(q.s&&q.m!==null)return 'revisao';
 if(q.m!==null)return 'servicos';
 return item
}
function tratar(key,el){
 let q=query;
 if(key==='alternar'){alternar();return}
 if(key==='exemplos'){abrir(key);return}
 if(key.startsWith('exemplo-')){
  const i=Number(key.slice(8));
  if(exemplos[i]===loja){fechar();return}
  demonstrar(i,lng,dark);return
 }
 if(key==='limpa'){limparBusca();return}
 if(key==='trocar'){foco('tituloEquipe',true);return}
 if(key==='irServicos'){foco('servicos',true);return}
 if(key==='tema'){dark=!dark;mostrar('tema');return}
 if(key==='expediente'){
  if(expandido){esconde();return}
  expandido=true;id('expediente').setAttribute('aria-expanded','true');id('funcionamento').hidden=false;
  foco('expediente');let r=id('funcionamento').getBoundingClientRect();
  if(r.bottom>limitesDaTela().base-8)id('expediente').scrollIntoView({block:'start'});
  return
 }
 if(['idioma','mapa','instagram','mais'].includes(key)){
   if(key==='mais')mesAberto=mes(q.d,0);
   abrir(key);return
 }
 if(key==='fechar'||key==='voltar'||key==='novo'){fechar();return}
 if(key.startsWith('lng-')){
   lng=key.slice(4);t=traducoes[lng.slice(0,2)];noticia='';fechar(false);mostrar('idioma');return
 }
 if(key==='anterior'||key==='seguinte'){
   mesAberto=mes(mesAberto,key==='anterior'?-1:1);abrir('mais',key);dizer(nomeMes(mesAberto));return
 }
 if(key==='reset'){atualizar();limpar();mostrar('servicos',true);dizer(t.agenda);return}
 if(key==='tentar'){offline=!navigator.onLine;atualizar();mostrar('proximo');return}
 if(offline)return;
 atualizar();noticia='';
 const antigo=q.m;
 let alvo=key,msg=t.agenda,saltar=false;
 if(key==='proximo'){
  const nova=ag.primeira(q.p,q.s);
  if(!nova||chave(nova)!==el.dataset.slot){
   noticia=t.troca;ajustar();mostrar('aviso');dizer(noticia);return
  }
  q.p=nova.p;q.d=nova.d;q.m=nova.m;q.diaEscolhido=true;
  alvo=sequencia('servicos');saltar=innerWidth<740;msg=(q.p?nomes[q.p]+', ':'')+curto(q.d)+' '+relogio(q.m)+'. '+(q.s?t.resumo:t.definir)
 }else if(pessoas.includes(key)||key==='todos'||key.startsWith('com-')){
  if(fixo)return;
  q.p=key==='todos'?null:key.replace('com-','');

  if(key.startsWith('com-'))alvo='revisao';else if(key==='todos')alvo='tituloEquipe';
  else if(muitos&&q.d){alvo=sequencia(q.s?'dia':'trocar');saltar=true}
 }else if(key.startsWith('d-')||key.startsWith('cal-')){
   const viaMes=key.startsWith('cal-'),d=key.slice(viaMes?4:2);
   if(viaMes)fechar(false);
   if(d!==q.d){q.d=d;q.m=null}
   q.diaEscolhido=true;
   alvo=viaMes?'horas':key;msg=longo(d)+'. '+t.novaData
 }else if(key.startsWith('h-')||key==='remover'){
   const m=key==='remover'?null:Number(key.slice(2));
   q.m=m===antigo?null:m;
   if(q.m!==null)q.diaEscolhido=true;
   if(q.m===null){alvo=key==='remover'?'servicos':key;msg=t.todos}
   else{alvo=sequencia(key);msg=t.livre+' · '+relogio(q.m)+'. '+(q.s?t.resumo:t.definir);saltar=innerWidth<1000}
 }else if(key.startsWith('s-')){
   const s=catalogo[Number(key.slice(2))];
   q.s=s===q.s?null:s;
   if(q.s&&q.m!==null)alvo='revisao';
   else if(q.s){
    alvo='dia';
    saltar=innerWidth<740||(innerWidth>=1000&&innerWidth<1090)
   }
   msg=q.s?nome(q.s)+'. '+t.novaData:t.agenda
 }else if(key==='rever'||key==='simular'){
   if(!q.p||!q.s||q.m===null||!ag.vagas(q.d,q.p,q.s).some(v=>v.m===q.m)){
     fechar(false);q.m=null;noticia=t.perdeu;mostrar('aviso');dizer(noticia);return
   }
   confirmado=key==='simular';abrir(confirmado?'fim':'rever');return
 }else return;
 const v=ajustar();
 if(noticia&&!(alvo==='dia'&&noticia===t.diaMudou)){alvo='aviso';saltar=true}
 if(!noticia&&q.m!==null&&q.s&&!q.p){
  const total=new Set(v.base.filter(o=>o.op.includes(q.s)).map(o=>o.p)).size;
  msg=t.aQuem+' '+total+' '+(total===1?t.pessoa:t.pessoas)
 }
 if(!noticia&&q.m!==null&&!q.s)msg+= '. '+v.lista.map(nome).join(', ');
 if(!noticia&&v.agora&&(pessoas.includes(key)||key==='todos'))msg+=' '+t.proximo+' · '+curto(v.agora.d)+', '+relogio(v.agora.m)+(v.agora.p?' · '+nomes[v.agora.p]:'');
 if(key==='remover')noticia=t.todos;
 if(alvo==='dia'&&q.s&&q.d)msg=nome(q.s)+'. '+longo(q.d)+'. '+t.novaData;
 mostrar(alvo,saltar);dizer(noticia||msg)
}
function repeticao(ev){
 const b=ev.target.closest('button');
 return ultClique&&ev.timeStamp-ultClique.t<405&&Math.hypot(ultClique.x-ev.clientX,ultClique.y-ev.clientY)<14&&ultClique.key!==b?.id
}
document.addEventListener('pointerdown',e=>{if(repeticao(e))e.preventDefault()},{capture:true,signal:sinal});
document.addEventListener('click',e=>{
 if(e.target.closest('.salto')){e.preventDefault();foco('servicos',true);return}
 const b=e.target.closest('button');if(!b||b.disabled)return;
 if(e.detail&&repeticao(e))return;
 ultClique=e.detail?{x:e.clientX,y:e.clientY,key:b.id,t:e.timeStamp}:null;
 tratar(b.id,b)
},{signal:sinal});
modal.addEventListener('cancel',e=>{e.preventDefault();fechar()},{signal:sinal});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!modal.open&&expandido){e.preventDefault();esconde();return}
 if(popup!=='mais'||!e.target.id.startsWith('cal-'))return;
 let prev=e.target.id.slice(4);
 const delta={ArrowRight:1,ArrowLeft:-1,ArrowDown:7,ArrowUp:-7}[e.key];
 if(!delta&&!['Home','End'].includes(e.key))return;
 e.preventDefault();
 const op=selecionado.dias,mesmo=op.filter(d=>d.slice(0,7)===prev.slice(0,7));
 let mudar=delta&&getComputedStyle(document.querySelector('.semana')).display==='none'?Math.sign(delta):delta;
 const proxima=e.key==='Home'?mesmo[0]:e.key==='End'?mesmo.at(-1):delta>0?op.find(d=>d>=soma(prev,mudar)):op.findLast(d=>d<=soma(prev,mudar));
 if(proxima){
   mesAberto=mes(proxima,0);abrir('mais','cal-'+proxima);
   modal.querySelectorAll('.calDia').forEach(btn=>btn.tabIndex=btn.id==='cal-'+proxima?0:-1)
 }
},{signal:sinal});
window.addEventListener('offline',()=>{if(confirmado)return;fechar(false);offline=true;noticia='';mostrar('tentar')},{signal:sinal});
limpar();mostrar();
if(coletiva)guiarVisualizacao(loja.id,sinal)
})();
