# Convites opcionais e cancelamento pelo Google Agenda

## Ativação concluída em 22/12/2026

A versão `43b0b506` foi ativada com autorização do responsável. A instalação abaixo é o histórico da operação. **Não repetir a migração nesta base.**

- Antes da operação, passaram a checagem das duas funções, 14 testes específicos e 58 verificações no banco isolado. O backup ficou privado na VPS. Foram conferidos os arquivos, a leitura integral do dump e o ensaio em transação com reversão.
- A migração e as quatro fontes foram aplicadas com as filas livres. Só as funções reiniciaram. Os horários de início do banco e da autenticação permaneceram iguais. Ambas as funções rejeitaram requisições sem autenticação.
- O teste usou apenas a agenda principal do titular, na ficha dele na Arena — Testes, sem cliente real, convidados ou contato de terceiros. O evento privado foi criado na primeira tentativa. A página publicada abriu sem login. Manter preservou o horário. Confirmar gerou um único cancelamento com origem Google. O link deixou de funcionar, o horário foi liberado e o Google confirmou a retirada do evento.
- O vínculo de teste foi removido. A comparação dos vínculos confirmou os dois originais em leitura. O teste deixou uma reserva cancelada para conferência e nenhum convite, e-mail, push, bloqueio de horário, chave de cancelamento ou tarefa pendente. O envio de convites reais não foi testado a pedido do responsável.

## Pacote de instalação

Pacote de 22/12/2026 para o agente da VPS. Base do repositório `Proh2026Media/barber-buzz-blades` em `61076eac29f66db02ffd0f6d8454417ba9a98362`. Conferir os hashes abaixo antes da instalação. O site é publicado pelo fluxo de `origin/main`. Este pacote trata do banco e das funções. Não contém credenciais.

## Escopo

- A inclusão na equipe começa com o envio desligado. O acesso continua sujeito às mesmas aprovações. Um gestor autorizado pode consultar a situação do convite e enviar ou reenviar ao endereço atual do vínculo ativo. Chamadas antigas com `email` mantêm o envio anterior. Atualize o painel antes de testar o modo silencioso. A nova ação `defer` usa `member_email` e falha sem disparar e-mail em servidor antigo.
- Só a descrição de uma cópia privada do profissional no Google Agenda recebe o endereço de cancelamento. Uma cópia gerencial de outro profissional não o recebe. Quem obtiver o link, inclusive por encaminhamento, pode confirmar sem login até o início do atendimento. Abrir e manter são ações sem efeito na reserva. O registro usa origem `shop`, `google_link=true` e autor anônimo. O banco só guarda o resumo da chave.
- A regra se aplica a cópias futuras e atualizações normais. Não repovoar calendários, ativar cópia de horários, alterar vínculos ou enviar convites na implantação. Os vínculos em modo de leitura continuam assim. Não usar as agendas reais dos profissionais em testes. Nenhuma chave deve ser copiada para logs ou chamados.

## Conferência

Executar a partir da raiz do pacote ou do repositório correspondente.

```sh
sha256sum -c - <<'HASHES'
baa19e176ba14e534a78f8c6de981e11e87f63589f40ba4ddaa851bf9c40c530  supabase/migrations/20261222194500_cancelamento_google_agenda.sql
d531d5ce09b00b00f03a204afe4029ac81886e768c730f477ed64ab684688f90  supabase/functions/invite-shop-admin/index.ts
dadb047c243bccf71d6bd7119faeef43f5efe6f9b9b0b8c1bec06743e8bc17bd  supabase/functions/_shared/google-staff.ts
94fb2315962a10054b1c0d063f68489833fe7205d0ef2943a82f0c408953494b  supabase/functions/google-calendar-dispatch/index.ts
21a1e481f197304cb4d1f882578f81296d8414d02bc17a755bf2f0e38678c140  supabase/functions/_shared/google.ts
30fe0fd186fe629355298d87dc725e48868619bf943e42cdde466ced368229ab  supabase/tests/google_cancelamento.sql
14ce623358ecde02865e04b94a783aba529be3dd4f08a7be95e3c23d9b0e03f5  supabase/tests/convites_equipe.test.mjs
ec100223f626e330625c06717dabfb523e71802dc3df4f5a45aa095efa31bfb7  supabase/functions/_shared/google-staff.test.ts
33aa77b43c177b3798018ab4284e2d2f0d520baffe767fe4db3d72cce8f879c8  supabase/tests/google_agenda_profissional.sql
HASHES
```

Requer PostgreSQL 15 ou posterior com o esquema da Aurset, a agenda profissional de 18/12, permissões individuais, visibilidade de agendas, equipe sem dono e recuperação de e-mail de 22/12. Mantém as configurações do Google, do SMTP e do Supabase. Nenhuma variável nova. O código de entrega precisa da nova função SQL e da rota pública `/agenda/cancelar`.

Em ambiente de desenvolvimento com dependências existentes, rode `bash scripts/verificar.sh` e `deno check --no-lock --no-config supabase/functions/invite-shop-admin/index.ts supabase/functions/google-calendar-dispatch/index.ts`. Em banco isolado, aplicar a migração do pacote e rodar cada teste SQL em sua própria transação com `ROLLBACK`. Os testes criam contas e reservas fictícias. Nunca usar a base real para as massas de teste.

## Instalação na VPS

Defina `DB` como o container PostgreSQL, `FN` como o de funções e `VOL` como o diretório persistente de funções, todos do mesmo serviço. Execute em Bash, com a raiz do pacote como diretório de trabalho e usuário de operação autorizado. Não imprimir variáveis de ambiente de produção.

```bash
set -euo pipefail
umask 077
: "${DB:?}" "${FN:?}" "${VOL:?}"
sql() { docker exec -i "$DB" psql -X -qAt -U postgres -d postgres -v ON_ERROR_STOP=1 "$@"; }
mig=supabase/migrations/20261222194500_cancelamento_google_agenda.sql
files=(invite-shop-admin/index.ts _shared/google-staff.ts google-calendar-dispatch/index.ts _shared/google.ts)
(cd "$VOL" && sha256sum -c - <<'ANTES'
7316262283def22731a559c892616391d4267699205d1024638f310bad64b99f  invite-shop-admin/index.ts
90ea7223f437d852929bcea8becb416a1f997766dbc3cf3986a58bc551ad2e52  _shared/google-staff.ts
a063f8c4c67b7ce0638a3a60388800057aaf34b790a0099d02c1f7cc5ef28bd9  google-calendar-dispatch/index.ts
54269ca654fd4ee5dcafbec7db539eaa6dc2cad4df6742af2b29409c37832d03  _shared/google.ts
ANTES
)
test "$(sql -c "select to_regclass('public.google_cancel_keys') is null")" = t
backup=$(mktemp -d /root/aurset-convites-agenda.XXXXXXXX)
printf '%s\n' "$backup"
tar -C "$VOL" -cf "$backup/funcoes.tar" "${files[@]}"
docker exec "$DB" pg_dump -U postgres -d postgres -Fc >"$backup/banco.dump"
docker exec -i "$DB" pg_restore --list <"$backup/banco.dump" >/dev/null
sha256sum "$backup/"{funcoes.tar,banco.dump} >"$backup/verificacao"
# Ensaio estrutural sem dados fictícios em produção
{ echo "BEGIN; SET LOCAL lock_timeout='3s';"; cat "$mig"; echo "ROLLBACK;"; } | sql
test "$(sql -c "select to_regclass('public.google_cancel_keys') is null")" = t
```

Instale apenas em janela com as filas sem operações em trânsito. Interrompa a sequência se alguma verificação falhar. Primeiro confirme que a nova versão do painel e a página de confirmação estão acessíveis. Use o mesmo shell da etapa de backup.

```bash
test "$(sql -c "select (select count(*) from public.email_outbox where status='sending' or (status='pending' and scheduled_at<=now()+interval '30 seconds')) + (select count(*) from public.google_calendar_pushes where status in ('pending','sending')) + (select count(*) from public.google_staff_jobs where status in ('pending','sending'))")" = 0
{ echo "BEGIN; SET LOCAL lock_timeout='3s';"; cat "$mig"; echo "COMMIT;"; } | sql
test "$(sql -c "select public.google_cancel_via_link('invalido',false)->>'status'")" = unavailable
for file in "${files[@]}"; do
  dst="$VOL/$file"
  tmp=$(mktemp "$dst.XXXXXXXX")
  cp "supabase/functions/$file" "$tmp"
  chown --reference="$dst" "$tmp"
  chmod --reference="$dst" "$tmp"
  mv "$tmp" "$dst"
  cmp "supabase/functions/$file" "$dst"
done
docker restart "$FN" >/dev/null
for i in $(seq 1 45); do
  if test "$(docker inspect -f '{{.State.Health.Status}}' "$FN")" = healthy; then break; fi
  sleep 1
done
test "$(docker inspect -f '{{.State.Health.Status}}' "$FN")" = healthy
```

## Aceite e retorno

Conferir as versões, a saúde do serviço, o bloqueio de chamadas de convite sem sessão, a resposta genérica a chave inválida e a ausência de itens novos nas filas de convites e Google. Não chamar o despachante manualmente. Na interface, validar com dados fictícios os dois modos do convite, os estados de envio e o bloqueio de duplo clique. Validar também a troca de horário, a expiração e a segunda confirmação. A homologação com evento externo exige agenda de teste e autorização separada.

Em caso de falha do serviço, restaurar as quatro fontes a partir do backup conferido e reiniciar apenas as funções. Preservar o histórico de cancelamentos. Se necessário, desabilitar imediatamente o uso público das chaves. O bloqueio é reversível e não desfaz reservas já canceladas. Não restaurar o banco inteiro sobre reservas novas.

```bash
sha256sum -c "$backup/verificacao"
sql -c "revoke execute on function public.google_cancel_via_link(text,boolean) from public,anon,authenticated; notify pgrst,'reload schema';"
tar -C "$VOL" -xf "$backup/funcoes.tar"
docker restart "$FN" >/dev/null
```

Caso a transação SQL tenha falhado antes do `COMMIT`, a função não existe e a revogação é dispensável. Se voltar à função de convites anterior, a interface antiga envia ao cadastrar, e a nova interrompe pedidos silenciosos. A reversão do painel passa pelo fluxo normal do repositório com um commit de reversão verificado. Nunca executar envio forçado.
