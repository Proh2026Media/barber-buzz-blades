// Ordem de exibição local. Não atribui vagas e não conhece o histórico de reservas.
function sortear(limite){
 const amostra=new Uint32Array(1), teto=4294967296-(4294967296%limite);
 do {crypto.getRandomValues(amostra)} while(amostra[0]>=teto);
 return amostra[0]%limite
}
function cicloVisual(ids,estado,inteiro=sortear){
 const n=ids.length;
 if(n<=1)return {itens:[...ids],proximo:null};
 const valido=estado && Array.isArray(estado.permutacao)&&estado.permutacao.length===n&&
   new Set(estado.permutacao).size===n&&estado.permutacao.every(i=>Number.isInteger(i)&&i>=0&&i<n)&&
   Number.isInteger(estado.vez)&&estado.vez>=0&&estado.vez<n;
 // Passo coprimo para trocar também a primeira linha a cada abertura.
 const mdc=(a,b)=>b?mdc(b,a%b):a;
 let passo=Math.max(1,Math.floor(n*.38));
 while(mdc(passo,n)!==1)passo--;
 let permutacao,vez;
 if(valido){permutacao=estado.permutacao.slice();vez=estado.vez}
 if(!valido||vez===0){
   const anterior=valido?permutacao[n-passo]:-1;
   permutacao=Array.from({length:n},(_,i)=>i);
   for(let i=n-1;i>0;i--){const j=inteiro(i+1);[permutacao[i],permutacao[j]]=[permutacao[j],permutacao[i]]}
   if(permutacao[0]===anterior){const j=1+inteiro(n-1);[permutacao[0],permutacao[j]]=[permutacao[j],permutacao[0]]}
   vez=0;
 }
 const itens=permutacao.map((_,i)=>ids[permutacao[(i+vez)%n]]);
 return {itens,proximo:{permutacao,vez:(vez+passo)%n}}
}
function ordemDaPagina(equipe){
 if(equipe.length<=1)return [...equipe];
 // A chave muda se mudar o conjunto de perfis. Guarda só índices e a posição do ciclo.
 const ids=[...equipe].sort();
 let soma=2166136261;
 for(const c of ids.join('|'))soma=Math.imul(soma^c.charCodeAt(0),16777619);
 const chave='previa.aurset.galeria.1.'+loja.id+'.'+(soma>>>0).toString(36);
 let salvo=null;
 try{salvo=JSON.parse(localStorage.getItem(chave))}catch{}
 const rodada=cicloVisual(ids,salvo);
 try{localStorage.setItem(chave,JSON.stringify(rodada.proximo))}catch{}
 return rodada.itens
}
