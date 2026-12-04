# BancaTCC — Sistema de Gestão de Bancas de TCC

Aplicação web desenvolvida em React, TypeScript e Bootstrap para o gerenciamento do fluxo de Trabalho de Conclusão de Curso (TCC), contemplando cadastros administrativos, submissão e validação de versões em PDF, aprovação pelo orientador, solicitação e agenda de bancas com prevenção de conflito de sala e registro de avaliações com cálculo automático do resultado final.

## Tecnologias utilizadas

- **Front-end:** React, TypeScript (`"strict": true`), Vite, React Router DOM, Bootstrap 5
- **API simulada:** JSON Server (`db.json`)
- **Qualidade de código:** TypeScript Compiler (`tsc -b`) e ESLint

## Estrutura do projeto

```text
src/
├── components/   # Componentes reutilizáveis de interface (Alert, Badge, Button, Card, FileInput, Input, Modal, Navbar, Select, Sidebar, Table, TextArea)
├── models/       # Interfaces do MER, tipos e regras de negócio puras
├── pages/        # Páginas da aplicação por funcionalidade e perfil
├── services/     # Camada de comunicação HTTP com o JSON Server e autenticação (localStorage)
├── App.tsx       # Definição de rotas, proteção por perfil e layout principal
└── main.tsx      # Ponto de entrada com BrowserRouter e Bootstrap