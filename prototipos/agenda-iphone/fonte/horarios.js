const pessoas=loja.perfis.map(p=>p.id);
const profissionais=new Map(loja.perfis.map(p=>[p.id,p]));
const nomes=Object.fromEntries(loja.perfis.map(p=>[p.id,p.nome]));
const turnos=Object.fromEntries(loja.perfis.map(p=>[p.id,p.janelas]));
const catalogo=loja.servicos;
const dois=n=>String(n).padStart(2,'0'), relogio=m=>dois(Math.floor(m/60))+':'+dois(m%60);
const brasil=new Intl.DateTimeFormat('sv-SE',{timeZone:loja.fuso,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
function momento(){
 const p=Object.fromEntries(brasil.formatToParts(new Date()).map(x=>[x.type,x.value]));
 return {dia:p.year+'-'+p.month+'-'+p.day,min:+p.hour*60+(+p.minute)};
}
const utc=d=>new Date(d+'T12:00:00Z'), iso=o=>o.toISOString().slice(0,10);
function soma(d,num){return iso(new Date(+utc(d)+num*86400000))}
function mes(d,num){const t=utc(d.slice(0,7)+'-01');t.setUTCMonth(t.getUTCMonth()+num);return iso(t)}
function jornada(d){return loja.expediente.find(bloco=>bloco.dias.includes(utc(d).getUTCDay()))?.intervalo||null}
function funcionamento(now){
 if(!loja.expediente.some(b=>b.intervalo))return null;
 const j=jornada(now.dia);
 if(j&&now.min>=j[0]&&now.min<j[1])return {aberto:true,d:now.dia,m:j[1]};
 let d=now.dia;if(!j||now.min>=j[1])do{d=soma(d,1)}while(!jornada(d));
 return {aberto:false,d,m:jornada(d)[0]};
}
function criarAgenda(now,semVagas=false){
 const ultimo=soma(mes(now.dia,13),-1),dias=new Map();
 // Antes de escolher a hora, o primeiro dia sugerido não limita o catálogo.
 const porPerfil=new Map(pessoas.map(p=>[p,new Set()]));
 let ordem=0;
 for(let d=now.dia;d<=ultimo;d=soma(d,1)){
  const j=jornada(d);if(!j||semVagas)continue;
  // Dias ocupados de demonstração para que o calendário também mude por profissional.
  const cheio=ordem%9===2?pessoas[0]:ordem%9===3?pessoas[1]:'';
  ordem++;
  const slots=[];
  for(const p of pessoas){
   if(p===cheio)continue;
   for(const [inicio,fim] of turnos[p]){
    const limite=Math.min(fim,j[1]);
    for(let m=Math.max(inicio,j[0]);m<limite;m+=10){
     if(d===now.dia&&m<=now.min)continue;
     const op=catalogo.filter(s=>s[p]>0&&s[p]<=limite-m);
     if(op.length){
      slots.push({p,d,m,op,fim:limite});
      const disponiveis=porPerfil.get(p);
      if(disponiveis.size<catalogo.length)for(const item of op)disponiveis.add(item)
     }
    }
   }
  }
  slots.sort((a,b)=>a.m-b.m);
  if(slots.length)dias.set(d,slots)
 }
 function vagas(d,p,s){return (dias.get(d)||[]).filter(v=>(!p||v.p===p)&&(!s||v.op.includes(s)))}
 function datas(p,s){return Array.from(dias.keys()).filter(d=>dias.get(d).some(v=>(!p||v.p===p)&&(!s||v.op.includes(s))))}
 function primeira(p,s){for(const d of dias.keys()){const livres=vagas(d,p,s);if(!livres.length)continue;
   const m=livres[0].m,ofertas=livres.filter(v=>v.m===m);
   return {p,d,m,ofertas,op:catalogo.filter(item=>ofertas.some(v=>v.op.includes(item)))}}return null}
 const opcoes=Array.from(porPerfil,([p,itens])=>({p,op:[...itens]}));
 function servicosDisponiveis(p){return p?opcoes.filter(o=>o.p===p):opcoes}
 return {vagas,datas,primeira,ultimo,now,servicosDisponiveis}
}
