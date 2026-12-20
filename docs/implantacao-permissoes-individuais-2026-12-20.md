# Permissões individuais e avisos administrativos

**20/12/2026 · Para a equipe da VPS.** Implementação pronta para conferência. Falta instalar a migração do banco e a função de convite. O envio do painel ao GitHub não instala esses componentes. Base do trabalho em `3faa19d2422b96953ecb95181e5f4ee19c0ae518`.

## Uso no painel

Abra **Ajustes → Equipe e sociedade → Pessoas e papéis → Permissões por pessoa**. Na gestão da plataforma, o editor também pode aparecer diretamente em **Equipe e sociedade**. É preciso ter o profissional vinculado a uma conta ativa da loja correta. Uma foto e um nome na vitrine, por si só, não dão acesso.

- **Papel** acompanha a regra do grupo. **Permitir** e **Bloquear** criam exceções só para o vínculo selecionado. O editor protege contra sobrescrita concorrente. Ao mudar conta, função, percentual, profissional, loja ou situação do vínculo, as exceções e a caixa anterior são descartadas.
- O parceiro profissional recebe avisos por padrão. Pode ajustar o próprio perfil, catálogo e bloqueios conforme suas permissões. Para editar áreas da loja, conceda a permissão correspondente. A inscrição em avisos é independente da edição.
- Donos e sócios recebem avisos administrativos. Numa sociedade igualitária, cada titular pode ajustar a rotina permitida de imediato. Na sociedade com maioria, o titular sem maioria recebe os avisos e fica sem gestão administrativa. A regra sobre decisões societárias, percentuais e controle de permissões continua protegida.
- Em **Mudanças na barbearia**, o aviso mostra a área, a autoria disponível e a hora. A ação de revisar leva à área permitida. Também é possível permitir avisos a funcionários e negar a edição. O profissional recebe alterações do próprio acesso. A caixa é interna, sem e-mail ou push. É consultada ao voltar à janela e a cada 30 segundos com a tela visível.
- Os avisos começam na instalação. Cada gravação efetiva em uma das 14 tabelas monitoradas gera avisos na mesma transação, agrupados por área e destinatário. O autor não recebe cópia da própria alteração. Abrange serviços e vínculos de serviços, profissionais, funcionamento, bloqueios e recorrências, loja, configurações, membros, permissões individuais e por papel, vínculos Google, programas e recompensas. Não é um histórico de cada reserva.

O servidor aplica o escopo de loja, profissional e carteira nas consultas e gravações. A permissão da agenda da equipe é distinta da visualização de valores. As tabelas de exceções e avisos são privadas. O painel anterior à migração usa a leitura compatível e informa que a personalização aguarda o servidor. Confirme que a versão nova do painel está disponível antes de ativar.

## Arquivos e integridade

A partir da raiz do pacote, valide `shasum -a 256 -c SHA256SUMS` se estiver disponível. Na VPS com GNU coreutils, use `sha256sum -c SHA256SUMS`. Se trabalhar diretamente do repositório, confira estes dois arquivos com `sha256sum`.

```text
0adaf376ea7733f0c6bc89dbd284b15da7202e373b0f681577c136c0f8afa81b  supabase/migrations/20261219140000_permissoes_individuais.sql
3091d517945665e0fe7fe59da21cbe80a19a423dd48ece5fb84905080b447bb7  supabase/functions/invite-shop-admin/index.ts
```

## Antes de alterar a VPS

O operador autorizado deve identificar os contêineres atuais de banco e funções da Aurset, confirmar o volume persistente e reservar uma janela breve para os convites e o reinício das funções. Não imprima variáveis de ambiente ou chaves. Use Bash na pasta da versão conferida e defina `DB` e `FN` na própria sessão com os nomes verificados. Interrompa se o volume, o esquema ou a versão divergirem. A migração é para aplicar uma única vez.

```bash
set -euo pipefail
umask 077
test -n "$DB" && test -n "$FN"
SQL=supabase/migrations/20261219140000_permissoes_individuais.sql
CHK=supabase/tests/verificar_permissoes_instaladas.sql
EDGE=supabase/functions/invite-shop-admin/index.ts
test -s "$SQL" && test -s "$CHK" && test -s "$EDGE"
VOL="$(docker inspect -f '{{range .Mounts}}{{if eq .Destination "/home/deno/functions"}}{{.Source}}{{end}}{{end}}' "$FN")"
test -n "$VOL"
DEST="$VOL/invite-shop-admin/index.ts"
test -f "$DEST"
B="$(mktemp -d /root/aurset-acessos.XXXXXXXX)"
docker exec "$DB" pg_dump -U postgres -d postgres -Fc > "$B/antes.dump"
docker exec -i "$DB" pg_restore -l < "$B/antes.dump" >/dev/null
cp -a "$VOL/invite-shop-admin" "$B/"
sha256sum "$B/antes.dump" "$B/invite-shop-admin/index.ts" > "$B/antes.sha256"
```

Confira a restauração em ambiente isolado com os papéis e extensões necessários. Mantenha a cópia protegida no servidor. Guarde o caminho do backup no registro privado da operação. Impeça convites durante a transição entre as versões do banco e da função.

## Ensaio e aplicação

Em uma cópia isolada, rode os cenários com dados fictícios antes da janela. Na base real, o único arquivo de verificação a seguir consulta metadados. Nunca execute os cenários que criam dados na base real. O bloco inteiro deve encerrar sem erros e com aviso de aprovação dos 14 gatilhos. Uma falha aborta a transação ao fechar a conexão.

```bash
aplicar_permissoes_aurset() {
  case "$1" in
    ensaio|instalar) ;;
    *) return 2 ;;
  esac
  {
    echo "BEGIN; SET LOCAL lock_timeout='2s'; SET LOCAL statement_timeout='12s';"
    echo 'SET LOCAL search_path=public,extensions;'
    cat "$SQL"
    echo
    cat "$CHK"
    echo
    if [ "$1" = instalar ]; then
      echo "NOTIFY pgrst, 'reload schema'; COMMIT;"
    else
      echo 'ROLLBACK;'
    fi
  } | docker exec -i "$DB" psql -X -q -U postgres -d postgres -v ON_ERROR_STOP=1
}
aplicar_permissoes_aurset ensaio
```

Somente depois de validar o ensaio e a autorização da janela, use a mesma sessão. Atualize apenas a fonte de `invite-shop-admin`. Reinicie somente as funções. Evite o redeploy do Coolify.

```bash
aplicar_permissoes_aurset instalar
cp -p "$DEST" "$DEST.novo"
cat "$EDGE" > "$DEST.novo"
cmp "$EDGE" "$DEST.novo"
mv "$DEST.novo" "$DEST"
docker restart "$FN"
{ echo 'BEGIN READ ONLY;'; cat "$CHK"; echo; echo 'ROLLBACK;'; } |
  docker exec -i "$DB" psql -X -q -U postgres -d postgres -v ON_ERROR_STOP=1
```

## Aceite, limites e retorno

1. Confira a saúde das funções e da API e verifique a resolução da função de convite sem disparar e-mails. Confirme em ambiente de teste que um convite negado termina antes de buscar ou criar conta. Verifique também uma requisição autorizada no ambiente de teste.
2. Em duas lojas fictícias, teste duas contas com o mesmo papel e exceções opostas. Confira a agenda, os dados de clientes, os preços, os relatórios e os pontos pela API com a sessão de cada conta. Repita após suspender um vínculo, inclusive se houver um vínculo administrativo antigo. O usuário não pode acessar a outra loja.
3. Altere um serviço em sociedade igualitária e confira o aviso na outra conta. Repita com titular minoritário e profissional inscrito apenas para avisos. Verifique a ausência de edição administrativa, a marcação de leitura separada e a negação no servidor. Repita o cenário com parceiro e confira o limite da própria carteira.
4. Ao falhar antes do commit, interrompa a instalação. Depois dele, mantenha convites e acessos afetados suspensos até confirmar uma correção segura. Para voltar a função, restaure a fonte de `$B/invite-shop-admin` e reinicie apenas `$FN`, mantendo os convites suspensos até confirmar a compatibilidade. Para o banco, valide uma correção reversa em cópia isolada com o backup, preserve as reservas e alterações posteriores e só então programe a recuperação. Não substitua a base ativa por uma cópia antiga.
5. Registre a versão, a janela, o resultado e a pendência remanescente sem segredos ou dados de clientes. Avise a equipe de que perfis públicos sem conta ainda precisam ser vinculados por quem administra a loja.

Na preparação passaram 13 grupos de ensaios SQL com 297 verificações em PostgreSQL descartável, com dados fictícios, além dos 12 cenários de convite em `node --test supabase/tests/permissoes_convite.test.mjs` com dependências simuladas. Os componentes foram testados em navegador sem interface, em 320, 390, 768 e 1280 px. A conferência adicional `verificar_permissoes_instaladas.sql` precisa ser executada pelo operador. A função não foi testada no runtime Deno real.

Duas suítes antigas já falhavam sem esta migração. `agendamento_pelo_painel.sql` espera a integração automática de WhatsApp desativada. `google_calendar_push.sql` falha ao conferir o registro do evento enviado. O teste de vínculo Google por profissional passou. Mantenha essas duas falhas separadas do aceite de permissões e não reative o WhatsApp.
