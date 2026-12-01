# NutriEstoque — Sistema de Controle de Estoque para Nutricionista

Aplicação web moderna para controle de estoque de consultórios e clínicas de nutrição, com gestão de produtos, saldos mínimos, movimentações atômicas (entradas, saídas e ajustes), controle de lotes e validades com lógica **FEFO (First Expired, First Out)**, categorias, fornecedores, relatórios exportáveis em CSV e autenticação via Supabase Auth.

---

## Stack Tecnológica

- **Framework:** Next.js 16 (App Router + Cache Components + `proxy.ts`)
- **Linguagem:** TypeScript (strict)
- **Interface:** React 19, Tailwind CSS v4, shadcn/ui (Radix UI), Lucide React
- **Formulários e Validação:** React Hook Form + Zod (validação no frontend e no backend)
- **Gráficos e Tabelas:** Recharts e TanStack Table
- **Backend / Banco de Dados / Auth:** Supabase (PostgreSQL, Supabase Auth, Row Level Security e funções RPC transacionais em PL/pgSQL)
- **Testes:** Vitest

---

## Estrutura do Projeto

```text
app/
  (auth)/                  # Login, cadastro, recuperação e redefinição de senha
  (dashboard)/             # Rotas protegidas (Dashboard, Produtos, Estoque, Movimentações, Validades, Categorias, Fornecedores, Relatórios, Configurações)
  auth/callback/           # Callback PKCE do Supabase Auth
actions/                   # Server Actions validadas com Zod
components/                # Componentes de UI (shadcn/ui), layout e módulos de negócio
lib/
  supabase/                # Clientes browser/server, env e contexto autenticado
  utils/                   # Formatação pt-BR (America/Sao_Paulo), cálculo FEFO, alertas e CSV
  validations/             # Schemas Zod compartilhados
services/                  # Camada de leitura server-only no PostgreSQL/Supabase
supabase/
  migrations/              # Migrations SQL versionadas (schema, RLS, triggers e RPCs)
  seed.sql                 # Dados fictícios exclusivos para desenvolvimento/demonstração
types/                     # Tipagem estrita do banco e modelos de domínio
__tests__/                 # Testes unitários (estoque, FEFO, validades, Zod, CSV e proxy)
proxy.ts                   # Proteção de rotas e atualização de sessão Supabase (Next.js 16)
```

---

## 1. Configuração do Banco de Dados (Supabase)

Você pode executar o banco no **Supabase Cloud** (recomendado para produção e rápido para testes) ou localmente com a **Supabase CLI**.

### Opção A — Supabase Cloud (Desenvolvimento ou Produção)

1. Crie um projeto no [Supabase Dashboard](https://supabase.com/dashboard).
2. No menu **SQL Editor**, execute os arquivos de migration **em ordem**:
   1. `supabase/migrations/0001_initial_schema.sql`
   2. `supabase/migrations/0002_rls_and_triggers.sql`
   3. `supabase/migrations/0003_stock_rpcs.sql`
3. Em **Authentication → URL Configuration**:
   - **Site URL:**
     - Desenvolvimento local: `http://localhost:3000`
     - Produção (Vercel): `https://seu-dominio.vercel.app`
   - **Redirect URLs:**
     - `http://localhost:3000/auth/callback`
     - `https://seu-dominio.vercel.app/auth/callback`
4. Em **Project Settings → API**, copie a **Project URL** e a **anon / publishable key**.

### Opção B — Supabase Local (via Supabase CLI)

```bash
# Caso possua a Supabase CLI instalada
supabase start
supabase db reset
```

> As migrations em `supabase/migrations/` serão aplicadas automaticamente.

---

## 2. Executando Localmente

1. Instale as dependências:

```bash
npm install
```

2. Crie o arquivo `.env.local` a partir do modelo `.env.example`:

```bash
cp .env.example .env.local
```

Preencha com as credenciais do seu projeto Supabase de **desenvolvimento** (nunca use o banco de produção para testes locais):

```env
NEXT_PUBLIC_SUPABASE_URL=https://seu-projeto-dev.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sua-chave-anon-dev
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

3. Inicie o servidor de desenvolvimento:

```bash
npm run dev
```

4. Acesse `http://localhost:3000`, clique em **Criar conta profissional** e cadastre seu acesso (o trigger `handle_new_user` criará automaticamente seu perfil, configurações padrão e as 9 unidades de medida iniciais).

### Carregar Dados de Demonstração (Apenas Desenvolvimento)

> **Atenção:** Nunca execute `supabase/seed.sql` em ambiente de produção.

1. Crie primeiro sua conta de usuário pela tela `/register` (para que exista um usuário em `auth.users`).
2. Execute o conteúdo de `supabase/seed.sql` no SQL Editor do seu projeto Supabase de desenvolvimento (ou via `psql`).
3. O script criará categorias, fornecedores, produtos variados (Aveia, Chia, Linhaça, Whey Protein, Pasta de amendoim, Castanhas, Chá verde, Farinha de amêndoas, Ômega 3, Embalagens e Copos), lotes com diferentes prazos de validade (vencido, vencendo em 5/12/24 dias, válido) e movimentações iniciais.

---

## 3. Comandos Úteis e Testes

```bash
npm run dev         # Servidor de desenvolvimento
npm run typecheck   # Verificação estrita TypeScript (tsc --noEmit)
npm run lint        # Verificação ESLint
npm test            # Testes unitários (Vitest)
npm run build       # Build de produção Next.js
```

---

## 4. Deploy na Vercel (Produção)

1. Crie um projeto separado no Supabase para **Produção** (não reutilize o projeto com dados fictícios de desenvolvimento) e execute as 3 migrations em `supabase/migrations/`.
2. Conecte o repositório na [Vercel](https://vercel.com/).
3. Configure as variáveis de ambiente na Vercel:
   - `NEXT_PUBLIC_SUPABASE_URL` = URL do projeto Supabase de **produção**
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = Chave `anon` de **produção**
   - `NEXT_PUBLIC_APP_URL` = URL final da Vercel (ex: `https://nutri-estoque.vercel.app`)
4. No Supabase de produção, em **Authentication → URL Configuration**, atualize:
   - **Site URL:** `https://nutri-estoque.vercel.app`
   - **Redirect URLs:** `https://nutri-estoque.vercel.app/auth/callback`
5. Faça o deploy. Não há dependência de arquivos locais nem exposição de `service_role` key.

---

## 5. Segurança e Consistência

- **Row Level Security (RLS):** Ativado em todas as tabelas (`profiles`, `app_settings`, `units`, `categories`, `suppliers`, `products`, `stock_batches`, `stock_movements`, `batch_movements`), isolando os dados por `auth.uid()`.
- **Histórico Imutável:** `stock_movements` e `batch_movements` possuem apenas políticas de `SELECT` e `INSERT` — não podem ser alterados ou apagados silenciosamente. Correções são feitas via ajuste com vínculo (`reference_movement_id`).
- **Operações Atômicas:** Entradas, saídas FEFO e ajustes executam dentro de funções PostgreSQL transacionais com bloqueio de linha (`SELECT ... FOR UPDATE`), evitando condições de corrida em operações simultâneas.
- **Proteção de Rotas:** `proxy.ts` + verificação no servidor (`getAuthenticatedContext`) impedem acesso não autenticado às rotas internas.
