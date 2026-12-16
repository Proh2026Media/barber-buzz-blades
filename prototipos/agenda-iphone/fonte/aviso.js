// Cada aba mantém o relógio por estabelecimento. Trocas de visual, consulta da agenda,
// mudança de idioma, atualização da página e retorno do histórico não reiniciam os avisos.
function estadoDica(ms){
 if(ms>=55000)return {visivel:false,espera:null};
 if(ms<5000)return {visivel:false,espera:5000-ms};
 const trecho=(ms-5000)%15000;
 return {visivel:trecho<5000,espera:(trecho<5000?5000:15000)-trecho}
}
function guiarVisualizacao(lojaId,sinal){
 const chave='aurset.previa.dica.1.'+lojaId;
 let inicio=memoriaAba.get(chave);
 if(!inicio){
   try{inicio=Number(sessionStorage.getItem(chave))}catch{}
   if(!Number.isFinite(inicio)||inicio<=0||inicio>Date.now()){
     inicio=Date.now();
     try{sessionStorage.setItem(chave,String(inicio))}catch{}
   }
   memoriaAba.set(chave,inicio)
 }
 let timer;
 function avaliar(){
  clearTimeout(timer);
  if(sinal.aborted)return;
  const etapa=estadoDica(Math.max(0,Date.now()-inicio));
  document.documentElement.toggleAttribute('data-dica',etapa.visivel);
  if(etapa.espera!==null)timer=setTimeout(avaliar,etapa.espera);
 }
 document.addEventListener('visibilitychange',avaliar,{signal:sinal});
 window.addEventListener('pageshow',avaliar,{signal:sinal});
 sinal.addEventListener('abort',()=>{clearTimeout(timer);document.documentElement.removeAttribute('data-dica')},{once:true});
 avaliar()
}
