(()=>{
'use strict';
const id=k=>document.getElementById(k), root=document.documentElement, page=id('page'), modal=id('overlay');
const usuarioInstagram=(loja.social||'').trim().replace(/^@/,'');
const perfilInstagram=/^[a-z0-9_](?:[a-z0-9_.]{0,28}[a-z0-9_])?$/i.test(usuarioInstagram)&&!usuarioInstagram.includes('..')
 ?'https://www.instagram.com/'+usuarioInstagram+'/':'';
const solicitado=new URLSearchParams(location.search).get('profissional');
const exclusivo=loja===externa&&profissionais.has(solicitado)?solicitado:null;
const fixo=exclusivo||(pessoas.length===1?pessoas[0]:null);
document.body.dataset.link=exclusivo||'loja';
const zero=location.hash==='#sem-vagas';
let offline=location.hash==='#sem-rede',dark=temaInicial;
let lng=linguaInicial,t=traducoes[lng.slice(0,2)],ag=criarAgenda(momento(),zero),query,noticia='',expandido=false;
let popup='',origem='',mesAberto,selecionado,ultClique,confirmado=false;
let visual='grade';
const coletiva=!fixo&&pessoas.length>1;
const local=valores=>valores[lng.startsWith('en')?1:lng.startsWith('es')?2:0];
const fuso=()=>t.zona+loja.cidade;
document.title=(exclusivo?nomes[fixo]+' · ':'')+loja.nome+' · Aurset';
root.style.setProperty('--amarelo',loja.cor);
root.dataset.marca=loja.id;
// A tipografia do nome acompanha a loja ativa, inclusive ao trocar de exemplo.
const familiaMarca=loja.custom_font_name||loja.font_family;
root.style.setProperty('--fonte-marca',familiaMarca?'"'+CSS.escape(familiaMarca)+'",Instrument,sans-serif':'Instrument,sans-serif');
root.style.setProperty('--peso-marca',String(loja.header_font_weight||700));
root.style.setProperty('--estilo-marca',loja.header_font_style==='italic'?'italic':'normal');

const icones={
 etiqueta:'<path d="M3 4h9l9 9-8 8-10-10Z"/><circle cx="8" cy="8.5" r="1.2"/>',
 duracao:'<path d="M6 3h12M6 21h12M7 3v3c0 3 2 4 5 6 3 2 5 3 5 6v3M17 3v3c0 3-2 4-5 6-3 2-5 3-5 6v3"/>',
 visualizacao:'<rect/><rect/><rect/><rect/><path d="M3 12h.02" stroke-width="3"/><path d="M8 12H21"/>',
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
function nomeNaCapa(nome){
 const partes=nome.trim().split(/\s+/);
 const ultimo=partes.length>1?partes[partes.length-1]:'';
 return partes[0]+(ultimo?' '+Array.from(ultimo)[0].toLocaleUpperCase('pt-BR')+'.':'')
}
function assinaturaProfissional(nome){
 const simbolo=loja.simbolo&&photos[loja.simbolo]?img(loja.simbolo):'';
 const marca=loja.logotipo&&photos[loja.logotipo]?`<img class="marcaTexto" src="${photos[loja.logotipo]}" alt="${loja.nome}">`:loja.nome;
 return `<h1 class="nomeExclusivo"><small>${simbolo}${marca}</small><b>${nomeNaCapa(nome)}</b></h1>`
}
function cabeca(){
 const nomeTopo=fixo?nomes[fixo]:'',st=status(),dow=utc(ag.now.dia).getUTCDay();
 const horaPainel=loja.expediente.map(({dias,intervalo,rotulo})=>`<div><span>${local(rotulo)}${dias.includes(dow)?' · '+t.hoje:''}</span><b>${intervalo?intervalo.map(relogio).join(' – '):t.encerrado}</b></div>`).join('');
 const social=perfilInstagram?btn('instagram',ic('insta'),'livre',rotulo('Instagram · '+loja.nome)):'';
 const assinatura=loja.logotipo?`<h1><span>${img(loja.simbolo)}</span><img alt="${loja.nome}" src="${photos[loja.logotipo]}"></h1>`:`<h1 class="tipografica">${loja.nome}</h1>`;
 const titulo=nomeTopo&&!exclusivo?'<strong><span class="solo">'+retrato(fixo)+'</span>'+nomeTopo+'</strong>':'';
 return `<header class="marca">
 <div class="foto"><div class="imagem">${exclusivo?retrato(fixo):loja.capa?img(loja.capa):''}</div>
 <div class="barra">${social}${btn('tema',ic(dark?'sol':'lua'),'livre',rotulo(dark?t.claro:t.escuro))}</div>
 ${exclusivo?assinaturaProfissional(nomeTopo):assinatura}</div>
 <p class="lema">${local(loja.lema)}</p>
 ${btn('expediente',titulo+'<span>'+st+'</span>'+ic('down'),'turno'+(titulo?'':' reduzido'),'aria-expanded="'+expandido+'" aria-controls="funcionamento" '+rotulo((nomeTopo?nomeTopo+' · ':'')+st+'. '+t.expediente))}
 <div class="dobra" ${expandido?'':'inert'}><div><section id="funcionamento"><h2>${t.expediente}</h2>${horaPainel}<small>${fuso()}</small></section></div></div>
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
 return `<span class="indicio" aria-hidden="true">${t.trocaVista[v]}</span><span class="glifo" aria-hidden="true">${ic('visualizacao')}</span>`
}
function seletor(){
 if(!coletiva)return '';
 const para=destino(),legenda=t.trocaVista[para];
 return btn('alternar',conteudoModo(),'modo',rotulo(legenda)+` title="${legenda}" data-destino="${para}" aria-controls="grade"`)
}
// Usar os próprios elementos, mantendo o recorte das fotos e a identidade de cada pessoa.
let trocaEquipe=[];
function concluirTroca(){
 for(const animacao of trocaEquipe)animacao.cancel();
 trocaEquipe=[];
 id('grade')?.classList.remove('reorganizando')
}
sinal.addEventListener('abort',concluirTroca,{once:true});
window.addEventListener('resize',concluirTroca,{signal:sinal});
function medirEquipe(galeria){
 const base=galeria.getBoundingClientRect(),itens=new Map();
 for(const el of galeria.querySelectorAll('.profissional:not([hidden]) > :is(.retrato,.escolher)')){
  const r=el.getBoundingClientRect(),css=getComputedStyle(el);
  itens.set(el,{left:r.left-base.left+'px',top:r.top-base.top+'px',width:r.width+'px',height:r.height+'px',
   borderRadius:css.borderTopLeftRadius,paddingLeft:css.paddingLeft,paddingRight:css.paddingRight})
 }
 return {altura:base.height+'px',itens}
}
function reorganizar(mudar,animar=movimento()){
 const galeria=id('grade');
 if(!galeria||!animar||!galeria.animate){concluirTroca();mudar();return}
 const antes=medirEquipe(galeria);
 concluirTroca();
 mudar();
 const depois=medirEquipe(galeria);
 if(!depois.itens.size)return;
 const tempo={duration:360,easing:'cubic-bezier(.22,.72,.22,1)',fill:'both'};
 galeria.classList.add('reorganizando');
 const altura=galeria.animate([{height:antes.altura},{height:depois.altura}],tempo);
 trocaEquipe.push(altura);
 for(const [el,fim] of depois.itens){
  const inicio=antes.itens.get(el)||{...fim,opacity:0};
  trocaEquipe.push(el.animate([inicio,{...fim,opacity:1}],tempo))
 }
 altura.onfinish=()=>{if(trocaEquipe[0]===altura)concluirTroca()}
}
function alternar(){
 if(!coletiva)return;
 reorganizar(()=>{visual=destino();root.dataset.visual=visual});
 const botao=id('alternar'),para=destino();
 botao.setAttribute('aria-label',t.trocaVista[para]);botao.title=t.trocaVista[para];
 botao.dataset.destino=para;
 botao.querySelector('.indicio').textContent=t.trocaVista[para];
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
 const limparFiltro=query.p?btn('todos',ic('todos')+'<span>'+t.limparPessoa+'</span>','toda equipeCompleta',rotulo(t.limparPessoa)+(offline?' disabled':'')):'';
 const pulo=muitos&&!offline&&query.d?btn('irServicos',ic('tesoura')+t.verServicos,'toda'):'';
 return `<section class="equipe folha ${muitos?'numerosa':ordem.length>2?'media':''}" id="tituloEquipe" tabindex="-1" aria-label="${t.tituloEquipe}">
 ${muitos?'<div class="barraBusca">'+pesquisa()+pulo+'</div>'+limparFiltro:''}
 ${muitos?'<div id="resultado" role="status"></div>':''}
 <ul id="grade" class="galeria">${cards}</ul>${muitos?'':limparFiltro}</section>`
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
function limparBusca(){id('busca').value='';reorganizar(listar);foco('busca')}
function ligarBusca(){
 if(!id('busca'))return;
 id('busca').closest('.pesquisa').addEventListener('click',ev=>{
   if(!ev.target.closest('button,input'))id('busca').focus()
 });
 id('busca').addEventListener('input',e=>reorganizar(listar,e.isTrusted&&!reduzir.matches));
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
  const legenda=v.habitual?t.habitual:t.proximo;
  const inteiro=`<span class="inteiro"><strong>${legenda}</strong><span>${quando}</span></span>`;
  const curtoDia=v.d===ag.now.dia?t.hoje:data(v.d,{day:'2-digit',month:'2-digit'});
  const resumo=`<span class="compacto" aria-hidden="true"><span>${curtoDia}</span><b>${relogio(v.m)}</b></span>`;
  vaga=btn('proximo',inteiro+(coletiva?resumo:''),'principal','data-slot="'+chave(v)+'" '+rotulo(legenda+' · '+quando))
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
 <div class="diasAgenda"><div class="linha">${titulo('data',t.data,'dia')}<span>${stamp}</span></div>
 ${noticia===t.diaMudou?'<p class="aviso" id="aviso" tabindex="-1">'+t.diaMudou+'</p>':''}
 <div class="datas" role="group"  aria-labelledby="dia">${botoes}</div>
 <div class="par">${btn('mais',ic('data')+'<span>'+t.datas+'</span>','sec','aria-haspopup="dialog"')}${btn('reset',ic('voltar')+'<span>'+t.reset+'</span>','sec')}</div>
 </div><section class="disponiveis" aria-labelledby="horas">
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
function fichaEscolha(completa=false){
 const {s,p,d,m}=query;
 const foto=p?retrato(p):s.foto&&photos[s.foto]?img(s.foto):ic('tesoura');
 const dia=completa?longo(d):diaSemana(d)+', '+data(d,{day:'numeric',month:'short'});
 return `<div class="ficha">
 <div class="fichaTopo">
  <span class="mini" aria-hidden="true">${foto}</span>
  <div class="fichaNome"><strong>${nome(s)}</strong>${p?'<span>'+nomes[p]+'</span>':''}</div>
  <b class="precoEscolha">${ic('etiqueta')}${valor(s)}</b>
 </div>
 <div class="fichaQuando">
  <span>${ic('data')}<time datetime="${d}">${dia}</time></span>
  <b>${ic('tempo')}${relogio(m)}</b>
  ${p?'<span>'+ic('duracao')+s[p]+' min</span>':''}
 </div>
 ${completa?'<div class="fichaLocal">'+ic('pin')+'<span>'+loja.nome+'</span></div>':''}
 </div>`
}
function resumo(){
 const q=query;if(q.m===null||!q.s)return '';
 if(!q.p){
  const aptos=compativeis();
  return `<section class="final aptos" id="revisao" tabindex="-1">${fichaEscolha()}<strong>${t.aQuem}</strong><div class="opcoes">${aptos.map(p=>btn('com-'+p,'<span class="mini">'+retrato(p)+'</span><span>'+nomes[p]+'</span>'+ic('avanca'),'pessoa')).join('')}</div></section>`
 }
 return `<section class="final" id="revisao" tabindex="-1">${fichaEscolha()}${btn('rever',t.revisar+ic('seta'),'principal')}</section>`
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
// Só animar ações da pessoa. Inicialização e restauração de foco ficam imediatas.
const reduzir=matchMedia('(prefers-reduced-motion: reduce)');
let interacao=false;
function movimento(){return interacao&&!reduzir.matches}
function transicao(el,de,ate,ms=220){
 if(!el||!movimento()||!el.animate)return;
 return el.animate([de,ate],{duration:ms,easing:'cubic-bezier(.22,.72,.22,1)'})
}
function surgir(el,y=6){
 transicao(el,{opacity:.45,translate:'0 '+y+'px'},{opacity:1,translate:'0 0'})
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
 if(alinhar||r.y<topo+9||r.bottom>base-9)el.scrollIntoView({block:alinhar?'start':'nearest',behavior:movimento()?'smooth':'instant'});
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
// Uma escolha na agenda não é uma navegação. Manter a capa, os comandos
// e os blocos que não mudaram, mesmo quando a lista de vagas encolhe.
function atualizarPainel(painel,conteudo){
 const modelo=document.createElement('template');
 modelo.innerHTML=conteudo;
 const busca=id('busca'),termo=busca?.value;
 for(const classe of ['cab','escolhas','agenda','final']){
  const anterior=painel.querySelector(':scope > .'+classe);
  const nova=modelo.content.querySelector('.'+classe);
  if(!nova){anterior?.remove();continue}
  if(!anterior)painel.append(nova);
  else if(!anterior.isEqualNode(nova))anterior.replaceWith(nova)
 }
 if(busca!==id('busca')){
  ligarBusca();
  if(termo&&id('busca')){id('busca').value=termo;listar()}
 }
}
function mostrar(key='',salto=false,referencia=null){
 concluirTroca();
 const model=ajustar();selecionado=model;
 root.lang=lng;root.dataset.visual=visual;root.dataset.tema=dark?'escuro':'claro';
 const corpo=offline||!model.dias.length?'':'<div class="escolhas">'+servicos(model)+'</div>'+agenda(model)+resumo();
 if(referencia){
  const {id:chave,top}=referencia;
  atualizarPainel(page.querySelector('.painel'),topo(model.agora)+corpo);
  const ancora=id(chave);
  if(ancora){
   const deslocamento=ancora.getBoundingClientRect().top-top;
   if(Math.abs(deslocamento)>.5)window.scrollBy({top:deslocamento,behavior:'instant'})
  }
 }else{
   page.innerHTML=(loja.aviso?'<p class="ensaio">'+local(loja.aviso)+'</p>':'')+'<div class="conteudo">'+cabeca()+'<main class="painel">'+topo(model.agora)+corpo+'</main></div><div class="simulacao">'+t.demo+(exclusivo?'':btn('exemplos',t.teste,'','aria-haspopup="dialog"'))+'</div>'+rodape();
   barraDaFoto=page.querySelector('.barra');
   ligarBusca();
   if(key)foco(id(key)?key:(offline?'tentar':model.agora?'proximo':'expediente'),salto);
 }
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
  conteudo=tipo==='mapa'?'<p>'+loja.endereco+'</p><small>'+t.somente+'</small>':
   `<p>@${usuarioInstagram}</p><a class="seguirInstagram principal" href="${perfilInstagram}" target="_blank" rel="noopener noreferrer">${ic('insta')}<span>${t.seguirInstagram}</span>${ic('seta')}</a>`
 }
 if(tipo==='mais'){
   capitulo=t.datas;conteudo=mesHtml();quem='cal-'+query.d
 }
 if(tipo==='rever'||tipo==='fim'){
  capitulo=tipo==='rever'?t.resumo:t.feito;
  conteudo=`${fichaEscolha(true)}<small>${t.demo}</small>`+(tipo==='rever'?btn('simular',t.simular,'principal')+btn('voltar',t.voltar):btn('novo',t.novo,'principal'));
  quem='caption'
 }
 modal.innerHTML=`<header><h2 tabindex="-1" id="caption">${capitulo}</h2>${btn('fechar',ic('x'),'soIcone',rotulo(t.fechar))}</header><div class="miolo">${conteudo}</div>`;
 if(!modal.open){
  modal.showModal();
  transicao(modal,{opacity:0,transform:'translateY(14px) scale(.985)'},{opacity:1,transform:'none'},240)
 }else if(!focar||['anterior','seguinte'].includes(focar))surgir(modal.querySelector('.miolo'),4);
 const alvo=focar||quem;
 foco(id(alvo)&&!id(alvo).disabled?alvo:'mesAtual')
}
let saida;
function dispensar(){
 if(saida||!modal.open)return;
 saida=transicao(modal,{opacity:1,transform:'none'},{opacity:0,transform:'translateY(10px) scale(.99)'},155);
 if(!saida){fechar();return}
 modal.classList.add('saindo');
 saida.onfinish=()=>fechar()
}
function interromperSaida(){
 if(saida)saida.cancel();
 saida=null;modal.classList.remove('saindo')
}
sinal.addEventListener('abort',interromperSaida,{once:true});
function fechar(retorna=true){
 interromperSaida();
 if(!modal.open)return;modal.close();popup='';modal.innerHTML='';
 if(confirmado){limpar();mostrar('proximo');return}
 if(retorna)foco(origem)
}
function esconde(){
 expandido=false;
 id('expediente').setAttribute('aria-expanded','false');id('funcionamento').closest('.dobra').inert=true;
 foco('expediente')
}
function sequencia(item){
 const q=query;
 if(q.s&&q.m!==null)return 'revisao';
 if(q.m!==null)return 'servicos';
 return item
}
// Guiar sem trocar de página. Uma nova interação interrompe o movimento.
let quadroEtapa=0,realce=null,fimRealce=0;
function pararGuia(){
 cancelAnimationFrame(quadroEtapa);
 clearTimeout(fimRealce);
 realce?.removeAttribute('data-proxima');
 realce=null
}
for(const evento of ['pointerdown','touchstart','wheel','keydown','click']){
 document.addEventListener(evento,pararGuia,{capture:true,passive:true,signal:sinal})
}
sinal.addEventListener('abort',pararGuia,{once:true});
function guiarEtapa(chave){
 const bloco=chave==='dia'?page.querySelector('.diasAgenda'):
  chave==='horas'?page.querySelector('.disponiveis'):
  chave==='servicos'?page.querySelector('.servicos'):id(chave);
 if(!bloco)return;
 // Medir a posição natural da coluna quando os serviços estão fixos na tela.
 const coluna=bloco.closest('.escolhas');
 const fixa=coluna&&getComputedStyle(coluna).position==='sticky';
 const inicio=scrollY;
 if(fixa)coluna.style.position='static';
 const ret=bloco.getBoundingClientRect();
 if(fixa)coluna.style.removeProperty('position');
 const {topo,base}=limitesDaTela();
 const altura=base-topo;
 // Centralizar o quadro inteiro. Se não couber, preservar o título e o início da lista.
 const margem=ret.height<=altura?(altura-ret.height)/2:16;
 const destino=Math.max(0,Math.min(root.scrollHeight-innerHeight,inicio+ret.top-topo-margem));
 const distancia=destino-inicio;
 const duracao=reduzir.matches?0:Math.min(620,260+Math.abs(distancia)*.38);
 function destacar(){
  realce=bloco;
  bloco.setAttribute('data-proxima','');
  fimRealce=setTimeout(pararGuia,1200)
 }
 if(Math.abs(distancia)<2){destacar();return}
 let comeco;
 function mover(tempo){
  if(!bloco.isConnected||modal.open)return;
  comeco??=tempo;
  const p=duracao&&!reduzir.matches?Math.min(1,(tempo-comeco)/duracao):1;
  window.scrollTo({top:inicio+distancia*p*p*(3-2*p),behavior:'instant'});
  if(p<1)quadroEtapa=requestAnimationFrame(mover);
  else destacar()
 }
 quadroEtapa=requestAnimationFrame(mover)
}
function proximaEtapa(key,q){
 if(key==='todos'||key==='remover'||(key.startsWith('s-')&&!q.s)||(key.startsWith('h-')&&q.m===null))return;
 if(q.s&&q.m!==null)return 'revisao';
 if(key.startsWith('d-')||key.startsWith('cal-'))return 'horas';
 if(!q.s)return 'servicos';
 return q.diaEscolhido?'horas':'dia'
}
function tratar(key,el,porToque=false){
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
 if(key==='tema'){
  dark=!dark;root.dataset.tema=dark?'escuro':'claro';
  el.setAttribute('aria-label',dark?t.claro:t.escuro);
  el.innerHTML=ic(dark?'sol':'lua');
  transicao(id('tema').querySelector('svg'),{opacity:.3,rotate:'-45deg'},{opacity:1,rotate:'0deg'});return
 }
 if(key==='expediente'){
  if(expandido){esconde();return}
  expandido=true;id('expediente').setAttribute('aria-expanded','true');id('funcionamento').closest('.dobra').inert=false;
  const botao=id('expediente'),painel=id('funcionamento');
  botao.focus({preventScroll:true});
  const suave=movimento();
  const revelar=()=>{
   if(expandido&&painel.isConnected&&painel.getBoundingClientRect().bottom>limitesDaTela().base-8)
    botao.scrollIntoView({block:'start',behavior:suave?'smooth':'instant'})
  };
  const dobra=painel.closest('.dobra');
  void dobra.offsetHeight;
  const animacao=dobra.getAnimations?.().find(a=>a.transitionProperty==='grid-template-rows');
  if(animacao)animacao.finished.then(revelar,()=>{});else revelar();
  return
 }
 if(['idioma','mapa','instagram','mais'].includes(key)){
   if(key==='mais')mesAberto=mes(q.d,0);
   abrir(key);return
 }
 if(key==='fechar'||key==='voltar'||key==='novo'){dispensar();return}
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
 // Quando o botão some, usar como referência a seção que continua na tela.
 const referencia=key==='todos'?id('grade'):key.startsWith('com-')?id('revisao'):
  key==='remover'?id('servicos'):el.matches('#proximo,.escolher,.servico,.dia,.hora')?el:null;
 const posicao=(porToque||key==='proximo')&&referencia?{id:referencia.id,top:referencia.getBoundingClientRect().top}:null;
 let alvo=key,msg=t.agenda,saltar=false;
 if(key==='proximo'){
  const nova=ag.primeira(q.p,q.s);
  if(!nova||chave(nova)!==el.dataset.slot){
   noticia=t.troca;ajustar();mostrar('',false,posicao);foco('aviso');dizer(noticia);return
  }
  q.p=nova.p;q.d=nova.d;q.m=nova.m;q.diaEscolhido=true;
  alvo=sequencia('servicos');saltar=innerWidth<740;msg=(q.p?nomes[q.p]+', ':'')+curto(q.d)+' '+relogio(q.m)+'. '+(q.s?t.resumo:t.definir)
 }else if(pessoas.includes(key)||key==='todos'||key.startsWith('com-')){
  if(fixo)return;
  if(key===q.p)key='todos';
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
 if(!noticia&&v.agora&&(pessoas.includes(key)||key==='todos'))msg+=' '+(v.agora.habitual?t.habitual:t.proximo)+' · '+curto(v.agora.d)+', '+relogio(v.agora.m)+(v.agora.p?' · '+nomes[v.agora.p]:'');
 if(key==='remover')noticia=t.todos;
 if(alvo==='dia'&&q.s&&q.d)msg=nome(q.s)+'. '+longo(q.d)+'. '+t.novaData;
 const passo=porToque&&!noticia?proximaEtapa(key,q):null;
 // Atalhos e calendário também usam um único movimento até o destino.
 mostrar(passo?'':alvo,saltar,posicao);
 if(passo)guiarEtapa(passo);
 else if(key==='proximo')foco(alvo,saltar);
 const escolha=id(key);
 if(escolha?.matches('[aria-pressed=true]'))transicao(escolha,{scale:'.97'},{scale:'1'},175);
 if(pessoas.includes(key))surgir(id('todos'),-3);
 if(alvo==='revisao'&&!key.startsWith('com-'))surgir(id('revisao'));
 else if(key.startsWith('d-')||key.startsWith('cal-'))surgir(page.querySelector('.disponiveis'));
 else if(!posicao&&alvo==='dia')surgir(page.querySelector('.datas'),3);
 else if(!posicao&&alvo==='servicos')surgir(page.querySelector('.servicos'),4);
 dizer(noticia||msg)
}
function repeticao(ev){
 const b=ev.target.closest('button');
 return ultClique&&ev.timeStamp-ultClique.t<405&&Math.hypot(ultClique.x-ev.clientX,ultClique.y-ev.clientY)<14&&ultClique.key!==b?.id
}
document.addEventListener('pointerdown',e=>{if(repeticao(e))e.preventDefault()},{capture:true,signal:sinal});
function acao(e,executar){
 interacao=e.isTrusted;
 try{executar()}finally{interacao=false}
}
document.addEventListener('click',e=>acao(e,()=>{
 if(saida)return;
 if(e.target.closest('.salto')){e.preventDefault();foco('servicos',true);return}
 const b=e.target.closest('button');if(!b||b.disabled)return;
 if(e.detail&&repeticao(e))return;
 ultClique=e.detail?{x:e.clientX,y:e.clientY,key:b.id,t:e.timeStamp}:null;
 tratar(b.id,b,e.detail>0||!!e.pointerType)
}),{signal:sinal});
modal.addEventListener('cancel',e=>{e.preventDefault();acao(e,dispensar)},{signal:sinal});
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
// Requisitar o documento inteiro no mesmo endereço. A prévia é servida com no-store.
const indicador=document.createElement('div');
indicador.id='puxar';indicador.hidden=true;indicador.setAttribute('aria-hidden','true');
document.body.append(indicador);
let inicio=null,pronto=false,fimAviso;
function cancelarGesto(){
 inicio=null;pronto=false;indicador.hidden=true;
 clearTimeout(fimAviso)
}
sinal.addEventListener('abort',()=>{cancelarGesto();indicador.remove()},{once:true});
function iniciarGesto(e,p){
 cancelarGesto();
 if(scrollY>0||modal.open||confirmado||window.visualViewport?.scale>1||
    e.target.closest('input,textarea,select,dialog,[contenteditable],a')||
    p.clientX<22||p.clientX>root.clientWidth-22)return;
 inicio={x:p.clientX,y:p.clientY}
}
function moverGesto(e,p){
 if(!inicio)return;
 const dy=p.clientY-inicio.y,dx=Math.abs(p.clientX-inicio.x);
 if(dy<0||scrollY>1||dx>Math.max(8,dy)||!e.cancelable)return cancelarGesto();
 if(dy<4&&indicador.hidden)return;
 e.preventDefault();
 pronto=dy>=88;
 if(indicador.hidden||indicador.hasAttribute('data-pronto')!==pronto){
  indicador.toggleAttribute('data-pronto',pronto);
  indicador.innerHTML=ic('down')+(pronto?t.solte:t.puxe)
 }
 indicador.hidden=false;
 indicador.style.setProperty('--distancia',Math.min(dy*.42,60)+'px')
}
function soltarGesto(e){
 if(!inicio)return;
 const atualizarAgora=pronto&&!modal.open&&!confirmado&&scrollY<=1;
 if(!indicador.hidden&&e.cancelable)e.preventDefault();
 cancelarGesto();
 if(!atualizarAgora)return;
 if(navigator.onLine){
  window.location.reload();
  return
 }
 indicador.hidden=false;indicador.removeAttribute('data-pronto');
 indicador.textContent=t.offline;dizer(t.offline);
 fimAviso=setTimeout(cancelarGesto,1800)
}
const opGesto={signal:sinal,passive:false};
page.addEventListener('touchstart',e=>e.touches.length===1?iniciarGesto(e,e.touches[0]):cancelarGesto(),{signal:sinal,passive:true});
page.addEventListener('touchmove',e=>e.touches.length===1?moverGesto(e,e.touches[0]):cancelarGesto(),opGesto);
page.addEventListener('touchend',soltarGesto,opGesto);
page.addEventListener('touchcancel',cancelarGesto,{signal:sinal});
page.addEventListener('mousedown',e=>{
 if(e.button===0&&e.target.closest('.foto')&&!e.target.closest('button'))iniciarGesto(e,e)
},{signal:sinal});
window.addEventListener('mousemove',e=>{if(e.buttons===1)moverGesto(e,e)},{signal:sinal});
window.addEventListener('mouseup',soltarGesto,{signal:sinal});
window.addEventListener('blur',cancelarGesto,{signal:sinal});
// Entrada única. Não reiniciar o efeito ao escolher um horário ou trocar de tema.
function apresentar(){
 if(reduzir.matches||!page.animate)return;
 const efeitos=new Set();
 function surgir(el,delay,duration,desfoque,escala=1){
  const inicio={opacity:0,filter:'blur('+desfoque+'px)'},fim={opacity:1,filter:'blur(0px)'};
  if(escala!==1){inicio.transform='scale('+escala+')';fim.transform='scale(1)'}
  const efeito=el.animate([inicio,fim],{delay,duration,easing:'cubic-bezier(.32,0,.22,1)',fill:'backwards'});
  efeitos.add(efeito);
  efeito.onfinish=()=>efeitos.delete(efeito);
  return efeito
 }
 // O recorte e o degradê entram juntos, antes da foto. Só a foto recebe desfoque.
 const capa=page.querySelector('.imagem');
 const foto=capa?.querySelector('img');
 if(capa){
  const camada=capa.animate([{opacity:0},{opacity:1}],{
   delay:240,duration:600,easing:'ease-in-out',fill:'backwards'
  });
  efeitos.add(camada);
  camada.onfinish=()=>efeitos.delete(camada);
  if(foto){
   const entrada=surgir(foto,340,1050,16,1.035);
   if(!foto.complete&&foto.decode){
    camada.pause();
    entrada.pause();
    foto.decode().catch(()=>{}).then(()=>{
     if(!foto.isConnected||!efeitos.has(entrada))return;
     camada.play();
     entrada.play()
    })
   }
  }
 }
 // Tempos sobrepostos para que o conteúdo apareça por partes sem bloquear a agenda.
 const etapas=[
  ['.barra button',420],['.foto h1',510],['.lema',600],['#expediente',670],
  ['.cab > :first-child',720],['.cab > :not(:first-child)',810],
  ['.escolhas',895],['.agenda',970],['.final,.simulacao,footer',1030]
 ];
 for(const [seletor,atraso] of etapas){
  for(const el of page.querySelectorAll(seletor))surgir(el,atraso,680,4)
 }
 function concluir(){
  for(const efeito of efeitos)efeito.cancel();
  efeitos.clear()
 }
 for(const evento of ['pointerdown','keydown','focusin','wheel']){
  page.addEventListener(evento,concluir,{once:true,passive:true,signal:sinal})
 }
 reduzir.addEventListener('change',concluir,{once:true,signal:sinal});
 sinal.addEventListener('abort',concluir,{once:true})
}
limpar();mostrar();apresentar();
if(coletiva)guiarVisualizacao(loja.id,sinal)
})();
