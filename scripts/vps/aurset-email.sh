#!/usr/bin/env bash
# O processo por minuto continua como contingência e recupera envios interrompidos.
set -euo pipefail
site=$1
[[ "$site" =~ ^[a-z0-9-]+$ ]] || exit 2
pendente=$(docker exec "supabase-db-$site" psql -XqAt -U postgres -d postgres -v ON_ERROR_STOP=1 -c "
  begin read only;
  set local statement_timeout='2s';
  select exists(select 1 from public.email_outbox
    where status='pending' and scheduled_at<=now() and attempts<5);
  commit;")
[[ "$pendente" != f ]] || exit 0
[[ "$pendente" == t ]] || exit 1

# Somente o gateway da mesma rede Docker. Sem arquivo de credencial,
# argumentos com segredo, redirecionamentos ou saída do corpo no diário.
ip=$(docker inspect -f "{{(index .NetworkSettings.Networks \"$site\").IPAddress}}" "supabase-kong-$site")
[[ "$ip" =~ ^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$ ]] || exit 1
docker exec "supabase-edge-functions-$site" sh -ec '
  test -n "$SUPABASE_SERVICE_ROLE_KEY"
  printf "Authorization: Bearer %s\napikey: %s\n" "$SUPABASE_SERVICE_ROLE_KEY" "$SUPABASE_SERVICE_ROLE_KEY"
' | curl --disable --fail --silent --show-error --max-time 55 --connect-timeout 4 \
  --noproxy '*' --header @- --header 'x-aurset-fila: rapida' --header 'Content-Type: application/json' \
  --data '{}' --output /dev/null "http://$ip:8000/functions/v1/email-dispatch"
