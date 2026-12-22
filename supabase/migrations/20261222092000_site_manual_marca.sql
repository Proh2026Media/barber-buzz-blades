-- Manual reservado. Se a instalação não tiver a seção de agenda, a orientação permanece em docs/mb-interface.md.
do $marca$
declare trecho constant text := $html$
<div id="agenda-visual-cliente">
  <h3>Site, agenda e conta do cliente</h3>
  <p>Cada loja escolhe entre agenda, site institucional e site com agenda. O link do profissional pode herdar essa escolha. O ícone instalado abre a agenda por padrão ou a página escolhida para o link. Os modelos Contínua, Editorial, Galeria e Scrooll seguem a identidade e os cantos de cada loja.</p>
  <p>Reserve pelo menos 35% da área útil de cada etapa para fotos e recursos que ajudem a escolher ou conferir informações. Use retratos, selo da loja, ilustrações de serviço, calendário, horários, atalhos gráficos e resumo da reserva. Uma imagem de catálogo não comprova autoria de um trabalho.</p>
  <p>Confira as áreas visíveis em celular, tablet e computador. Conte cada região uma vez e exclua fundos, enfeites, vazios e texto corrido da área visual. Confira temas, foco, teclado e alternativas sem foto. Preserve o contraste, os rótulos e os alvos de toque.</p>
</div>
$html$;
 ancora constant text := '<h2 id="titulo-agenda">';
begin
 update aurset_marca.manual set html=overlay(html placing trecho from
   strpos(html,ancora)+strpos(substr(html,strpos(html,ancora)), '</h2>')+4 for 0)
 where capitulo='identidade' and strpos(html,ancora)>0 and strpos(html,'id="agenda-visual-cliente"')=0
   and strpos(substr(html,strpos(html,ancora)), '</h2>')>0;
end
$marca$;
