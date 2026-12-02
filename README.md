# Acervo: Sistema de Gestão de TCCs

Trabalho prático da disciplina **GAC116 (Programação Web)**: front-end em **Vue.js** integrado a uma API REST em **Django REST Framework**.

O Acervo organiza os Trabalhos de Conclusão de Curso (TCCs) de uma universidade: os trabalhos, os alunos que os escrevem, os professores que orientam e as bancas que avaliam. O backend foi fornecido pelo professor ([ufla-prog-web/projeto-gestao-tccs](https://github.com/ufla-prog-web/projeto-gestao-tccs)); o trabalho do grupo foi construir o front-end.

## Integrantes

- **Heitor Ramos Vieira Rocha**: [@heitor-vieira](https://github.com/heitor-vieira)
- **Helder Jose Avila**: [@helderavila-lab](https://github.com/helderavila-lab)
- **Lucas de Jesus Gonçalves**: [@lucasjesus682](https://github.com/lucasjesus682)

## Estrutura do repositório

```
├── backend/    API REST em Django REST Framework (fornecida pelo professor)
└── frontend/   Site em Vue 3 + Vite (desenvolvido pelo grupo)
```

## Funcionalidades

| Requisito do trabalho | Onde está |
| --- | --- |
| Listagem e busca de entidades | Telas de Alunos, Professores, Cursos, Departamentos e Unidades, mais a **busca global (Ctrl+K)** |
| Cadastramento de TCCs | **Cadastro em 5 etapas** com validação em cada uma (`/tccs/novo`) |
| Interface para alterar o status | **Quadro Kanban** com arrastar e soltar (`/quadro`) e linha do tempo na página do TCC |
| Gestão de arquivos (upload de PDF) | Upload por arrastar e soltar, com barra de progresso, validação e **visualizador de PDF na própria página**; link para ver e baixar o PDF na listagem |
| Dashboard de estatísticas | Gráficos com os 9 agrupamentos do endpoint `/api/tccs/estatisticas/` |

### Além do pedido

- **Lista de TCCs com filtros na URL:** status, tipo, idioma, semestre, curso e orientador. O link pode ser compartilhado ou recarregado sem perder a busca.
- **Busca que ignora acentos e maiúsculas:** "saude" encontra "Saúde".
- **Perfil do professor:** orientações, coorientações, bancas e taxa de aprovação.
- **Estrutura acadêmica em árvore:** Unidade → Departamentos → Professores.
- **Regras de negócio no cadastro:** um professor não pode ocupar duas vagas na banca, o coorientador não pode ser o orientador, aviso quando o aluno já tem TCC e o orientador é sugerido como presidente da banca.
- **Confirmações:** antes de aprovar ou reprovar, antes de avançar um TCC sem PDF e antes de sair com alterações não salvas.
- **Validação do PDF:** extensão, tamanho (até 20 MB) e assinatura `%PDF` do conteúdo.
- **Exportação para CSV** das listas.
- **Interface:** tema claro e escuro, layout responsivo (no celular as tabelas viram cartões), skeletons de carregamento e notificações.

## Tecnologias

| Parte | Tecnologias |
| --- | --- |
| Front-end | Vue 3 (Composition API, `<script setup>`), Vite, Vue Router, Axios, Chart.js + vue-chartjs |
| Backend | Python, Django, Django REST Framework, SQLite |

## Como rodar

O projeto precisa das duas partes ligadas ao mesmo tempo, cada uma em seu próprio terminal.

**Pré-requisitos:** Python 3.12 ou mais recente e Node.js 20 ou mais recente.

### 1. Backend (terminal 1)

```bash
cd backend
python -m venv venv
venv\Scripts\activate        # Windows  (Linux/Mac: source venv/bin/activate)
pip install -r requirements.txt
python manage.py migrate
python load.py               # cria professores, alunos e 100 TCCs de exemplo
python manage.py runserver   # http://127.0.0.1:8000/api/
```

### 2. Front-end (terminal 2)

```bash
cd frontend
npm install
npm run dev                  # http://localhost:5173
```

Abra **http://localhost:5173**. O dashboard já aparece com os gráficos preenchidos.

A API usada por padrão é `http://127.0.0.1:8000/api`. Para usar outro endereço, copie `frontend/.env.example` para `frontend/.env.local` e altere `VITE_API_URL`.

### Problemas comuns

| Sintoma | Solução |
| --- | --- |
| Aviso vermelho "Sem conexão com a API" | O backend não está rodando: volte ao passo 1 e deixe o `runserver` aberto. |
| `python` ou `npm` não é reconhecido | Instale o Python ou o Node.js e abra um terminal novo. |
| `venv\Scripts\activate` bloqueado no PowerShell | Use `venv\Scripts\python.exe manage.py runserver` sem ativar o venv. |
| Quero voltar aos dados iniciais | Rode `python load.py` de novo dentro de `backend`. |

## Endpoints da API

| Recurso | Endpoint |
| --- | --- |
| Unidades acadêmicas | `/api/unidades-academicas/` |
| Departamentos | `/api/departamentos/` |
| Cursos | `/api/cursos/` |
| Alunos | `/api/alunos/` |
| Professores | `/api/professores/` |
| TCCs | `/api/tccs/` (upload do PDF via `multipart/form-data` no campo `arquivo`) |
| Estatísticas | `/api/tccs/estatisticas/` |

Status de um TCC: `0` Em Elaboração, `1` Enviado, `2` Aprovado, `3` Reprovado.

## Organização do front-end

```
frontend/src/
├── api/
│   ├── client.js          # axios configurado + tradução de erros do DRF
│   └── recursos.js        # funções de cada endpoint (CRUD, estatísticas, upload)
├── store/catalogo.js      # dados da API em memória, compartilhados entre as telas
├── composables/           # lógica reaproveitável (status, toasts, confirmação, tema…)
├── config/
│   ├── constantes.js      # status, tipos, idiomas e semestres do backend
│   └── entidades.js       # configuração das 5 telas de cadastros
├── components/            # peças reutilizáveis (SeletorBusca, UploadPdf, VisualizadorPdf…)
├── views/                 # uma tela por rota
├── router.js              # rotas
└── style.css              # identidade visual e tema claro/escuro
```

### Decisões técnicas

- **Catálogo em memória:** a API devolve os TCCs só com IDs (`aluno: 5`) e não tem paginação. Por isso as listas são carregadas uma vez, os dados são cruzados no navegador para mostrar nomes e filtrar, e a paginação é feita no front.
- **Upload com `FormData`:** o backend exige `multipart/form-data` para o campo `arquivo`. A troca de status usa `PATCH` com JSON (`{ status }`).
- **PDF como *blob*:** o Django bloqueia a exibição em `<iframe>` vinda de outra origem (`X-Frame-Options`). O PDF é baixado pelo axios e exibido como cópia local.
- **Atualização otimista no Kanban:** o cartão muda de coluna na hora e volta atrás se a API recusar.
