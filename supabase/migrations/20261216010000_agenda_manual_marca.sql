-- Acrescenta a seção aprovada sem substituir as demais edições do manual privado.
do $atualizacao$
declare
  original text;
  capitulo_agenda constant text := $agenda$<section id="agenda-aurset" aria-labelledby="titulo-agenda">
<p class="rot">06 · Agenda pública</p>
<h2 id="titulo-agenda">Uma agenda, duas entradas</h2>
<p>A loja apresenta a equipe. O link pessoal abre com o profissional definido. As duas páginas usam os mesmos serviços, calendário e revisão, dentro da loja do link.</p>
<style>
#agenda-aurset .am-exemplos{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr));gap:16px;margin:24px 0}
#agenda-aurset figure{min-width:0;margin:0;background:var(--bg-surface);color:var(--ink-primary);border-radius:18px;padding:14px;text-align:center}
#agenda-aurset .am-capa{position:relative;overflow:hidden;isolation:isolate;aspect-ratio:1;max-width:310px;margin:auto;clip-path:inset(0)}
#agenda-aurset .am-capa::after{content:"";position:absolute;inset:0;background:linear-gradient(to top,var(--bg-surface),transparent 16.5%)}
#agenda-aurset .am-capa svg{display:block;width:100%;height:100%}
#agenda-aurset .am-assina{display:flex;flex-wrap:wrap;justify-content:center;gap:12px;align-items:center;font:bold 22px/1.15 Georgia,serif;margin:8px auto}
#agenda-aurset .am-assina strong{font:inherit;border-inline-start:1px solid currentColor;padding-inline-start:12px}
#agenda-aurset .am-status{display:inline-flex;align-items:center;min-height:28.6px;padding:0 12px;background:var(--bg-subtle);border-radius:100px;font-size:13px}
#agenda-aurset figcaption{font-size:14px;margin:16px auto 0}
#agenda-aurset .am-acoes{display:flex;flex-wrap:wrap;justify-content:center;gap:8px}
#agenda-aurset button{color:var(--bg-surface);background:var(--ink-primary);padding:9px 16px;border:0;border-radius:12px;min-height:44px;font:inherit;cursor:pointer}
#agenda-aurset button:focus-visible{outline:2px solid var(--ink-primary);outline-offset:4px}
@media(prefers-reduced-motion:no-preference){
#agenda-aurset .am-exemplos.am-animar .am-capa{animation:amEntrada .6s .24s backwards}
#agenda-aurset .am-exemplos.am-animar svg{animation:amFoto 1.05s .34s backwards}
#agenda-aurset .am-exemplos.am-animar .am-assina{animation:amEntrada .68s .51s backwards}
#agenda-aurset .am-exemplos.am-animar .am-status{animation:amEntrada .68s .67s backwards}
}
@keyframes amEntrada{from{opacity:0}to{opacity:1}}
@keyframes amFoto{from{opacity:0;filter:blur(16px);transform:scale(1.035)}to{opacity:1;filter:none;transform:none}}
</style>
<div class="am-exemplos">
<figure><div class="am-capa"><svg viewBox="0 0 300 300" aria-hidden="true"><path fill="#284642" d="M0 0h300v300H0z"/><path fill="#eed4a5" d="M18 98h264v187H18z"/><path fill="#41625e" d="M25 105h142v163H25zm150 0h100v180H175z"/><path fill="#152d2b" d="M10 46h280v49H10z"/><path fill="#f4c983" d="M150 53l11 16-11 16-11-16z"/><path fill="#b2c9bf" d="M28 108h80L28 217zm150 0h64l-64 95z"/><path stroke="#f4c983" stroke-width="5" d="M193 169v35"/></svg></div>
<div class="am-assina">Estúdio Norte</div><span class="am-status">Abre hoje às 9h</span><figcaption>Loja · escolha de profissional disponível</figcaption></figure>
<figure><div class="am-capa"><svg viewBox="0 0 300 300" aria-hidden="true"><path fill="#a48165" d="M0 0h300v300H0z"/><path fill="#664936" d="M0 60h300v14H0zm0 98h300v14H0z"/><path d="M-10 300q27-92 160-92t160 92" fill="#182d2a"/><path fill="#ad6844" d="M121 160h58v67q-29 24-58 0z"/><rect x="84" y="36" width="132" height="167" rx="64" fill="#c78457"/><path fill="#302421" d="M84 106Q54 8 144 8t72 98l-14-37q-50 15-109-3zM84 124q12 48 66 47t66-47q2 88-66 88t-66-88"/><path stroke="#302421" stroke-width="6" stroke-linecap="round" d="M116 109h10m48 0h10"/><path stroke="#f8d6b8" fill="none" stroke-width="4" d="M134 151q16 12 32 0"/></svg></div>
<div class="am-assina">Estúdio Norte<strong>Marcos T.</strong></div><span class="am-status">Abre hoje às 9h</span><figcaption>Link pessoal · somente os serviços deste profissional</figcaption></figure>
</div>
<div class="am-acoes"><button type="button" id="am-repetir">Rever entrada das capas</button></div>
<script>(()=>{const area=document.querySelector('#agenda-aurset .am-exemplos');document.getElementById('am-repetir').addEventListener('click',()=>{area.classList.remove('am-animar');void area.offsetWidth;area.classList.add('am-animar')})})();</script>
<h3>Assinatura e retratos</h3>
<ul><li>Logo completa à esquerda. Divisor vertical e primeiro nome à direita, com a inicial do último sobrenome quando existir. Usar família, peso e estilo da loja. Sem logo, usar o selo configurado.</li>
<li>Capa quadrada com topo reto até a área da câmera. Controles dentro das margens seguras. Retratos em grade 1:1, rosto centralizado, luz frontal e fundo coerente. A foto do cliente tem precedência sobre ilustrações de exemplo.</li>
<li>A pílula de funcionamento tem altura visual mínima de 28,6 px e alvo de toque de pelo menos 44 px. Agrupar dias iguais e mostrar os fechados por último. Em cartões encaixados, descontar a margem interna do raio externo e respeitar os cantos escolhidos pela loja.</li></ul>
<h3>Entrada e escolha</h3>
<ul><li>Reservar a área da capa sem exibir o degradê antes da foto estar pronta. Aos 240 ms entra a camada de fundo. Aos 340 ms a foto ganha nitidez em 1,05 s, com desfoque de 16 px contido no quadro. A transição inferior ocupa 16,5% da altura e termina na cor da página.</li>
<li>Revelar controles, assinatura, frase e agenda em sequência. Respeitar a preferência de movimento reduzido. Alternar lista e grade em 360 ms, preservando a seleção e a ordem.</li>
<li>Manter a página montada e centralizar o passo seguinte quando couber. Realçar apenas o contorno. Usar traço descontínuo apenas para indisponibilidade. Revalidar o horário antes da confirmação.</li>
<li>Para sugerir o horário habitual, usar até dez dias distintos de atendimento concluído da conta na mesma loja. Exigir pelo menos três dias e maioria dentro de 30 minutos da mediana. Sem histórico suficiente ou sem vaga compatível, mostrar o próximo horário livre.</li></ul>
</section>$agenda$;
begin
  select html into original from aurset_marca.manual where capitulo = 'identidade' for update;
  if original is null then
    raise notice 'Manual ainda sem conteúdo. Importar o index.html atualizado do kit.';
    return;
  end if;
  if strpos(original, 'id="agenda-aurset"') > 0 then return; end if;
  if strpos(original, '<section id="parceiro">') > 0 then
    original := replace(original, '<section id="parceiro">', capitulo_agenda || '<section id="parceiro">');
  elsif strpos(original, '</main>') > 0 then
    original := replace(original, '</main>', capitulo_agenda || '</main>');
  else
    raise exception 'Estrutura do manual diferente da esperada. Revisar antes de atualizar.';
  end if;
  original := replace(original, '<li><b>Fora desta versão:</b> fotografia e site. A plataforma em <code>Aurset/plataforma/</code> não foi tocada por este kit.</li>', '<li>A seção Agenda documenta a capa, a identificação e a escolha de horários nas páginas da barbearia e do profissional.</li>');
  update aurset_marca.manual set html = replace(original, '<a href="#parceiro">White-label</a>', '<a href="#agenda-aurset">Agenda</a><a href="#parceiro">White-label</a>') where capitulo='identidade';
end;
$atualizacao$;
