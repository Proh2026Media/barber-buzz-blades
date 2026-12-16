// Dados locais de demonstração. O controle da equipe não consulta reservas nem decide a sua distribuição.
const semanaExterna=[
  {dias:[2,3,4,5],intervalo:[540,1200],rotulo:['Terça a sexta','Tuesday to Friday','De martes a viernes']},
  {dias:[6],intervalo:[480,900],rotulo:['Sábado','Saturday','Sábado']},
  {dias:[0,1],intervalo:null,rotulo:['Domingo e segunda','Sunday and Monday','Domingo y lunes']}
];
const exemplosServico=[
 ['corte',60,40,30],['barba',60,30,30],['cabelo-e-barba',100,60,60],
 ['sobrancelha',15,20,20],['acabamento',20,20,20],['depilacao-nasal',25,0,10]
];
const primeira=[[500,530],[550,590],[620,700],[760,790],[850,890],[960,1040],[1160,1200]];
const segunda=[[480,520],[540,570],[600,670],[720,770],[840,860],[890,930],[960,1020],[1120,1200]];
const externa={
 custom_font_name:'BenguiatProITC',header_font_weight:500,header_font_style:'normal',
 id:'externa',nome:'Externa Barbearia',fuso:'America/Sao_Paulo',moeda:'BRL',expediente:semanaExterna,
 lema:['Precisão no corte, liberdade no estilo','Precision in every cut, freedom in your style','Precisión en el corte, libertad en el estilo'],
 cidade:'São Paulo',endereco:'R. Waldemar César da Silveira, 293<br>Jardim Cura D’ars, Campinas, SP<br>13045-541',social:'@externabarbearia',
 legal:'https://externabarbearia.aurset.app',cor:'225 212 0',capa:'loja',logotipo:'marca',simbolo:'logo',
 perfis:[{id:'ezequiel',nome:'Ezequiel',foto:'ezequiel',janelas:primeira},{id:'tiago',nome:'Tiago',foto:'tiago',janelas:segunda}],
 servicos:exemplosServico.map(([id,preco,ezequiel,tiago],idx)=>({id,idx,preco,ezequiel,tiago,foto:id}))
};
const individuais={...externa,id:'individual',perfis:externa.perfis.slice(0,1),aviso:['Simulação com 1 profissional','Demo with 1 professional','Simulación con 1 profesional']};
const inventados=['André Nunes','Antônio Silva','Bento Lima','Bruno Ribeiro','Caio Oliveira','Carlos Eduardo','Daniel Santos','Diego Martins','Eduardo Reis','Fabiano Rocha','Gabriel Melo','Gustavo Dias','João Pedro','José Luiz','Leonardo Alves','Luís Felipe','Márcio Teixeira','Paulo Henrique','Rafael Souza','Rodrigo Costa','Vinícius Almeida','Vítor Gonçalves','Davi Freitas','Mateus Lopes'];
const lume={
 id:'lume',nome:'Estúdio Lume',fuso:'America/Manaus',cidade:'Manaus',moeda:'BRL',cor:'158 222 195',
 aviso:['Simulação · 24 profissionais fictícios','Demo · 24 fictional professionals','Simulación · 24 profesionales ficticios'],
 lema:['Cortes e barbas no seu ritmo','Haircuts and beards at your pace','Cortes y barbas a tu ritmo'],
 expediente:[
 {dias:[1,2,3,4,5],intervalo:[600,1140],rotulo:['Segunda a sexta','Monday to Friday','De lunes a viernes']},
 {dias:[6],intervalo:[540,960],rotulo:['Sábado','Saturday','Sábado']},
 {dias:[0],intervalo:null,rotulo:['Domingo','Sunday','Domingo']}],
 perfis:inventados.map((nome,i)=>{const modelo=i%2?segunda:primeira,pausa=i%modelo.length;
   return {id:'demo'+i,nome,quadro:i,janelas:modelo.filter((val,k)=>k!==pausa&&k!==(pausa+3)%modelo.length)}}),
 servicos:exemplosServico.slice(0,4).map(([id,preco,a,b],idx)=>({id,idx,preco:preco+5,
  ...Object.fromEntries(inventados.map((_,i)=>['demo'+i,i%2?b:a]))}))
};
const exemplos=[individuais,externa,lume];
const memoriaAba=new Map();
let controle;
function demonstrar(indice,lingua='pt-BR',tema=matchMedia('(prefers-color-scheme: dark)').matches){
 if(!exemplos[indice])return;
 if(controle)controle.abort();
 controle=new AbortController();
 const painel=document.getElementById('overlay');
 if(painel.open)painel.close();
 painel.replaceChildren();document.getElementById('speak').replaceChildren();
 montarLoja(exemplos[indice],controle.signal,lingua,tema);
 window.scrollTo(0,0);
}
