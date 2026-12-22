# Operação dos e-mails da Aurset

**Convite opcional de equipe (22/12/2026).** Com a função atualizada, o cadastro começa com **Enviar convite por e-mail agora** desligado. Nesse modo, nenhum link de convite é gerado e nenhum convite entra na fila. Em **Convite por e-mail**, consulte a última tentativa e envie ou reenvie quando necessário. A fila bloqueia a repetição enquanto houver um envio em andamento. A escolha abrange o convite à equipe e mantém os avisos administrativos. Links de cancelamento privativos do Google Agenda ficam fora de todas as mensagens da Aurset.

O acesso à conta usa **Aurset**. Agendamentos e convites usam o nome da loja. O endereço permanece `noreply@aurset.app`. Abertura de e-mail é um sinal de carregamento de imagem, sem garantia de leitura. Aceite do SMTP significa que o servidor recebeu a mensagem para entrega.

## Instalação e verificação

1. Fazer backup do banco, das funções instaladas, do arquivo de ambiente e da composição do serviço. Guardar na VPS com acesso restrito. Conferir as versões em uso.
2. Executar `bash scripts/verificar.sh` e conferir as funções com `deno check --no-lock --no-config supabase/functions/email-dispatch/index.ts supabase/functions/invite-shop-admin/index.ts`. No banco descartável com todas as migrações, executar os testes SQL de `equipe_sem_dono`, `fila_email_despacho`, `email_outbox_recovery` e `abertura_avisos`, cada um em transação revertida.
3. Instalar a migração `20261222180000_recuperacao_email_dentro_do_prazo.sql`. Depende de `20261125010000_email_sem_reenvio_incerto.sql`. Conferir os arquivos `index.ts`, `mensagem.ts` e `fila.ts` de `email-dispatch` e o `index.ts` de `invite-shop-admin`. Reiniciar apenas as funções, com a fila ociosa. Testar rejeição sem credencial e chamada de serviço com fila vazia.
4. Em uma VPS com Docker, systemd e rede do projeto Supabase, instalar `scripts/vps/aurset-email.sh` como `/usr/local/sbin/aurset-email` (root, modo 700) e as duas unidades `aurset-email@.*` em `/etc/systemd/system/`. Executar `systemctl daemon-reload` e `systemctl enable --now "aurset-email@$site.timer"`, em que `site` é o identificador do projeto Compose. Conferir o resultado da unidade e o próximo disparo. A chave do serviço circula apenas pela entrada do curl na rede interna.
5. Publicar os cinco arquivos de `public/email` e conferir seus hashes nas URLs do Auth. Atualizar `SMTP_SENDER_NAME` e `MAILER_SUBJECTS_*` do Auth. O assunto de acesso deve servir para código e link. Conferir a configuração resolvida contra a ativa, recriar só o Auth e verificar a saúde. O modelo de acesso usa o campo `.Barbearia` do Auth personalizado da Aurset.
6. Verificar a fila por contagem e estado. Nunca imprimir destinatários, links de acesso, tokens ou conteúdo do e-mail. O temporizador só chama o envio se houver pendência vencendo. A rotina por minuto mantém as recorrências e a recuperação de tentativas antigas.

## Falhas e retorno

- Cada processo reserva uma mensagem por vez. Falha de preparação pode voltar à fila conforme os limites do banco. Entrega incerta exige conferência antes de qualquer reenvio. Se o SMTP confirmou, repetir apenas a baixa da mesma tentativa.
- Para desfazer, desabilitar o temporizador com `systemctl disable --now "aurset-email@$site.timer"` e aguardar o término de qualquer envio. Restaurar as funções anteriores e a definição salva de `claim_email_outbox(integer)`. Restaurar apenas os seis campos do Auth e os modelos anteriores e recriar somente os serviços modificados. Conferir a fila antes de retomar. Preservar tentativas e identificadores de deduplicação.

## Fotos e ícones

Os avisos usam o catálogo da agenda. A foto e o ícone do serviço são alternativas. Imagens de serviços enviadas pela loja só podem vir da pasta pública dela. Se o catálogo ficar indisponível, o envio continua com o texto original. O destinatário pode bloquear imagens sem perder dados de acesso ou de horário.

Ao alterar o catálogo, executar `node scripts/gerar-recursos-email.mjs` na raiz e versionar os PNGs em `public/email/icones` e o índice `catalogo.json`. Publicar as imagens e os modelos de acesso antes da função. Instalar também `ilustracao.ts` e `catalogo.json` ao lado de `mensagem.ts` em `email-dispatch`. Um aviso usa apenas os arquivos selecionados.
