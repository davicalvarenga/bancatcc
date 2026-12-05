# BancaTCC

Aplicação web em React e TypeScript para gerenciar TCCs e agendamento de bancas. O sistema cobre o fluxo de alunos, professores e coordenação usando JSON Server como API local.

## Integrantes

- Davi Coelho de Alvarenga

## Tecnologias

- React + TypeScript (`"strict": true`)
- Vite
- React Router DOM
- Bootstrap 5
- JSON Server (`db.json`)

## Estrutura do projeto

```text
src/
├── components/   # Alert, Badge, Button, CabecalhoPagina, Card, FileInput, Input, Modal, Navbar, Select, Sidebar, Table, TextArea
├── models/       # Interfaces do MER, tipos e regras de negócio puras
├── pages/        # Telas da aplicação separadas por funcionalidade e perfil
├── styles/       # tema.css (tema visual sobre o Bootstrap)
├── services/     # Chamadas HTTP ao JSON Server e controle de sessão (authService)
├── App.tsx       # Rotas, proteção por perfil e layout com Navbar e Sidebar
└── main.tsx      # Entrada da aplicação com BrowserRouter e Bootstrap
```

## Como executar

1. Instale as dependências:
   ```bash
   npm install
   ```
2. Suba a API simulada (porta `3001` — `http://localhost:3001`):
   ```bash
   npm run api
   ```
3. Em outro terminal, inicie o front-end (porta `5173` — `http://localhost:5173`):
   ```bash
   npm run dev
   ```
4. Build e verificação de lint:
   ```bash
   npm run build
   npm run lint
   ```

## Usuários de teste

Todos os 8 usuários do `db.json` usam a senha **`123`**:

| Perfil | Nome | E-mail | Senha | Situação inicial |
|---|---|---|---|---|
| Coordenador | Lucas Martins | `lucas.martins@pucgo.edu.br` | `123` | Acesso a Painel, Salas, Períodos, Professores e Agenda de bancas |
| Professor | Rafael de Castro | `rafael.castro@pucgo.edu.br` | `123` | Orientador do TCC 1 e presidente da banca 1 |
| Professor | Pedro Cardoso | `pedro.cardoso@pucgo.edu.br` | `123` | Orientador do TCC 2 (v2 pendente) e avaliador da banca 1 |
| Professor | Gabriel Renatinho | `gabriel.renatinho@pucgo.edu.br` | `123` | Suplente da banca 1 |
| Professor | Fernanda Costa | `fernanda.costa@ufg.edu.br` | `123` | Coorientadora do TCC 1, externa (UFG), sem orientações nem bancas |
| Aluno | Davi Coelho de Alvarenga | `davi.alvarenga@pucgo.edu.br` | `123` | TCC 1 `AGENDADO` com banca 1 confirmada e banca 2 cancelada |
| Aluno | Daniel Carvalho | `daniel.carvalho@pucgo.edu.br` | `123` | TCC 2 `EM_ANDAMENTO` com v1 rejeitada e v2 pendente |
| Aluno | Mariana Souza | `mariana.souza@pucgo.edu.br` | `123` | Sem TCC cadastrado |

## Requisitos funcionais

| Código | Requisito | Situação |
|---|---|---|
| RF01 | Login | Implementado |
| RF02 | Manter salas | Implementado |
| RF03 | Manter períodos letivos | Implementado |
| RF04 | Manter professores | Implementado |
| RF05 | Cadastrar TCC | Implementado |
| RF06 | Enviar PDF | Implementado |
| RF07 | Validar arquivo | Implementado |
| RF08 | Histórico de versões | Implementado |
| RF09 | Aprovar ou rejeitar PDF | Implementado |
| RF10 | Solicitar banca | Implementado |
| RF11 | Verificar conflito de sala | Implementado |
| RF12 | Agenda de bancas | Implementado |
| RF13 | Registrar avaliação | Implementado |
| RF14 | Calcular resultado | Implementado |
| RF15 | Disponibilidade do professor | Não implementado |
| RF16 | Gerar ata | Implementado |
| RF17 | Notificações | Implementado |
| RF18 | Painel inicial | Implementado (acessível pelo primeiro item do menu de cada perfil) |

## Decisões de implementação

- **`exigeCorrecoes` em `Avaliacao`:** o RF14 exige marcar o resultado como `APROVADO_COM_RESSALVAS` quando a média atinge o mínimo e algum titular pede correções. Como o campo não consta no MER, o booleano `exigeCorrecoes` foi incluído na entidade `Avaliacao`.
- **`observacaoAluno` em `ArquivoTcc`:** no MER, `observacao` guarda o retorno do orientador ao aprovar ou rejeitar. Para o aluno deixar uma mensagem ao enviar o PDF sem que ela seja apagada na decisão do orientador, foi incluído o campo opcional `observacaoAluno`. O envio também gera uma notificação `ENVIO_ARQUIVO` para o orientador.
- **Convites da banca:** cada professor convidado aceita ou recusa o convite em "Sua mesa", gravando `statusConvite` e `respondidoEm` do MER, e a coordenação recebe uma notificação `CONVITE` com a resposta. A coordenação só consegue confirmar a banca depois que o presidente e os avaliadores aceitam; o suplente não bloqueia. Se um titular recusar, a banca deve ser cancelada para o aluno solicitar outra. Só avalia quem aceitou o convite. Ao reagendar, os membros também são notificados.
- **Impressão da ata:** o tema tem regras `@media print` para folha A4: a ata usa a largura toda da página e cabe numa folha, e os fundos escuros viram texto escuro com borda, porque o navegador não imprime fundos por padrão.
- **Avisos da agenda:** confirmar, reagendar e cancelar uma banca avisam o aluno e os professores da banca (menos quem recusou o convite).
- **Gravações uma por vez:** o JSON Server com `--watch` cai quando recebe várias gravações simultâneas no `db.json` (ele recarrega o arquivo no meio da escrita e não consegue reabrir a porta). Por isso, avisos em lote e "marcar todas como lidas" gravam em sequência.
- **Banca remota na agenda:** banca remota não tem `salaId`, e o `_expand=sala` do JSON Server responde erro 500 nesse caso. A agenda busca as salas à parte e junta no `bancaService.listarDetalhado`.
- **E-mail em minúsculas:** o cadastro de professor grava o e-mail em minúsculas, como o login compara.
- **`salaId` omitido em bancas remotas:** em bancas com modalidade `REMOTA`, a chave `salaId` não é gravada no objeto enviado ao JSON Server (em vez de `null`). Gravar `null` faz o JSON Server 0.17 retornar erro 500 em todas as exclusões (DELETE), além de manter a verificação de conflito de sala consistente.
- **`enviadoPorId` como ID de usuário:** em `ArquivoTcc`, `enviadoPorId` guarda o `id` de `usuarios` (quem fez o envio) em vez do `id` de `alunos`.
- **Upload simulado de PDF:** o cliente valida o tipo (`application/pdf`) e o limite de 20 MB, gravando no `db.json` apenas os metadados e o controle de versão, sem envio de binário.
- **Ata em PDF simulada:** o campo `caminhoPdf` registrado em `/atas` é simulado (sem geração binária no servidor); o arquivo PDF da ata é gerado pelo navegador usando a opção "Salvar como PDF" na janela de impressão (`window.print()`).
- **Notificações:** o contador de não lidas é atualizado a cada troca de página.
- **Senha em texto puro:** mantida sem hash no `db.json` por ser uma API local de demonstração. Ao salvar a sessão no `localStorage`, o campo `senha` é removido (`UsuarioLogado`).
- **Dias e horários das bancas:** bancas podem ser marcadas de segunda a sexta em qualquer horário; aos sábados, só pela manhã (a banca precisa terminar até 12h); aos domingos, não. A regra fica em `validarDiaDaBanca` (`models/Banca.ts`) e vale tanto na solicitação (aluno) quanto no reagendamento (coordenador).
- **Agenda de bancas (RF12):** além do quadro semanal (segunda a sábado), a tela lista todas as bancas com filtro por status. Ao filtrar, o quadro pula para a semana da próxima banca daquele status, e o botão "Ver no quadro" leva até a semana de qualquer banca da lista.
- **Tema visual:** o estilo fica em `src/styles/tema.css`, que sobrescreve as variáveis do Bootstrap 5 e define classes próprias com prefixo `bt-`. As telas continuam usando os componentes básicos (`Card`, `Table`, `Button`, `Badge`, `Alert`...) e o componente `CabecalhoPagina` padroniza o título de cada página. As fontes (Bricolage Grotesque, Inter e JetBrains Mono) vêm do Google Fonts; sem internet, o navegador usa as fontes do sistema.
- **Bloqueio de exclusão:** registros com vínculos ativos não podem ser excluídos (ex.: salas com bancas, períodos com TCCs ou professores ligados a orientações/bancas). O DELETE do JSON Server 0.17 apaga em cascata: excluir uma sala apagaria as bancas dela, e excluir um período apagaria os TCCs.
- **TypeScript `"strict": true`:** ativo em `tsconfig.app.json` (usado no build do Vite) e declarado também em `tsconfig.json` na raiz.