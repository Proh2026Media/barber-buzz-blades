# Produtos e vendas por barbearia

Base do projeto `5d597117`. A migração `20261222235000_produtos.sql` foi aplicada na VPS com backup privado, ensaio revertido e piloto exclusivo na Loja Teste B em 22/12/2026, horário de Brasília. Não reaplicar a migração. A opção de distribuição fica no banco e independe das escolhas de cada loja.

## Como usar

1. A gestão entra em **Ajustes → Produtos e vendas**. Escolhe estoque da barbearia, estoque dos parceiros ou os dois. Balcão, ofertas e comissões são opções distintas. Nenhuma é ativada pela distribuição do sistema.
2. Em **Ajustes**, habilita os profissionais que vendem ou oferecem itens compartilhados. A regra de cada vendedor pode ser sem comissão, valor fixo por unidade, percentual da venda ou percentual da margem positiva. Alterações de configuração e de vendedores geram os avisos administrativos existentes.
3. Em **Estoque → Novo produto**, informa nome, preço, custo, saldo e mínimo. Pode adicionar foto por link HTTPS, marca, código, descrição e serviços que oferecem o produto. Uma movimentação avulsa exige motivo. O histórico mostra até 100 movimentos recentes.
4. Em **Vender**, confirma a quantidade e o pagamento presencial. A gestão pode registrar venda direta ou indicar quem vendeu. Um profissional autorizado registra a própria venda. O sistema registra a operação e calcula comissão. Cobranças e repasses ficam fora deste fluxo.
5. O cliente identificado pode incluir até cinco produtos diferentes na revisão do horário, uma unidade de cada. A retirada é opcional. Para uma série, só vale no primeiro atendimento. A reserva do produto acontece junto com a confirmação do horário. Se o preço ou o saldo mudarem, a confirmação inteira é desfeita e o cliente revisa novamente.
6. Em **Retiradas**, a equipe confere a referência do horário e registra a venda ou devolve o item. O cliente pode desistir só do produto em seu horário. Falta, cancelamento, exclusão ou mudança de serviço, profissional, cliente ou unidade liberam itens pendentes. Mudar apenas a data mantém a reserva. Uma venda concluída permanece no histórico.
7. **Vendas** traz acumulado por profissional, comissão e as 100 vendas mais recentes. Os custos e a margem da loja são restritos. O valor do serviço, a participação societária e os pagamentos do agendamento continuam separados.

## Controle no banco

- O esquema privado `estoque_aurset` não concede acesso direto aos papéis do aplicativo. As quatro funções públicas exigem conta autenticada. O agendamento continua com as políticas atuais, inclusive prazo temporário, link individual, rodízio e série.
- A gestão exige administrador da plataforma ou dono/sócio com as permissões de gestão de funcionamento, serviços e relatórios financeiros. Habilitar vendedores exige também gestão de equipe. Sócio minoritário fica em consulta. Apenas o parceiro habilitado para gerir os próprios serviços administra seu estoque pessoal. A identidade é vinculada ao membro, ao usuário, ao profissional e à loja. Trocar o usuário da ficha não transfere a carteira.
- O estoque disponível é o físico menos o separado. As operações de saldo bloqueiam a linha, e a chave da tentativa protege contra reenvio. Custo, preço, nome e regra ficam guardados na reserva. A comissão só nasce na venda ou retirada. Valores monetários são inteiros em centavos e percentuais usam centésimos de ponto percentual.
- Para desativar um estoque ou produto, conclua ou devolva as retiradas pendentes. Desativar as ofertas impede novas reservas sem apagar as existentes. Histórico e produtos continuam guardados.

## Validação e operação

Foram executados os 868 testes da aplicação, tipos, lint, formatação, montagem e 35 verificações SQL com os cenários de produtos, reserva temporária, permissões e cancelamento. As telas foram testadas com dados fictícios e banco local a 320, 390, 768 e 1320 px. O piloto na VPS usou uma transação com profissional e cliente fictícios na Loja Teste B, sem cobrança ou envio. A reversão manteve os cinco agendamentos prévios e deixou zero registros do ensaio.

| Arquivo                                           | SHA-256                                                            |
| ------------------------------------------------- | ------------------------------------------------------------------ |
| `supabase/migrations/20261222235000_produtos.sql` | `7c5acd9e575cef8d0e4d963740819930fc2ec32cc130031c558c1e0f57856c47` |
| `supabase/tests/produtos.sql`                     | `0dfc4b6677e9654d962f106e70d918f2544bc278a4df0e4a1d1ba30eed760a93` |
| `supabase/tests/produtos_loja_teste_b.sql`        | `0f588b8c7d8c9301269e2c3e67a0154e0040abebc6ee159a0e21c0f07c2f8456` |

Em uma base nova, confirmar o identificador da Loja Teste B, fazer backup privado com `pg_dump -Fc` e validar a leitura completa com `pg_restore -f /dev/null`. Usar `psql -X -v ON_ERROR_STOP=1` na VPS. O ensaio abaixo é exclusivo para uma base sem o esquema novo. O teste geral `produtos.sql` é para banco de desenvolvimento.

```sql
begin;
set local lock_timeout='2s';
\i supabase/migrations/20261222235000_produtos.sql
\i supabase/tests/produtos_loja_teste_b.sql
rollback;
```

Após o ensaio, aplicar só a migração em transação única, com limite de espera de dois segundos. Executar o piloto de novo entre `BEGIN` e `ROLLBACK`. A regra inicial aceita só a loja de teste pelo identificador. Publicar a interface verificada e conferir as rotas antes de mudar a distribuição. A consulta abaixo informa o estado efetivo.

```sql
select geral, piloto is not null as piloto_configurado from estoque_aurset.liberacao;
select count(*) as lojas_ativas, count(*) filter(where estoque_aurset.liberada(id)) as disponiveis
from public.barbershops where status='active';
```

A transição após o piloto altera exclusivamente a distribuição. Não reaplicar quando `geral` já for verdadeiro.

```sql
begin;
set local lock_timeout='2s';
do $liberar$
begin
 if exists(select from public.barbershops b where b.slug<>'loja-teste-b' and estoque_aurset.liberada(b.id))
    or not exists(select from public.barbershops b join estoque_aurset.liberacao l on l.piloto=b.id where b.slug='loja-teste-b' and not l.geral)
    then raise exception 'Liberação fora da etapa de piloto'; end if;
 update estoque_aurset.liberacao set geral=true where unica and not geral;
 if exists(select from public.barbershops b where b.status='active' and not estoque_aurset.liberada(b.id))
    then raise exception 'Unidade ativa sem acesso'; end if;
end $liberar$;
commit;
select 'lojas ativas',count(*),'acesso disponível',count(*) filter(where estoque_aurset.liberada(b.id))
from public.barbershops b where b.status='active';
select 'configurações habilitadas',count(*) from estoque_aurset.opcoes where compartilhado or individual or balcao or ofertas or comissoes;
```

Para interromper a distribuição, conferir as retiradas pendentes antes de restringir acesso. Em emergência, `update estoque_aurset.liberacao set geral=false where unica;` retorna ao piloto sem apagar registros. Cancelamentos e devolução pelo cliente preservam a liberação das unidades. Para retornar a interface, reverter o commit pelo fluxo normal. Não excluir tabelas nem restaurar o banco por cima de vendas posteriores.
