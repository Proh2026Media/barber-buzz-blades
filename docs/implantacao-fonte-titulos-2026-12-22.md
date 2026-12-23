# Horários nos quatro modelos, fonte da barbearia e produtos

Revisão de 23/12/2026, horário de Brasília. A alteração visual parte da versão `2b07cb6`.

## O que mudou

- Scroll, Contínua, Editorial, Galeria e a agenda usam o mesmo quadro da semana. O botão de funcionamento abre e recolhe o quadro em 640 ms. Um segundo toque inverte o movimento. Tocar fora ou pressionar Esc também fecha. A página conserva a posição de rolagem e a seta acompanha a transição. Na capa do Scroll em telas baixas, a chamada cede espaço à semana. Com a preferência por movimento reduzido, a mudança é imediata.
- **Somente cabeçalho** reserva a fonte à assinatura da loja ou do profissional no topo. **Cabeçalho e títulos** também aplica a escolha à faixa de funcionamento, aos títulos das seções, aos nomes da equipe e dos serviços, às legendas que identificam trabalhos e às perguntas frequentes. Preços, linhas de dias e horas, descrições e ações de agendamento mantêm a fonte de leitura.
- No cadastro, estoque, venda, movimentação e oferta ao cliente, o produto tem foto ou ilustração de embalagem. O formulário indica se o link da imagem falhar. O painel distingue saldo físico, reservado e disponível, mostra o efeito da quantidade antes de registrar e identifica o total e a comissão. As vendas históricas e retiradas sem foto no retorno usam ilustração. Nenhum recurso comercial é ativado por esta revisão.

## Fonte no site e nos perfis

Nos formatos de site e de site com agenda, o símbolo e o nome são elementos separados. A fonte do nome acompanha o cadastro em todos os modelos. Em Galeria, a identificação na foto acompanha a mesma preferência. A arte antiga da Externa com o nome incorporado à imagem só se aplica ao formato exclusivo de agenda.

A espera visual de até 1,5 segundo independe da consulta de variantes. A página pode usar o arquivo principal enquanto aguarda o peso e o estilo escolhidos. Se o arquivo demorar, o navegador usa a fonte de leitura até o download terminar. Uma falha da consulta ou de todos os arquivos iniciais permite uma nova tentativa. A página do profissional usa a configuração atual da vitrine validada para a mesma loja.

- No Chromium, conferir o nome no topo antes de rolar até o expediente. O cabeçalho da Galeria fica oculto durante a rolagem. Conferir a fonte efetivamente desenhada para nome, título, serviço e horas.
- A validação local cobriu 64 combinações com agenda oculta. Foram quatro modelos, dois escopos, página da loja e do profissional e larguras de 320, 390, 768 e 1366 px. As telas usaram dados de ensaio e o arquivo da Externa.
- Dez cenários de conexão cobriram a página e o perfil com atraso na consulta, atraso no arquivo, falha persistente da consulta, primeira requisição do arquivo interrompida e erro transitório da consulta. Conferir que o site permanece utilizável e que a fonte chega sem recarregar.

## Compatibilidade e estado do banco

Em 23/12/2026, após conferir o backup completo do banco e testar a restauração da função anterior, aplicamos `20261223001000_fonte_titulos_site.sql` na VPS. A consulta `public.site_publico(text,text,boolean)` passou a devolver `barbershop_settings.font_scope` mesmo com a agenda oculta. Nos quatro domínios, o único campo acrescentado à resposta foi `font_scope`. As permissões e os cadastros permaneceram iguais. Não reaplicar a migração se a função já devolver o campo.

A Externa e os dois perfis públicos exibiram Benguiat nos títulos. As outras três lojas retornaram a preferência “Somente cabeçalho”. Todas têm agenda pública ativa. Para testar a agenda oculta, usamos lojas e profissionais temporários em transações revertidas antes e depois da instalação. A consulta de agenda permaneceu bloqueada para visitantes e nenhum registro de teste ficou no banco.

Com as respostas desse ensaio, conferimos a fonte desenhada pelo navegador em 32 telas dos quatro modelos, combinando loja e perfil, os dois escopos e larguras de 390 e 1366 px. Os horários mantiveram a fonte de leitura e as páginas fizeram zero consultas à agenda.

Se houver reversão da função, a vitrine e a entrada ainda consultam o catálogo do mesmo domínio em lojas com agenda pública e validam o identificador da loja. Em páginas sem agenda nem `font_scope`, o padrão é “Somente cabeçalho”.

## Verificação local

- `bash scripts/verificar.sh` passou em tipos, 869 testes, lint, formatação e montagem.
- Navegador sem janelas, com dados locais e a fonte da Externa. A conferência inclui a fonte efetivamente renderizada nos quatro modelos, os dois escopos de personalização, os temas claro e escuro, os três modos de canto, perfis e login. Para os horários, verificar a altura do quadro durante a abertura e o recolhimento em larguras de 320, 390, 768 e 1280 px, os toques rápidos, o foco ao usar Esc e a posição da rolagem. Conferir também a capa do Scroll em telas deitadas e com movimento reduzido.
- Loja Teste B em banco local, com venda, comissão, foto válida, indisponível e ausente, total opcional e largura de 320, 390, 768 e 1320 px. Sem alteração em estoque real.
- Banco local com 181 migrações. Ensaios de fonte, site institucional e produtos em transações revertidas. Incluem isolamento, perfil, página pausada e sem agenda.

## Roteiro para a equipe da VPS

Usar os arquivos desta versão e o contêiner correto em uma sessão Bash privada. Definir `DB` com o nome do contêiner, `PASTA` com uma pasta nova e privada fora do projeto e rodar a partir da raiz da cópia de implantação. Preservar o backup fora de áreas públicas.

```bash
set -euo pipefail
umask 077
: "${DB:?informe o contêiner}" "${PASTA:?informe a pasta de backup}"
mkdir -m 700 "$PASTA"
SQL=supabase/migrations/20261223001000_fonte_titulos_site.sql
TESTE=supabase/tests/fonte_titulos_site.sql
rodar() { docker exec -i "$DB" psql -X -v ON_ERROR_STOP=1 -U postgres -d postgres "$@"; }
docker exec "$DB" pg_dump -U postgres -d postgres -Fc > "$PASTA/banco.dump"
docker exec -i "$DB" pg_restore --list < "$PASTA/banco.dump" > "$PASTA/indice"
docker exec -i "$DB" pg_restore --file=/dev/null < "$PASTA/banco.dump"
rodar -Atc "select pg_get_functiondef('public.site_publico(text,text,boolean)'::regprocedure) || ';'" < /dev/null > "$PASTA/anterior.sql"
test -s "$PASTA/anterior.sql"
{ echo 'begin;'; cat "$SQL" "$TESTE"; echo 'rollback;'; } | rodar
```

Conferir o aviso de sucesso e o `ROLLBACK`. Se todos os testes passarem e a aplicação estiver autorizada, instalar somente a migração em transação única.

```bash
rodar --single-transaction < "$SQL"
rodar -Atc "select public.site_publico('externabarbearia.aurset.app')->>'font_scope'" < /dev/null
```

Comparar o resultado com a opção salva. Testar também uma página com a agenda oculta. Para reverter, confirmar que a função não recebeu outra alteração desde a instalação e executar `rodar --single-transaction < "$PASTA/anterior.sql"`. Não é necessário reiniciar serviços.
