# OrganizaCash API

API REST do [OrganizaCash](https://github.com/Pietro-F-Dev/organizacash), o controle financeiro para freelancers e autônomos. Ela valida o login do Firebase e guarda os dados de cada usuário no Firestore.

**Tecnologias:** Node.js, TypeScript, Express 4, Firebase Admin e Zod.

## Como rodar

Você precisa do Node.js 22 ou mais novo e de um projeto no Firebase com **Authentication** (Google) e **Firestore** habilitados.

```bash
git clone https://github.com/Pietro-F-Dev/organizacash-api.git
cd organizacash-api
npm install
cp .env.example .env
npm run dev
```

A API abre em <http://localhost:3001>. Para conferir, acesse <http://localhost:3001/health>.

### Variáveis de ambiente

Os dados do Firebase vêm da chave da conta de serviço: no console, **Configurações do projeto → Contas de serviço → Gerar nova chave privada**. Nunca envie esse arquivo para o repositório.

| Variável | Descrição |
| --- | --- |
| `PORT` | Porta do servidor (padrão: `3001`) |
| `CORS_ORIGIN` | Endereço do site autorizado, sem barra no final (padrão: `http://localhost:5173`) |
| `FIREBASE_PROJECT_ID` | Campo `project_id` da chave |
| `FIREBASE_CLIENT_EMAIL` | Campo `client_email` da chave |
| `FIREBASE_PRIVATE_KEY` | Campo `private_key` da chave, entre aspas e com os `\n` |

### Scripts

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Inicia o servidor e recarrega a cada mudança |
| `npm run build` | Gera a versão de produção em `dist/` |
| `npm start` | Inicia a versão de produção |
| `npm test` | Roda os testes, com um banco em memória |
| `npm run typecheck` | Verifica os tipos do código e dos testes |

## Rotas

Todas as rotas em `/api` exigem o ID token do Firebase no cabeçalho `Authorization: Bearer <token>`. Cada usuário só acessa os próprios dados.

| Recurso | GET | POST | PUT `/:id` | DELETE `/:id` |
| --- | :---: | :---: | :---: | :---: |
| `/api/transactions` | ✓ | ✓ | ✓ | ✓ |
| `/api/goals` | ✓ | ✓ | ✓ | ✓ |
| `/api/categories` | ✓ | ✓ | ✓ | ✓ |
| `/api/budgets` | ✓ | ✓ | ✓ | ✓ |
| `/api/investments` | ✓ | ✓ | ✓ | ✓ |
| `/api/accounts` | ✓ | ✓ | | ✓ |

- O `PUT` altera só os campos enviados.
- Campos desconhecidos são descartados. Os formatos estão em [`src/schemas.ts`](src/schemas.ts).
- A lista de transações traz as 5.000 mais recentes.
- `GET /health` não exige login e responde `{"status":"ok"}`.

### Erros

Os erros trazem o motivo em `message`, por exemplo `{"message": "Item não encontrado."}`. O campo `error` repete o mesmo texto.

| Código | Motivo |
| --- | --- |
| `400` | Dados ou id inválidos |
| `401` | Token ausente, inválido ou vencido |
| `404` | Item ou rota que não existe |
| `413` | Corpo maior que 50 KB |
| `429` | Limite de acessos atingido |

### Limites

A contagem reinicia a cada 15 minutos:

- **Usuário logado:** 600 leituras e 2.000 gravações
- **Sem login válido:** 200 pedidos por endereço IP

## Regras do Firestore

O site não acessa o banco diretamente, então as regras devem bloquear tudo. A API continua funcionando, porque usa acesso de administrador.

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

## Publicação

O [`render.yaml`](render.yaml) configura o serviço na Render. As variáveis do Firebase e o `CORS_ORIGIN` são preenchidos no painel.

Se o serviço foi criado direto pelo painel, use:

- **Build:** `npm ci --include=dev && npm run build`
- **Start:** `npm start`
- **Health check:** `/health`

## Estrutura do projeto

```
src/
├── config/       # Conexão com o Firebase
├── middleware/   # Login, limites de acesso e erros
├── routes/       # Rotas dos recursos
├── types/        # Tipos compartilhados
├── app.ts        # Montagem da API
├── errors.ts     # Erros mostrados ao usuário
├── schemas.ts    # Validação dos dados
└── server.ts     # Início do servidor
test/             # Testes
```

## Licença

Todos os direitos reservados.
