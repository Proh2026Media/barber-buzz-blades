# Oportunidades da Aurset | implantação e piloto

## Escopo

Pacote técnico interno da versão de 25/12/2026, preparado em 24/12. Aplicação exclusiva pelo agente da VPS. Base do desenvolvimento em `9163f6f1b9d0a117f7ee9a1a69d84bae62212672`. A publicação do site entrega o código da interface. O banco é uma operação independente. Enquanto as funções não existirem, os painéis novos permanecem ocultos. O cliente antigo pode continuar usando o catálogo e a medição anterior.

Após aplicar o lote, **nenhuma loja ganha contato automático ou cobrança**. O responsável escolhe os módulos em Agenda → Oportunidades → Escolher recursos. Antes da primeira escolha o formulário abre diretamente. Direção da Aurset fica em Relatórios do administrador da plataforma. Não preencher preços nem dados comerciais fictícios em produção.

## Preparação pelo agente da VPS

1. Conferir o commit e os hashes do pacote. A raiz deve conter somente o lote esperado, o guia, testes, o plano de reversão e o manifesto. Em uma cópia do repositório conferir se a lista bate antes de executar. Confirmar conexão ao banco certo sem imprimir URLs privadas, chaves, registros de clientes ou tokens.
2. Verificar as migrações anteriores, inclusive permissões individuais, métricas da vitrine, Google por profissional, estoque, proteção de horários, comunicação e fila com `start_email_smtp`. Confirmar as assinaturas de `public.site_visita(text,text,uuid,text,boolean,boolean,boolean)`, `public.produtos_ofertas(uuid,uuid,text)` e `public.purge_customer_usage()`. Se o esquema `inteligencia` já existir ou houver divergência, reconciliar a versão instalada antes de prosseguir. Não reaplicar este lote.
3. Fazer backup consistente, verificar restauração isolada e guardar o arquivo em local protegido. Guardar também as três definições anteriores, os privilégios e a revisão do site. Medir fila de e-mails e latência da grade antes de mudar. Não alterar credenciais, contas, eventos do Google ou o escopo de acesso do PostgREST.
4. Usar um banco descartável restaurado e isolado de rede, SMTP e processos agendados. Não rodar testes em produção. O ensaio local usou PostgreSQL em memória com funções de autenticação simuladas. A restauração real valida diferenças de extensões, permissões, dados, concorrência e carga.

## Como testar e instalar

Execute na raiz do pacote com Bash. `DB_TESTE` é o nome do container isolado. Defina `DB` somente para o banco de destino depois da homologação. Não enviar a saída do banco com dados privados.

```bash
set -euo pipefail
export LC_ALL=C
sha256sum -c SHA256SUMS
arquivos=(supabase/migrations/20261225*_inteligencia*.sql)
test "${#arquivos[@]}" -eq 10
banco() {
  docker exec -i "$1" psql -X -U postgres -d postgres -v ON_ERROR_STOP=1
}
lote() {
  printf '%s\n' "BEGIN;" "SET LOCAL lock_timeout='5s';"
  for f in "${arquivos[@]}"; do
    cat "$f"
    printf '\n'
  done
  printf '%s;\n' "$1"
}
lote ROLLBACK | banco "${DB_TESTE:?}"
lote COMMIT | banco "$DB_TESTE"
for f in supabase/tests/inteligencia_*.sql; do
  { echo 'BEGIN;'; cat "$f"; printf '\nROLLBACK;\n'; } | banco "$DB_TESTE"
done
```

Os dez arquivos devem entrar em ordem crescente em **uma transação**. A função de configuração usa a permissão de estoque criada no mesmo lote. A operação de vitrine move a implementação anterior para um esquema privado e preserva a assinatura pública. A rotina de limpeza mantém a limpeza anterior. O catálogo de produtos sinaliza autorização ao novo cliente. Sem alterações de container, variáveis ou funções de borda.

Em homologação, repetir também os testes originais de site, produtos, reserva temporária e bloqueio do Google, cada um em sua transação. Testar o procedimento de suspensão abaixo em uma segunda cópia. Conferir a saída quando houver duas revisões concorrentes da mesma vaga, troca de conta, autorizações revogadas e fila parada. Fazer uma marcação com os recursos desligados. Validar consentimento e recusa da visita anônima. Confirmar que a recusa preserva o agendamento.

Somente com o ensaio aprovado, backup validado e janela de mudança autorizada, executar no destino com as funções de shell acima.

```bash
test "${DB:?}" != "${DB_TESTE:?}"
lote COMMIT | banco "$DB"
```

Registrar o lote no controle normal da VPS. Conferir a recarga do esquema e as políticas. Não expor o esquema privado. A tabela de configuração começa vazia. O serviço deve continuar abrindo tanto o agendamento anônimo quanto o autenticado. Verificar se a rotina diária `public.purge_customer_usage()` já está agendada e executando. O lote não cria agendamento concorrente.

## Piloto e critérios de aceite

- Em uma cópia da Loja Teste B, escolher primeiro Agenda e conferir as permissões de gestor, parceiro, conta comum e outra loja. Usuário em modo demonstração não deve consultar o banco. Sem vínculo válido, nenhum dado da equipe deve aparecer. Um parceiro com acesso ao próprio desempenho vê a sua carteira. Dados agregados da loja exigem o conjunto de permissões gerenciais. Alterar configuração também exige gerenciar operações. Escolher Resultados não habilita o módulo de estoque.
- Verificar o fuso da loja e o encerramento dos atendimentos. Para a presença contar, exigir conclusão com responsável, término válido e ausência de marcação de falta. Minutos liberados começam com o diagnóstico ativo. Conferir dois cancelamentos na mesma faixa, uma restauração e uma remarcação parcial. A revisão semanal compara duas semanas fechadas e permite até três decisões para a semana seguinte. Não inserir dados de clientes nas decisões.
- Com o canal de saída isolado, simular dois pedidos para o mesmo horário, dois revisores, perda da vaga, expiração e retirada de permissão. Só o pedido compatível da vez deve produzir proposta. O e-mail depende de revisão, aprovação, permissão de marketing, endereço confirmado e autorização específica. A equipe não recebe endereço de e-mail pelo relatório. Desativar e reativar o módulo não pode reabrir um pedido antigo. Revalidar antes de iniciar SMTP. A rotina de espera já existente continua separada. Não prometer exclusividade da vaga.
- Em Minha conta → Meus dados e privacidade, conferir o controle de retorno. Testar três datas válidas, horários incompatíveis, recorrência ativa, reserva futura, outro estabelecimento e leitura do Google vencida. Cada e-mail requer nova aprovação. Não enviar comunicação real durante o piloto técnico.
- Verificar supressão de grupos pequenos, ausência de informação pessoal nas campanhas e a separação entre falha, bloqueio temporário e falta de vaga. Medir somente buscas explícitas de visitas autorizadas. As respostas da conta sem vínculo comprovado com a loja ficam fora. Conferir as retenções e a exclusão ao retirar permissão. Exposições transitórias duram até um dia, observações de visita e retorno até 90 dias, liberações até 180 dias depois do horário, conforme a rotina de limpeza. Conferências financeiras, decisões e registros administrativos seguem a política da operação. A revisão de retenção desses registros deve preceder o piloto real.
- Para estoque, validar separadamente estoque particular e compartilhado, comissão, prazo de reposição, retirada e conferência de valores. Uma cotação não prova recebimento. O painel de direção registra custos, receita e tempo informados. Não cria pagamentos.
- Observar carga da agenda, fila, recusas e duração das consultas. Interromper em caso de vazamento entre contas, divergência de agenda, indisponibilidade ou aviso duplicado. Se a implantação ficar estável, planejar o piloto comercial com uma loja voluntária por 30 dias. Comparar turnos equivalentes e registrar as medidas antes de ampliar. O relatório de semanas mostra associação temporal. Teste controlado, validação de preço, atribuição causal, dados de faturamento externo e comparação entre empresas não são automáticos.

## Suspensão e reversão

Para uma única loja, retirar as opções afetadas no painel. A suspensão global abaixo é um procedimento emergencial para o lote completo já instalado. Ela guarda o histórico, desliga as opções, impede nova configuração, suspende a direção, desativa a coleta ligada à reserva e restaura os dois contratos originais de vitrine e ofertas. A limpeza e a validação da fila continuam. A função de vitrine é movida de volta, portanto o procedimento só pode ser aplicado uma vez. Verificar antes se nenhuma mudança posterior substituiu essas funções.

```bash
{ echo 'BEGIN;'; cat supabase/rollback/20261225100000_inteligencia.sql; printf '\nCOMMIT;\n'; } | banco "${DESTINO_DA_SUSPENSAO:?}"
```

Se necessário, restaurar a versão anterior da interface pela rotina de publicação do projeto. Conferir agenda, ofertas, acessos e avisos que já entraram na fila. Nunca reenviar itens com entrega incerta. Se for preciso restaurar o banco inteiro, conciliar antes todas as escritas posteriores ao backup. Para reativação após suspensão global, preparar uma migração corretiva sobre o estado preservado. Registrar o resultado, a hora, os hashes e a decisão sobre o piloto em P-124.
