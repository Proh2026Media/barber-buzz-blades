# Prontidão da Aurset em 23/12/2026

Base `e22875d` em `Proh2026Media/barber-buzz-blades`, ramo `main`. O banco, o leitor e o monitor deste pacote já foram aplicados na VPS. Não reaplicar as migrações em produção. A publicação da interface segue o fluxo do repositório.

## Resultado e operação

Na Externa, o administrador da plataforma opera a loja e pode delegar em **Acessos → Gerentes de conta → Vincular gerente**. A atribuição é por estabelecimento, pode ser revogada e não transfere propriedade, percentuais nem a conta de um profissional. Em **Ajustes → Equipe**, na loja gerenciada, o administrador pode aprovar ou recusar propostas de identidade de um gerente. Não pode aprovar a própria proposta. Não foram criados vínculos reais nem enviados convites.

O painel em **Barbearias → Externa → Sincronização da planilha** diferencia linhas pendentes de reservas existentes que coincidem com eventos. Cada reserva conta uma vez mesmo quando há vários eventos. Início e fim iguais não provam que é a mesma pessoa. Conferir a linha e as fontes autorizadas antes de decidir. Nunca mesclar clientes, cancelar reservas ou alterar agendas externas só pela coincidência de hora ou telefone.

- O Google passou a ser lido automaticamente em um serviço separado do envio. A cada ciclo de aproximadamente um minuto são selecionados até 12 vínculos, quatro leituras em paralelo, com renovação da autorização existente. Uma resposta incompleta preserva a cópia anterior. A fila é exclusiva do serviço e o destino é conferido por conta, estabelecimento, profissional e vínculo.
- A consulta cobre os sete dias anteriores e os 60 dias seguintes. As recorrências são expandidas. Eventos livres, cancelados e cópias identificadas da Aurset ficam fora do bloqueio. O fim do dia inteiro é exclusivo e segue a data civil da loja. Referências do Google em [eventos](https://developers.google.com/workspace/calendar/api/v3/reference/events) e [consulta paginada](https://developers.google.com/workspace/calendar/api/v3/reference/events/list).
- A disponibilidade, os prazos de 5 e 8 minutos, o balcão, as confirmações e as mudanças de horário consideram o intervalo ocupado e o preparo. Sem primeira leitura, com leitura anterior a 15 minutos ou além da janela coberta, a proteção recai sobre o profissional vinculado. Reservas existentes são preservadas. Uma mudança feita entre leituras pode demorar a aparecer.
- O espelho da Externa verifica definições dos gatilhos e continua recusando gatilhos desconhecidos. Na importação, evita disparar a publicação de eventos e a conversão do site. Mantém as proteções de estoque e chave de cancelamento. Mudanças em reservas futuras, com produtos ou entrega vinculada ficam para revisão. Ausência de linha não cancela o horário.
- A entrada direta em `/auth` volta a consultar a identidade da loja quando o proxy entrega a identidade da plataforma.

## Verificações de aceite

| Verificação | Evidência em 23/12, horário de Brasília |
| --- | --- |
| Banco isolado | 62 roteiros aprovados no PostgreSQL 15.8 e no PGlite. As nove falhas anteriores foram tratadas. Foram excluídos testes dos grupos desativados, do período exclusivo de piloto e de verificação de instalação. |
| Duas conexões concorrentes | Com contas fictícias na mesma vaga, uma confirmação, uma recusa e nenhum prazo remanescente. |
| Restauração | O arquivo completo do banco passou pela leitura e pela conferência de integridade. Oito tabelas foram restauradas em transação isolada em memória. As 23 reservas futuras da cópia de segurança coincidiram. Não foi uma simulação de recuperação completa da VPS. |
| Espelho | 13 testes Python e ensaio SQL com repetição, conciliação, contatos e monitor. Às 20h22, 1.551 linhas lidas, 19 criações, nenhuma edição das reservas anteriores. Às 20h25 e 20h30, zero criações e zero atualizações. |
| Google em leitura | Dois vínculos atualizados sem habilitar cópias. Nos sete dias a partir de 23/12, 24 eventos coincidiam com vagas antes da proteção. Após a importação, 453 opções de 11 combinações, 98 pares distintos de profissional e início e nenhum conflito ofertado com a agenda interna ou o Google na amostra. |
| Revisão | 10 linhas em horários ocupados, 3 telefones inválidos e 2 associados a contas. Um histórico com contato compartilhado em controle separado. Das 34 reservas futuras, 12 coincidem com o Google e 9 têm intervalo idêntico. Não somar os dois grupos. |

Passaram os 871 testes da aplicação, tipos, análise, formatação, compilação e verificação Deno. O piloto continua acompanhado até a revisão dos dados. Não foram habilitadas cobranças, vendas, comissões, escrita no Google ou mudanças de domínio. A Arena continua usando o subdomínio da plataforma. Não houve teste de entrega em dispositivo pessoal nem de funcionamento integral sem supervisão.

## Ordem de instalação para recuperação em ambiente compatível

A base requer PostgreSQL 15 com a estrutura do Supabase, as migrações anteriores, a conexão Google já autorizada, a função compartilhada `_shared/google.ts`, o gateway privado Docker, systemd e o leitor da Externa com referência privada já inicializado. As credenciais permanecem no ambiente de origem. Guardar a cópia do banco e das fontes em diretório restrito antes de qualquer troca. Usar os nomes dos contêineres da instalação.

```bash
set -euo pipefail
umask 077
bash scripts/verificar.sh
deno check --no-lock --no-config supabase/functions/google-agenda-leitura/index.ts supabase/functions/google-calendar-dispatch/index.ts
(cd scripts/externa && python3 -B -m unittest -q)
docker exec "$DB" pg_dump -U postgres -d postgres -Fc > "$backup/banco.dump"
docker exec -i "$DB" pg_restore --list < "$backup/banco.dump" > "$backup/inventario"
docker exec -i "$DB" pg_restore -f /dev/null < "$backup/banco.dump"
tar -cf "$backup/fontes.tar" -C "$funcoes" _shared/google-staff.ts -C "$externa" instalar.sql sincronizar.sql monitor.sql
```

1. Conferir os hashes abaixo. Ensaiar em uma base descartável sem rede ou dados de clientes. Executar os testes SQL em transações revertidas, incluindo `google_bloqueio_agenda.sql`, `personalizacao_assistida.sql` e `scripts/externa/teste.sql`. Na instalação de destino, ensaiar o SQL entre `BEGIN` e `ROLLBACK`, com `ON_ERROR_STOP`.
2. Aplicar a leitura, instalar os arquivos e executar um ciclo. Confirmar que as leituras se renovam e que as opções de cópia permanecem como estavam. O serviço usa o identificador da rede privada da instalação em `$site`. Nenhuma chamada ao despachante de eventos é necessária.
3. Aplicar a gestão e a disponibilidade apenas com as leituras conferidas. Testar a oferta antes de confirmar a transação. Não aplicar se a versão de origem das funções divergir. Para a Externa, reservar o intervalo entre ciclos do leitor, atualizar os gatilhos em uma transação e conferir o ensaio do lote antes de reativar o temporizador.

```bash
aplicar_sql() {
  docker exec -i "$DB" psql -X -q -U postgres -d postgres -v ON_ERROR_STOP=1 -1 -f - < "$1"
}
aplicar_sql supabase/migrations/20261223232000_leitura_agenda_profissional.sql
install -Dm644 supabase/functions/google-agenda-leitura/index.ts "$funcoes/google-agenda-leitura/index.ts"
install -m644 supabase/functions/_shared/google-staff.ts "$funcoes/_shared/google-staff.ts"
install -m755 scripts/vps/aurset-google-leitura.sh /usr/local/sbin/aurset-google-leitura
install -m644 scripts/vps/aurset-google-leitura@.{timer,service} /etc/systemd/system/
systemctl daemon-reload
systemctl start "aurset-google-leitura@$site.service"
systemctl enable --now "aurset-google-leitura@$site.timer"
```

Após a conferência das leituras, em uma instalação ainda sem as correções, o procedimento para o restante é o seguinte.

```bash
aplicar_sql supabase/migrations/20261223231000_gestao_assistida_e_pausas.sql
aplicar_sql supabase/migrations/20261223233000_disponibilidade_agenda_profissional.sql
systemctl stop aurset-externa-espelho.timer
aplicar_sql scripts/externa/instalar.sql
aplicar_sql scripts/externa/monitor.sql
install -m600 scripts/externa/{instalar,sincronizar,monitor}.sql "$externa/"
python3 -B "$externa/espelho.py" --ensaio
```

Conferir as contagens e a preservação das reservas. Com o ensaio aprovado, usar `systemctl enable --now aurset-externa-espelho.timer` e observar dois ciclos completos. A cada atualização do esquema conferir os gatilhos antes de liberar o espelho.

## Retorno e contingência

Em falha de leitura, manter a proteção de indisponibilidade, consultar o painel e conferir o resultado de `systemctl status` do serviço. Não ativar o envio ao Google como contingência. Suspender apenas o temporizador afetado se for necessária restauração. Manter sob conferência manual as agendas afetadas, preservando os horários internos. Recuperar as fontes salvas e, em transação conferida, as definições das funções, política e gatilhos anteriores. Ao restaurar o gatilho original que também processa exclusões, retirar somente a cópia de exclusão introduzida pelo pacote e ajustar o registro de proteção correspondente. Não substituir o banco inteiro sobre reservas posteriores. Retestar as consultas antes de reativar cada temporizador. O retorno da interface segue um commit de reversão verificado no ramo principal.

## SHA-256 dos arquivos da VPS

```text
df3af4d655be62fdbedccaefb2c751cc024f422af2ba762a8a28a5edbbe4b338  supabase/migrations/20261223231000_gestao_assistida_e_pausas.sql
7cabb85bfe142aebea1b7d0196f708b6c7c3e208aa695fb8ba6e95b360c67250  supabase/migrations/20261223232000_leitura_agenda_profissional.sql
12e1d8e6f7cedd4a53524e3b591b374fb72882b467e5c40207804ee53b8ad5f3  supabase/migrations/20261223233000_disponibilidade_agenda_profissional.sql
f4b26fe57f1dbf94619eafd2a2159e9c1563d8ec311fe9d1e1a80dad8eecd30b  supabase/functions/_shared/google-staff.ts
c75eb0febf1055fcf01a3decd1282c9bad7655d155919218e8940bcea42db6f9  supabase/functions/google-agenda-leitura/index.ts
2fe6c2acfd9827f1d9c08a3fafdc874237fc149ec191e505b1ea5e3b7d860090  scripts/externa/instalar.sql
6a25eacaf03eb464b37ca71529dc022c31a5d6c9425c9b1064d783e5ec180004  scripts/externa/sincronizar.sql
0becd5c8ffb0e60f6ae1aa3d72b50595684358c93a295997fd3171fb1c1e1e3d  scripts/externa/espelho.py
a90f07b1b194303bb1bd95ca94a6ca8923ea232bff00002b9cdc1b58681ef36b  scripts/externa/leitor.py
e2ffd9a1a39349e84ecdf0794b925923d567eabcd27fdd040a7dfe54aec81006  scripts/vps/aurset-google-leitura.sh
787860d08f96c03da12ca449e2166e6f56ab2b2154eb05a7aa50c52dd6203e28  scripts/vps/aurset-google-leitura@.service
583d994a04dc3fbdfdb5890c19914318d5a1fa05b9249edc48b08d554d8582ac  scripts/vps/aurset-google-leitura@.timer
e360faafc9c0a3873fe7848c248f1e95cf97db8f98339fee34990231942d3f9b  scripts/externa/monitor.sql
```
