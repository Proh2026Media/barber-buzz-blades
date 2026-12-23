#!/usr/bin/env bash
# A chamada não executa a fila de envios ao Google.
set -euo pipefail
site=$1
[[ "$site" =~ ^[a-z0-9-]+$ ]] || exit 2
# Somente o gateway da mesma rede Docker. Sem arquivo de credencial,
# argumentos com segredo, redirecionamentos ou saída do corpo no diário.
ip=$(docker inspect -f "{{(index .NetworkSettings.Networks \"$site\").IPAddress}}" "supabase-kong-$site")
[[ "$ip" =~ ^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$ ]] || exit 1
docker exec "supabase-edge-functions-$site" sh -ec '
  test -n "$SUPABASE_SERVICE_ROLE_KEY"
  printf "Authorization: Bearer %s\napikey: %s\n" "$SUPABASE_SERVICE_ROLE_KEY" "$SUPABASE_SERVICE_ROLE_KEY"
' | curl --disable --fail --silent --show-error --max-time 55 --connect-timeout 4 \
  --noproxy '*' --header @- --header 'Content-Type: application/json' \
  --data '{}' --output /dev/null "http://$ip:8000/functions/v1/google-agenda-leitura"
