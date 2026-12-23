# Horários do Scroll, fonte da barbearia e produtos

Revisão de 22/12/2026, horário de Brasília. Base `f8cf505b`.

## O que mudou

- No Scroll, a faixa de funcionamento expande os dias da semana na capa. O mesmo botão, o toque fora e a tecla Esc recolhem os horários. O título mantém o tamanho próprio do quadro e segue a preferência de fonte. Em telas baixas, o texto de apresentação cede espaço à semana durante a expansão e volta ao fechar. Com movimento reduzido, a troca de estado é imediata. Os outros três modelos mantêm a abertura em linha.
- Em **Somente cabeçalho**, a fonte de marca fica na assinatura. Em **Cabeçalho e títulos**, a fonte também alcança títulos de seções e nomes de serviços. A preferência vale para os quatro modelos, perfis, agenda pública e entrada da loja. Preços, dias, horários, descrições e controles mantêm a fonte de leitura.
- No cadastro, estoque, venda, movimentação e oferta ao cliente, o produto tem foto ou ilustração de embalagem. O formulário indica se o link da imagem falhar. O painel distingue saldo físico, reservado e disponível, mostra o efeito da quantidade antes de registrar e identifica o total e a comissão. As vendas históricas e retiradas sem foto no retorno usam ilustração. Nenhum recurso comercial é ativado por esta revisão.

## Compatibilidade e estado do banco

A publicação do site funciona com a consulta antiga. Se `site_publico` devolver uma página da loja sem `font_scope` e com agendamento público, a vitrine e a entrada consultam o catálogo já disponível no mesmo domínio e validam o identificador da loja. Para páginas sem agenda, permanece a preferência de somente cabeçalho até a instalação da migração. Uma resposta ausente ou de outra loja nunca fornece a preferência.

A migração está ensaiada em banco local. Sua aplicação na VPS é separada da publicação do site e depende de autorização. Ela acrescenta o campo existente `barbershop_settings.font_scope` à resposta de `public.site_publico(text,text,boolean)`. Não altera cadastros, papéis ou permissões. Se a definição divergir da esperada, a migração falha. Não reaplicar se a função já devolver o campo.

## Verificação local

- `bash scripts/verificar.sh` passou em tipos, 869 testes, lint, formatação e montagem.
- Navegador sem janelas, com dados de demonstração e imagens locais. Abertura, fechamento, posição da capa e foco em 320 × 568, 390 × 844, 430 × 932, 768 × 1024, 844 × 390 e 1366 × 768. Verificados os temas claro e escuro, os três estilos de canto, o modelo de cada loja, os perfis e a prévia do acesso.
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
