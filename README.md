# Arena Municipal

## 1. Arquitetura do banco

Em um projeto novo do Supabase, execute o conteúdo de `supabase/schema.sql` no SQL Editor. A migração cria seis tabelas no esquema público, permissões de acesso, funções transacionais e o bucket público de imagens `league-media`.

| Tabela  | Relações e função                                                                            |
| ------- | -------------------------------------------------------------------------------------------- |
| teams   | Série A ou B, nome e imagem do escudo.                                                       |
| players | Um clube por atleta, nome/apelido, posição, camisa única por clube e foto.                   |
| matches | Dois clubes da mesma série, rodada, data com fuso, campo, status, placar e versão de edição. |
| events  | Cada evento referencia uma partida e um atleta participante. Registra tipo e minuto.         |
| banners | Cota, patrocinador, imagem, destino externo e situação de exibição.                          |
| notices | Título, comunicado e endereço opcional do regulamento ou documento.                          |

O visitante consulta os registros públicos. O administrador autenticado exerce a função de organizador por meio de `app_metadata.role`. As políticas de acesso também limitam gravações de imagens. A função `save_sheet` salva placar e eventos na mesma transação e verifica a versão anterior. `league_data` lê um retrato consistente da competição para a interface.

## 2. Estrutura do projeto

```text
dist/
  index.html           Página de entrada
  style.css            Layout responsivo e identidade visual
  config.js            URL do Supabase e chave pública
  seed.json            Registros usados na demonstração
  regulamento.html     Regulamento demonstrativo
  assets/              Escudos, retratos, banners, ícones e fonte
  js/
    app.js             Navegação, busca, jogos, súmula e páginas públicas
    admin.js           Login, painel e formulários de gestão
    domain.js          Classificação, estatísticas e suspensões
    data.js            API do Supabase, sessão, upload e persistência de demonstração
    ui.js              Elementos de interface compartilhados
supabase/
  schema.sql             Estrutura e permissões
  seed.sql               Os mesmos registros da demonstração
tools/seed.py            Gerador reproduzível do seed
tests/league.test.js     Testes das regras de competição
package.json             Comandos locais de execução e testes
```

## 3. Testar imediatamente

A demonstração usa JavaScript modular, CSS responsivo e ícones Lucide. Os arquivos de imagens, ícones e fonte acompanham o projeto. Um servidor estático basta para executar o frontend.

1. Extraia o ZIP e abra um terminal na pasta que contém este guia.
2. Execute `python3 -m http.server 8080 -d dist`. No Windows com o lançador do Python, use `py -m http.server 8080 -d dist`.
3. Abra `http://localhost:8080`. Alterne entre as séries e consulte uma partida.
4. Escolha **Organizador → Abrir painel de demonstração**. Os cadastros e alterações ficam no armazenamento local desse navegador. Para restaurar os exemplos, remova a entrada `arena-municipal-demo-v1` do armazenamento local do site.

O seed traz quatro clubes por série, quarenta atletas fictícios, doze partidas, dois patrocinadores Master, um Intermediário e quatro de Apoio. Os links publicitários usam example.org e devem ser substituídos pelos destinos dos patrocinadores. As partidas da rodada 3 estão datadas de 1º de dezembro de 2026. “Jogos do dia” sempre consulta a data corrente em Brasília.

## 4. Ativar o campeonato compartilhado

1. Em um projeto Supabase novo, execute primeiro `supabase/schema.sql` e depois `supabase/seed.sql` no SQL Editor. A carga de exemplos é opcional e pode ser reaplicada sem duplicar os registros.
2. Em Authentication, crie o usuário organizador com e-mail confirmado e senha própria. Copie o UUID desse usuário. Execute no SQL Editor, substituindo o marcador pelo UUID da conta escolhida:

   ```sql
   update auth.users
   set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
       || '{"role":"organizer"}'::jsonb
   where id = 'UUID-DO-ORGANIZADOR'::uuid
   returning id, email;
   ```

3. Em `dist/config.js`, preencha `SUPABASE_URL` com a URL HTTPS do projeto, sem barra no fim, e `SUPABASE_KEY` com a chave pública publishable ou a chave anon legada. A chave service_role e as chaves secret pertencem exclusivamente a ambientes de servidor.
4. Publique o **conteúdo de dist/** na hospedagem estática. Na Hostinger, copie o conteúdo para a pasta do domínio ou subdomínio. Na Vercel, selecione o diretório de saída `dist` e deixe o comando de build vazio.
5. Abra o site e entre em **Organizador** com a conta criada. Os registros agora são compartilhados entre os usuários. Os dados locais da demonstração ficam separados. A sessão administrativa fica em memória e exige nova entrada após recarregar a página.

## 5. Gestão da rodada

1. Cadastre os clubes na série correspondente. Em **Atletas**, vincule cada jogador ao clube, informe posição e camisa e envie a foto.
2. Em **Partidas**, registre os adversários, a rodada, o campo e a data/hora de Brasília.
3. Abra **Editar** para atualizar o placar, selecionar o status e incluir eventos com atleta e minuto.
4. Ao encerrar, a classificação usa vitória = 3, empate = 1 e derrota = 0. Os desempates seguem P, V, SG e GP, nessa ordem. Em igualdade total, a interface usa ordem alfabética para exibição. O aproveitamento é P dividido por 3 × jogos, expresso em percentual. Placar e autoria dos eventos são informados separadamente, permitindo cadastrar resultados históricos sem autoria conhecida.
5. Revise a artilharia, as assistências e a disciplina em **Estatísticas**. A súmula ao vivo já exibe os eventos lançados. Apenas partidas encerradas alimentam os acumulados. Os visitantes com a página aberta recebem atualizações periódicas a cada minuto.
6. O painel exibe **SUSPENSO** a partir de três amarelos acumulados ou um vermelho. Trata-se de um alerta acumulado para conferência. O cumprimento de pena e a anistia não foram parametrizados. Para os exemplos, os dois primeiros clubes ficam na zona de classificação e o último na zona de rebaixamento.
7. Em **Banners**, cadastre imagens Master de 1200 × 300, Intermediárias de 800 × 200 e Apoio de 300 × 250. Insira a URL completa do site, Instagram ou WhatsApp e alterne a exibição com o botão Ativo/Inativo. Uploads aceitam PNG, JPEG e WebP até 3 MB cada.
8. Em **Avisos**, publique comunicados e o link para o PDF do regulamento oficial. O documento HTML fornecido é um exemplo substituível.

## 6. Verificação

Com Node.js 20 ou superior, execute `npm test` na raiz. Os testes cobrem a integridade dos arquivos usados no seed, o recálculo de pontuação após correção, as zonas por série, o aproveitamento, a disciplina e os destinos de anúncios.

O frontend usa a API REST, Auth e Storage do Supabase diretamente. O teste local do SQL verificou o esquema PostgreSQL, leitura anônima, filtragem de banners, permissão do organizador, gravação transacional e conflito de versão. O teste de aceitação em produção deve incluir login e upload em um projeto Supabase configurado.
