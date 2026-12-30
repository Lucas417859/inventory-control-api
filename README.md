# Inventory Control API

API REST de controle de estoque: cadastro de itens, entradas e saídas com histórico de movimentações, saldo atualizado de forma transacional e alerta de estoque mínimo.

> Projeto de estudo/portfólio desenvolvido com apoio de IA e revisado/testado localmente (testes unitários e build). Os dados de seed são fictícios. Não é um sistema em produção e não contém dados reais de nenhuma empresa.

## Problema

Em operações pequenas é comum o controle de estoque viver numa planilha: o saldo fica desatualizado, ninguém sabe quem movimentou o quê e o item só é percebido quando acaba. Esta API modela o básico bem feito — cada entrada/saída vira uma movimentação registrada, o saldo é consequência dessas movimentações e itens abaixo do mínimo aparecem num endpoint de alertas.

## Funcionalidades

- Cadastro e consulta de itens (SKU único, unidade e estoque mínimo)
- Registro de movimentações de entrada (`IN`) e saída (`OUT`) com motivo
- Saldo atualizado dentro de transação, com `SELECT ... FOR UPDATE` para evitar corrida entre movimentações simultâneas
- Histórico de movimentações por item
- Endpoint de alertas com itens em ou abaixo do estoque mínimo
- Validação de entrada e erros em JSON consistente (`400`/`404`/`409`)
- `GET /health` para checagem rápida da API

## Regras de domínio

- Uma saída **nunca** pode deixar o saldo negativo — nesse caso a API responde `409 CONFLICT` e nada é gravado.
- Quantidade de movimentação deve ser um inteiro maior que zero.
- SKU é único; tentar cadastrar um SKU repetido retorna `409`.
- Item está em alerta quando `currentStock <= minStock`.
- O saldo não é editável diretamente: ele só muda por movimentação, o que mantém o histórico auditável.

## Stack

- Node.js + TypeScript
- Express (API HTTP)
- MySQL 8 + `mysql2` (pool de conexões e placeholders/prepared statements)
- `dotenv` para variáveis de ambiente
- Testes com o runner nativo `node:test` (via `tsx`), sem precisar de banco
- Docker Compose apenas para subir o MySQL local

## Estrutura de pastas

```text
.
├── sql/
│   ├── schema.sql          # tabelas items e stock_movements
│   └── seed.sql            # dados fictícios de exemplo
├── src/
│   ├── app.ts              # monta o Express (sem subir a porta)
│   ├── server.ts           # sobe o servidor HTTP
│   ├── config/env.ts       # variáveis de ambiente
│   ├── db/pool.ts          # pool do mysql2
│   ├── domain/inventory.ts # regras puras: saldo, alerta, validação
│   ├── repositories/       # SQL (items e movimentações)
│   ├── services/           # casos de uso + transação da movimentação
│   ├── routes/             # rotas HTTP
│   ├── middleware/         # erro consistente e asyncHandler
│   ├── errors/AppError.ts
│   └── validation/helpers.ts
├── tests/inventory.test.ts
├── docker-compose.yml      # somente o MySQL 8
└── .env.example
```

A separação é proposital: **rotas** cuidam de HTTP, **services** orquestram o caso de uso, **domain** guarda as regras puras (testáveis sem banco) e **repositories** concentram o SQL.

## Como rodar

Pré-requisitos: Node.js 20+ e Docker (para o MySQL local).

```bash
# 1. Subir o MySQL 8
docker compose up -d

# 2. Criar as tabelas e (opcional) inserir dados fictícios de exemplo
#    Aguarde o container ficar "healthy" antes deste passo.
docker exec -i inventory-control-api-db mysql -uapp_user -papp_password inventory_control < sql/schema.sql
docker exec -i inventory-control-api-db mysql -uapp_user -papp_password inventory_control < sql/seed.sql

# 3. Configurar o ambiente
cp .env.example .env

# 4. Instalar dependências e rodar em desenvolvimento
npm install
npm run dev
```

A API sobe em `http://localhost:3001`. Para rodar o build compilado: `npm run build && npm start`.

## Variáveis de ambiente

| Variável | Exemplo | Descrição |
|---|---|---|
| `PORT` | `3001` | Porta HTTP da API |
| `DB_HOST` | `127.0.0.1` | Host do MySQL |
| `DB_PORT` | `33061` | Porta do MySQL (mapeada no Docker Compose) |
| `DB_USER` | `app_user` | Usuário do banco |
| `DB_PASSWORD` | `app_password` | Senha do banco (exemplo local; nunca commite um `.env` real) |
| `DB_NAME` | `inventory_control` | Nome do banco |

## Endpoints

| Método | Rota | Descrição |
|---|---|---|
| GET | `/health` | Status da API |
| POST | `/items` | Cadastra um item |
| GET | `/items` | Lista itens (filtro opcional `?search=`) |
| GET | `/items/:id` | Detalha um item |
| PATCH | `/items/:id` | Atualiza nome, unidade e/ou estoque mínimo |
| POST | `/items/:id/movements` | Registra entrada/saída e devolve item + movimentação |
| GET | `/items/:id/movements` | Histórico de movimentações do item |
| GET | `/alerts/low-stock` | Itens em ou abaixo do estoque mínimo |

Erros seguem sempre o formato `{ "error": { "code": "...", "message": "..." } }`, com `400` para validação, `404` para recurso não encontrado e `409` para conflito de regra de negócio.

### Exemplos com curl

```bash
# Cadastrar um item
curl -X POST http://localhost:3001/items \
  -H "Content-Type: application/json" \
  -d '{"sku":"PAR-M6-001","name":"Parafuso M6 (fictício)","unit":"un","minStock":50}'
```

```bash
# Registrar uma entrada de 200 unidades
curl -X POST http://localhost:3001/items/1/movements \
  -H "Content-Type: application/json" \
  -d '{"type":"IN","quantity":200,"reason":"Compra de exemplo"}'
```

```bash
# Registrar uma saída (retorna 409 se o saldo ficar negativo)
curl -X POST http://localhost:3001/items/1/movements \
  -H "Content-Type: application/json" \
  -d '{"type":"OUT","quantity":30,"reason":"Uso em ordem de serviço de exemplo"}'
```

```bash
# Ver alertas de estoque mínimo e o histórico de um item
curl http://localhost:3001/alerts/low-stock
curl http://localhost:3001/items/1/movements
```

## Testes

```bash
npm test
```

Os testes cobrem as regras de domínio e a validação de entrada e rodam **sem banco de dados** — a integração com o MySQL é exercitada manualmente ao subir o Docker Compose e aplicar `sql/schema.sql`/`sql/seed.sql`.

## Aprendizados

- Modelar saldo como consequência de movimentações (e não como campo editável) deixa o histórico auditável.
- Transação + `SELECT ... FOR UPDATE` evita que duas saídas simultâneas furem a regra do saldo negativo.
- Separar a regra pura (`applyMovement`) do SQL permite testar a regra sem subir banco.
- Erro de domínio merece status próprio: saldo insuficiente é `409`, não `400` genérico.

## Próximos passos

- Paginação e ordenação na listagem de itens/movimentações.
- Autenticação simples (API key ou JWT) e registro de quem movimentou.
- Testes de integração com MySQL em container (ex.: Testcontainers).
- Relatório de itens sem movimentação há X dias.

## Licença

MIT — veja [LICENSE](LICENSE).
