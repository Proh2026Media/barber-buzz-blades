# Agenda da Aurset no Safari do iPhone

Esta pasta reproduz a prévia de 16/12/2026 de forma independente da aplicação. Quem faz o teste pode editar os arquivos em `fonte/` e recarregar a página. Os horários são simulados. A Externa é um exemplo de identidade, e o desenho deve funcionar para qualquer loja.

## Rodar no Mac

Na raiz do projeto, use Python 3.8 ou mais recente, sem instalar bibliotecas. Confira a reprodução inicial antes de alterar os arquivos.

```sh
python3 prototipos/agenda-iphone/previa.py --conferir
python3 prototipos/agenda-iphone/previa.py
```

Abra [a prévia](http://127.0.0.1:8787/) no Safari do Mac. Em **Desenvolvedor → Abrir Página Com**, selecione um iPhone do Simulador. Por padrão, o servidor escuta somente no computador local. Use `--endereco` com o IPv4 privado do Mac apenas em rede de confiança. Para sair, use Ctrl+C. Se a porta estiver ocupada, passe `--porta 8788` e troque o número no endereço.

O comando `--conferir` compara o HTML com a versão aprovada. Depois de editar, é esperado que o resultado mude. Para verificar o novo comportamento, use os ensaios e o Safari.

## Onde investigar

- [agenda.css](fonte/agenda.css) define as margens `--app-safe-*`, o recorte em `.foto` e `.imagem`, o enquadramento integral da fachada e a posição dos botões em `.barra`.
- [agenda.js](fonte/agenda.js) monta o cabeçalho. As funções `ajustarBarra` e `agendarBarra` coordenam a saída dos ícones com a rolagem e a mudança de altura da janela. O foco de teclado restaura os controles.
- [pagina.html](fonte/pagina.html) contém a configuração `viewport-fit=cover`. O servidor insere os estilos, imagens e scripts em memória, sem gerar cópias em disco.
- [exemplos.js](fonte/exemplos.js) separa a identidade e a agenda de cada exemplo. Troque entre 1, 2 e 24 profissionais em **Testar outra equipe** no fim da página. Os perfis do Estúdio Lume são fictícios.

Na aplicação, [ShopLanding](../../src/features/marketing/ShopLanding.tsx) e [PerfilProfissional](../../src/features/marketing/PerfilProfissional.tsx) usam [VitrineAgenda](../../src/features/marketing/VitrineAgenda.tsx) e [AgendamentoPublico](../../src/features/customer/AgendamentoPublico.tsx). Para atualizar o manual privado, aplicar a [migração do capítulo Agenda](../../supabase/migrations/20261216010000_agenda_manual_marca.sql).

## O que verificar no iPhone

1. Registrar modelo, versão do iOS, orientação, tema e se é um simulador ou aparelho físico. Gravar a região superior com a barra do Safari visível.
2. Rolar lentamente, parar com a foto parcialmente visível, descer até a agenda e voltar ao início. Repetir com gesto rápido, retorno elástico, as barras abertas e recolhidas, nos dois temas e nas duas orientações.
3. No celular, a foto deve começar no topo da tela, com cantos retos, inclusive atrás da área de status. A fachada deve aparecer inteira e o degradê deve ficar na base. Os ícones devem permanecer inteiros, sair antes de serem cortados e voltar ao topo. Nenhum botão invisível deve receber toque.
4. Escolher um serviço, abrir **Mais datas**, percorrer o calendário e fechar. Conferir o botão de fechar e o retorno do foco. Com teclado, testar Tab, Shift+Tab e Escape. Preservar a sequência Serviços → Dia → Horários.
5. Registrar em quais passagens o recorte ficou reto ou algum controle ficou encoberto. Repetir depois do ajuste com as mesmas condições. A confirmação em aparelho físico continua necessária.

## Ensaios locais

Com o servidor em execução, esperar o término e conferir se a lista `falhas` ficou vazia.

- [Rolagem](http://127.0.0.1:8787/rolagem.html) percorre 1.092 posições em 84 cenários.
- [Margens](http://127.0.0.1:8787/margens.html) verifica os controles e o calendário em 84 cenários.
- [Agenda](http://127.0.0.1:8787/matriz.html) percorre 54 combinações de equipe, tela e tema.

Os ensaios simulam margens e tamanhos. A barra nativa do Safari e o retorno elástico precisam de observação separada.

## Recursos

Os retratos de Tiago e Ezequiel são ilustrações geradas por IA para a prévia. As demais imagens da Externa vêm da [vitrine pública](https://externabarbearia.aurset.app/) e ilustram somente a demonstração. A folha de retratos da equipe fictícia foi gerada por IA. As fontes Inter e Instrument Sans incluem as licenças em `fontes/`. O CSS de referência do pacote `tailwindcss-safe-area` fica em [testes/referencia.css](testes/referencia.css) com a licença MIT. Somente o ensaio de rolagem o carrega.
