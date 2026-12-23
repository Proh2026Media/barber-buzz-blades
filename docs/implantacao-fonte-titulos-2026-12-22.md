# Horários nos quatro modelos, fonte da barbearia e produtos

Revisão de 23/12/2026, horário de Brasília. A alteração visual parte da versão `2b07cb6`.

## O que mudou

- Scroll, Contínua, Editorial, Galeria e a agenda usam o mesmo quadro da semana. O botão de funcionamento abre e recolhe o quadro em 640 ms. Um segundo toque inverte o movimento. Tocar fora ou pressionar Esc também fecha. A página conserva a posição de rolagem e a seta acompanha a transição. Na capa do Scroll em telas baixas, a chamada cede espaço à semana. Com a preferência por movimento reduzido, a mudança é imediata.
- **Somente cabeçalho** reserva a fonte à assinatura da loja ou do profissional no topo. **Cabeçalho e títulos** também aplica a escolha à faixa de funcionamento, aos títulos das seções, aos nomes da equipe e dos serviços, às legendas que identificam trabalhos e às perguntas frequentes. Preços, linhas de dias e horas, descrições e ações de agendamento mantêm a fonte de leitura.
- No cadastro, estoque, venda, movimentação e oferta ao cliente, o produto tem foto ou ilustração de embalagem. O formulário indica se o link da imagem falhar. O painel distingue saldo físico, reservado e disponível, mostra o efeito da quantidade antes de registrar e identifica o total e a comissão. As vendas históricas e retiradas sem foto no retorno usam ilustração. Nenhum recurso comercial é ativado por esta revisão.

## Compatibilidade e estado do banco

A publicação do site funciona com a consulta antiga. Se `site_publico` devolver uma página da loja sem `font_scope` e com agendamento público, a vitrine e a entrada consultam o catálogo já disponível no mesmo domínio e validam o identificador da loja. Para páginas sem agenda, permanece a preferência de somente cabeçalho até a instalação da migração. Uma resposta ausente ou de outra loja nunca fornece a preferência.

A migração está ensaiada em banco local. Sua aplicação na VPS é separada da publicação do site e depende de autorização. Ela acrescenta o campo existente `barbershop_settings.font_scope` à resposta de `public.site_publico(text,text,boolean)`. Não altera cadastros, papéis ou permissões. Se a definição divergir da esperada, a migração falha. Não reaplicar se a função já devolver o campo.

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
rodar -Atc "select pg_get_functiondef('public.site_publico(text,text,boolean)'::regprocedure) || ';'" > "$PASTA/anterior.sql"
test -s "$PASTA/anterior.sql"
{ echo 'begin;'; cat "$SQL" "$TESTE"; echo 'rollback;'; } | rodar
```

Conferir o aviso de sucesso e o `ROLLBACK`. Se todos os testes passarem e a aplicação estiver autorizada, instalar somente a migração em transação única.

```bash
rodar --single-transaction < "$SQL"
rodar -Atc "select public.site_publico('externabarbearia.aurset.app')->>'font_scope'"
```

Comparar o resultado com a opção salva. Testar também uma página com a agenda oculta. Para reverter, confirmar que a função não recebeu outra alteração desde a instalação e executar `rodar --single-transaction < "$PASTA/anterior.sql"`. Não é necessário reiniciar serviços.
