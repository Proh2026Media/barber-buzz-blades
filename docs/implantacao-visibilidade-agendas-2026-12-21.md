# Visibilidade das agendas por profissional

**Entrega de 21/12/2026 para a TI da Aurset.** Base do repositório `Proh2026Media/barber-buzz-blades` em `f4a94d370219ca2e923d1502c19b9471fa713841`. O envio ao GitHub distribui o painel. A ativação dos novos controles depende da migração do banco. O pacote não contém credenciais ou cadastros de clientes.

## Como configurar

Em **Ajustes → Equipe e sociedade → Pessoas e papéis → Permissões por pessoa**, selecione quem vai consultar a agenda. Na gestão da plataforma, abra **Equipe e sociedade** da unidade. A pessoa precisa de um vínculo ativo com conta na loja. Só quem administra permissões pode editar o acesso de outra pessoa.

Escolha o padrão dessa pessoa para as outras agendas. Depois escolha as exceções, uma por profissional, e salve. Por exemplo, Ana pode consultar a agenda de Beto e ver apenas a ocupação de Clara. As escolhas de Beto sobre a agenda de Ana permanecem independentes. A próxima pessoa cadastrada na loja herda a regra padrão de cada observador.

| Nível           | O que aparece no painel                                                                                                 |
| --------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Privado         | A agenda do colega fica oculta.                                                                                         |
| Disponibilidade | Horários livres e ocupados, sem cliente, serviço, valor ou motivo da pausa individual.                                  |
| Compartilhado   | Horário, cliente e serviço para consulta, sem ficha, valor ou alteração.                                                |
| Gestão          | Pode agendar, confirmar, concluir e cancelar naquela agenda. O acesso à carteira e ao financeiro segue regras próprias. |

- O parceiro profissional começa em **Disponibilidade**. O contratado começa em **Privado**. A própria agenda continua sob gestão do profissional. A administração da plataforma mantém o acesso de suporte.
- A exceção por agenda prevalece sobre o padrão escolhido para a pessoa. Sem padrão individual, valem as permissões individuais anteriores e do papel. Uma concessão anterior de gestão geral continua valendo até ser restringida. Uma negativa individual anterior continua em Privado. Revise as concessões preexistentes na implantação.
- Titulares sem maioria numa sociedade com controlador podem no máximo consultar agendas dos colegas. A restrição de uma agenda também impede usar a visão geral das fichas para recuperar os dados omitidos. Delegar Gestão por agenda, por si só, não concede acesso geral.
- O controle é interno. O agendamento público continua mostrando os horários disponíveis ao cliente. Um cliente que também faz parte da equipe mantém seus próprios agendamentos. As novas cópias no Google respeitam o acesso. Eventos exportados anteriormente permanecem no calendário de destino.
- O servidor recalcula os níveis a cada pedido e rejeita gravações após revogação. A aba Agenda recarrega ao voltar ao foco e a cada 30 segundos enquanto visível. Dados já recebidos podem aparecer até a atualização. As alterações de permissões usam os avisos internos da equipe.

## Ordem da instalação

1. Na pasta extraída, confira `sha256sum -c SHA256SUMS` ou `shasum -a 256 -c SHA256SUMS`. Em caso de divergência pare. Confirme a publicação do painel desta entrega.
2. Confira a versão do banco e da função de convite. Se faltar a migração `20261219140000_permissoes_individuais.sql`, siga primeiro o [guia das permissões individuais](implantacao-permissoes-individuais-2026-12-20.md), inclusive a instalação de `invite-shop-admin`. Se o banco já recebeu a base, confira a função e o verificador anterior sem repetir a migração. Só a atualização da função exige reiniciar o contêiner de funções.
3. Para esta etapa basta a migração `20261221143000_visibilidade_agendas.sql`. Se já houver `agenda_levels` ou `get_shop_agenda_view`, confira o verificador desta versão e o histórico antes de prosseguir. Não reaplique a migração. Uma instalação parcial ou uma definição diferente das funções de reserva exige verificar a compatibilidade.
4. Em cópia isolada do banco, aplique a migração e execute os testes abaixo. Confirme o retorno do backup antes da janela operacional. Use Bash na raiz do pacote e defina `DB` na sessão com o contêiner PostgreSQL conferido para cada ambiente. Proteja os backups.

```bash
set -euo pipefail
umask 077
test -n "$DB"
SQL=supabase/migrations/20261221143000_visibilidade_agendas.sql
BASE=supabase/tests/verificar_permissoes_instaladas.sql
CHK=supabase/tests/verificar_visibilidade_instalada.sql
test -s "$SQL" && test -s "$BASE" && test -s "$CHK"
banco_agendas_aurset() {
  docker exec -i "$DB" psql -X -q -U postgres -d postgres -v ON_ERROR_STOP=1
}
validar_agendas_aurset() {
  { echo 'BEGIN READ ONLY;'; cat "$BASE"; echo; cat "$CHK"; echo; echo 'ROLLBACK;'; } | banco_agendas_aurset
}
aplicar_agendas_aurset() {
  case "$1" in
    ensaio|instalar) ;;
    *) return 2 ;;
  esac
  {
    echo "BEGIN; SET LOCAL lock_timeout='2s'; SET LOCAL statement_timeout='15s';"
    echo 'SET LOCAL search_path=public,extensions;'
    cat "$BASE"; echo
    cat "$SQL"; echo
    cat "$CHK"; echo
    if [ "$1" = instalar ]; then echo 'COMMIT;'; else echo 'ROLLBACK;'; fi
  } | banco_agendas_aurset
}
```

**Somente no banco de ensaio**, use as funções acima com uma cópia descartável já preparada com a base. Os cenários criam contas fictícias. Nunca execute esses cenários em produção.

```bash
aplicar_agendas_aurset ensaio
aplicar_agendas_aurset instalar
validar_agendas_aurset
for caso in permissoes_individuais visibilidade_agendas convite_boas_vindas_papeis papeis_atuais_e_fuso; do
  { echo 'BEGIN;'; cat "supabase/tests/$caso.sql"; echo; echo 'ROLLBACK;'; } | banco_agendas_aurset
done
```

**Na janela de instalação autorizada**, confira de novo o destino e redefina as funções acima na sessão do ambiente real. Evite mudanças concorrentes durante a validação. Antes de confirmar a instalação, confira o backup e os dois avisos de aprovação do ensaio. Os verificadores consultam apenas metadados. Qualquer erro interrompe a transação.

```bash
B="$(mktemp -d /root/aurset-agendas.XXXXXXXX)"
docker exec "$DB" pg_dump -U postgres -d postgres -Fc > "$B/antes.dump"
docker exec -i "$DB" pg_restore -l < "$B/antes.dump" >/dev/null
sha256sum "$B/antes.dump" > "$B/antes.sha256"
aplicar_agendas_aurset ensaio
```

Após a conferência, na mesma sessão, execute uma vez.

```bash
aplicar_agendas_aurset instalar
validar_agendas_aurset
```

## Aceite e retorno

Use duas contas distintas de homologação e duas lojas. Confira o padrão nos dois sentidos. Mude apenas um sentido para Compartilhado. Confira o nome e o serviço sem botões de edição. Conceda Gestão e teste uma reserva fictícia na unidade de homologação. Revogue para Privado, atualize a aba e confirme que a agenda desapareceu e uma ação aberta anteriormente é recusada. Confirme a ausência de mudanças na segunda unidade e o aviso no painel.

Antes do commit da transação, uma falha desfaz o ensaio. Se houver falha após a instalação, isole o painel afetado, preserve as alterações posteriores e mantenha os limites no banco. Reverta a interface separadamente se necessário. Restaure o backup primeiro em banco isolado e faça a reconciliação antes de trocar a base ou restaurar definições. A versão anterior não representa as exceções por agenda. Reavalie os acessos antes de reabrir o painel.
