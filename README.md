# Cruz Energy

Sistema de geração compartilhada da Cruz Energy: usinas, unidades consumidoras, faturas da Equatorial Goiás, regras de cobrança, demonstrativos, boletos e PIX, CRM e automações.

A marca da tela é Cruz Energy. Os dados de demonstração são fictícios. Dados reais de clientes não entram no repositório.

## Subir localmente

Requisitos: Node 22 e Postgres 16.

```bash
npm install
cp .env.example .env
# ajuste DATABASE_URL se o Postgres local for outro
npm run db:push
npm run db:seed
npm run dev
```

O painel abre em [http://127.0.0.1:43123](http://127.0.0.1:43123).

Contas de demonstração, senha `cruz-demo`:

| E-mail | Papel |
|---|---|
| marina.owner@cruzenergy.demo | Proprietária |
| carlos.admin@cruzenergy.demo | Administrador |
| ana.membro@cruzenergy.demo | Membro |
| cliente.alfa@cruzenergy.demo | Cliente (Maria Alfa) |

A cobrança 1001 da Comercial Beta sai em R$ 606,70 (tarifa fixa 1,173556, 450 kWh, 15% de desconto, GD II de R$ 28,40 e a fatura da concessionária de R$ 186,22).

## Importar dados reais

O script `scripts/import-real.ts` não traz dados. Ele lê uma pasta de JSON, apaga usinas, unidades, clientes, faturas, cobranças, negócios e atividades da empresa e grava de novo. O mesmo `id` externo gera sempre o mesmo identificador interno, então rodar outra vez não duplica.

```bash
npx tsx scripts/import-real.ts scripts/fixtures/exemplo
```

Cada arquivo é um array. O `id` é obrigatório e é o id externo. Relações usam esses ids, não o uuid interno. Um exemplo fictício está em `scripts/fixtures/exemplo/`.

`integracoes.json`

| Campo | Obrigatório | Uso |
|---|---|---|
| `id` | sim | id externo da credencial |
| `portalCode` | não | padrão `solplanet` |
| `label` | não | nome da credencial |
| `status` | não | padrão `ativa` |
| `accountType` | não | tipo da conta no portal |

`usinas.json`

| Campo | Obrigatório | Uso |
|---|---|---|
| `id` | sim | id externo |
| `name` | não | nome |
| `latitude`, `longitude` | não | posição no mapa. Sem as duas, a importação grava o centro da sede municipal em Goiás (Inhumas, Pirenópolis, Interlândia, Anápolis e as demais da tabela) e afasta usinas da mesma cidade |
| `city`, `state`, `street`, `zip` | não | endereço |
| `powerKwp` | não | potência |
| `plan` | não | `spe`, `pro` ou `free` |
| `status` | não | `normal`, `offline`, `parcialmente_offline`, `alarme`, `sem_comunicacao`, `aguardando_integracao` |
| `portal` | não | nome do portal |
| `credentialId` | não | `id` de `integracoes.json` |
| `production1d`, `production30d`, `production12m` | não | kWh |

`clientes.json`: `id`, `name`, `personType` (`pf` ou `pj`), `cpf`, `cnpj`, `email`, `phone`, `city`, `state`, `street`, `customerNumber`.

`unidades.json`: `id`, `customerId`, `plantId`, `numeroInstalacao`, `novoNumeroInstalacao`, `nome`, `unidadeGeradora`, `street`, `city`, `state`, `provider`, `billingStatus` (`sem_faturamento`, `nao_emitida`, `aguardando`, `recebido`, `vencido`), `compensationPercentage`, `discountPercentage`.

`faturas.json`: `id`, `consumerUnitId`, `installationNumber`, `referenceMonth` (`AAAA-MM-DD`), `dueDate`, `accountValue`, `status` (0 a 6), `utilityCompany`.

`cobrancas.json`: `id`, `numberBilling`, `customerId`, `plantId`, `amount`, `monthReference`, `dueDate`, `status`, `kind` (`cobranca` ou `demonstrativo`).

`negocios.json`: `id`, `name`, `amount`, `pipeline`, `phase`, `status` (`OPEN`, `WON`, `LOST`), `startDate`, `estimatedClosingDate`, `customerId`, `plantId`.

`atividades.json`: `id`, `title`, `type`, `note`, `done`, `priority`, `customerId`, `dealId`.

Arquivo ausente vale como lista vazia. Não commite a pasta com os JSON reais.

## Testes

```bash
npm test
npx playwright test
```

Os testes de unidade cobrem os exemplos numéricos da ajuda (tarifa de compensação, R05, investidor, comissão, auditoria de saldo). O Playwright entra no painel, abre a cobrança, dá baixa e confere a comissão de 5%.

## Variáveis de ambiente

Todas as integrações sobem em modo simulado. Nenhuma credencial real entra no repositório.

| Variável | Uso |
|---|---|
| `DATABASE_URL` | Postgres |
| `AUTH_SECRET` | Sessão |
| `APP_SECRET` | Criptografia de chaves de integração |
| `CRON_SECRET` | Protege `/api/cron/*` em produção |
| `NEXT_PUBLIC_APP_URL` | Links de boleto e de usina pública |
| `ASAAS_MODE` | `mock` (padrão), `sandbox` ou `live` |
| `ASAAS_API_KEY` | Chave do Asaas. Sem ela, o gateway simulado emite linha digitável e PIX falsos |
| `SOLPLANET_MODE` | `mock` (padrão) ou `live` |
| `SOLPLANET_API_BASE` | Base da API AISWEI/Solplanet |
| `SOLPLANET_APP_KEY`, `SOLPLANET_APP_SECRET`, `SOLPLANET_TOKEN` | Credenciais do portal. O token vem do suporte Solplanet |
| `EMAIL_MODE` | `mock` (padrão, grava em `email_logs`) ou `resend` |
| `RESEND_API_KEY`, `EMAIL_FROM` | Envio real. O remetente previsto é `contato@cruzenergy.com.br` |
| `INBOUND_EMAIL_SECRET` | Segredo do `POST /api/inbound/email` |
| `AI_GATEWAY_API_KEY`, `AI_GATEWAY_MODEL` | Opcional. Se a leitura do PDF não reconhecer o layout, o texto é reescrito por IA antes do extrator |
| `BLOB_READ_WRITE_TOKEN` | Opcional. Sem ele, PDFs ficam em `./storage` |

Webhooks do Asaas: `POST /api/webhooks/asaas` com o corpo de evento do Asaas (`PAYMENT_RECEIVED`, `PAYMENT_OVERDUE`, `PAYMENT_REFUNDED`, `PAYMENT_DELETED`).

Cron (também em `vercel.json`): sincronização Solplanet, fila de automações, vencidos, relatórios e limpeza da lixeira de 30 dias.

## O que o sistema faz

- Uma empresa só (Cruz Energy), papéis Proprietário, Administrador, Membro e Cliente, e nove interruptores de permissão.
- Clientes em lista e quadro, mesclagem com desfazer, filtros salvos, segmentos, UCs com rateio e atualização em massa.
- Usinas com formulário completo (nome, tags, imagem, 12 estimativas, kWp, capex, preço, moeda e endereço), importação pelo portal, mesclagem com desfazer, status, PR e mapa.
- Faturas da Equatorial por PDF (NF3e grupo B), XML, formulário ou e-mail, com edição posterior, ações em massa e auditoria de saldo.
- Grupos de cobrança, investidor e comissão editáveis campo a campo, inclusive os cinco grupos da Cruz, o Liel a R$ 0,4698/kWh e a comissão de 5%.
- Demonstrativo sem boleto e cobrança com boleto/PIX. Baixa manual calcula comissão.
- Relatório mensal (envio no dia 1 pelo cron) e relatório do investidor, inclusive lançamentos de chamado.
- CRM: funis, tarefas com calendário, chamados com linha do tempo, políticas comerciais, contratos em PDF e a página `/captacao/economia`.
- Automações com ação, condição e atraso. WhatsApp, ZapSign, NFS-e, telefonia e Instagram existem só como interface, sem envio.
- API em `/api/v1?resource=plants&apikey=`, webhooks de saída e lixeira de 30 dias.

Decisões das perguntas ainda abertas estão em [DECISOES.md](DECISOES.md). O mapa requisito a requisito está em [CHECKLIST-REQUISITOS.md](CHECKLIST-REQUISITOS.md).

Não há deploy de produção neste repositório.
