# Contatos públicos por profissional e identidade dos ajustes

## Estado em 18/12/2026

Banco atualizado. A [migração](../supabase/migrations/20261218180000_contatos_publicos_profissional.sql) adicionou duas colunas opcionais em `public.staff` e manteve vazias as fichas antigas. A função de aprovação continua restrita. A função de perfil público exige o domínio canônico, uma loja ativa, a vitrine e a equipe visíveis e o profissional ativo.

## Uso

- Em **Equipe → Editar profissional → Contatos públicos**, a gestão pode informar WhatsApp e Instagram. O profissional pode fazer isso em **Ajustes → Meu perfil e link**. Os pedidos sujeitos à aprovação mostram o que mudou.
- A vitrine mostra os contatos da loja. Ao escolher o profissional ou abrir o link dele, aparecem também os contatos públicos dele. Números e perfis repetidos aparecem uma vez. Remover o valor do campo retira o respectivo contato profissional. O endereço é o da barbearia.
- O número de acesso continua independente. O WhatsApp abre uma conversa por link. Nenhuma mensagem é enviada pela plataforma.
- **Ajustes → Pontos** herda o tema do painel. A rota de pontos aberta sozinha continua responsável pela própria identidade.

## Verificação e operação

1. Antes de instalar em outra base, conferir que as duas colunas ainda estão ausentes, fazer backup privado com pg_dump e conferir o catálogo com pg_restore -l. A migração verifica os trechos das funções que serão atualizados.
2. Em banco descartável com a estrutura anterior, executar a migração e os [testes com duas lojas fictícias](../supabase/tests/contatos_publicos_profissional.sql) na mesma transação. Encerrar com ROLLBACK. Com a base já atualizada, executar somente o teste entre BEGIN e ROLLBACK.
3. No ambiente de destino, ensaiar a migração em transação com reversão, conferir os privilégios e então aplicar uma vez em transação. A própria migração pede ao PostgREST a atualização do esquema. Nenhum contêiner precisa de reinício.
4. Conferir a troca de profissional na vitrine e o link dedicado. Alternar Aparência, Pontos e Agendamento nos modos claro e escuro, com e sem a paleta neutra da plataforma. Conferir a cor de ação também nas janelas.
5. Para reverter a interface, a versão anterior pode conviver com as duas colunas vazias ou preenchidas. Se for necessário retirar a divulgação, restaurar as definições anteriores das duas funções a partir do backup, preservando os contatos salvos e as permissões.

Na Aurset, o ensaio em banco descartável comprovou a edição da própria ficha, o bloqueio de alteração de colega e de outra loja, a remoção de contatos, os pedidos antigos e a ocultação de perfis inativos ou privados. Na base de destino foram conferidas as permissões e a ausência de valores após a instalação, sem criar cadastros de teste.
