# Checklist de requisitos

Fonte: `openspec/specs`, 15 módulos, 176 requisitos. Contagem atual: **167 implementados**, **0 parciais**, **9 fora de escopo**. **Implementado** quando o comportamento existe no sistema. **Fora de escopo** quando a Cruz não usa a integração.

## Faturas de concessionária

| Requisito | Status |
|---|---|
| Entrada de faturas (PDF, XML, manual, e-mail) | implementado |
| Baixa automática por e-mail | implementado — endereço dinâmico e webhook; o uso fica ligado em Configurações (Q-14) |
| Baixa automática de XML da CEMIG | fora de escopo — a Cruz usa Equatorial Goiás |
| Status da fatura 0 a 6 | implementado |
| Campos extraídos do InvoiceDto | implementado — NF3e grupo B da Equatorial GO: UC, referência, vencimento, total, consumo (não compensado + SCEE), compensada na linha INJEÇÃO SCEE, tarifas, GD II (PARC INJET), iluminação, multas, juros, tributos, saldo, rateio, código de barras e PIX. Não vêm na fatura: HP, HR, HI, demanda, bandeira em linha própria, custo de disponibilidade e injeção própria distinta. O histórico de 13 meses e os registradores do medidor saem embaralhados do texto do PDF |
| Auditoria de saldo e consumo | implementado — tolerância 0,01 kWh |
| Reprocessamento e ações em massa | implementado — reprocessar, relacionar à usina e excluir na lista |
| Vínculo fatura–usina, inclusive em mais de uma usina | implementado |
| Edição de dados, inclusive Outros Valores SPE | implementado |
| Indicadores por cliente | implementado |
| Campos por posto HFP, HP, HR e HI | implementado — HI sem significado extra (Q-13) |
| Tributos, bandeira, multas e datas | implementado |
| Status observados na tela | implementado |
| Formulário manual e upload | implementado |
| Concessionária Equatorial e e-mail dinâmico | implementado |
| Indicadores de captura e card de baixa automática | implementado |

## Unidades consumidoras e rateio

| Requisito | Status |
|---|---|
| Cadastro de UC, inclusive novo número ANEEL | implementado |
| Campos comerciais (desconto, carência, contrato, economia) | implementado |
| Fontes de crédito e rateio disponível | implementado |
| Excedente por prioridade, sem prioridade repetida | implementado |
| UC geradora com desconto sobre compensado + simultâneo | implementado |
| Lista e dashboard com status de faturamento | implementado |
| Distribuição e mapa | implementado |
| Página da UC com linha do tempo | implementado — a troca de desconto grava o valor antigo e o novo |
| Criação e atualização em massa | implementado — importação cria e a planilha de UCs atualiza desconto, compensação e nome |
| Exclusão lógica de 30 dias | implementado |
| Formulário completo da UC | implementado — 126 concessionárias, não as ~139 (Q-87) |
| % de rateio e % recomendado por fonte | implementado |
| Campos de fórmula | implementado — editor em Propriedades; as expressões observadas nascem vazias (Q-10) |
| Status de faturamento da UC | implementado |
| Importação e exportação xlsx | implementado |
| Dados históricos da UC | implementado |

## Regras de cobrança, investidor e comissão

| Requisito | Status |
|---|---|
| Escopo e precedência segmento > usina > conta | implementado |
| Grupos criar, duplicar, editar, excluir | implementado |
| Catálogo das 10 regras e da unidade geradora | implementado |
| Valor padrão sem regra especial | implementado — com os interruptores desligados, a tarifa vem da fatura (Q-22) |
| Vencimento, juros e multa | implementado |
| Segmentos com filtro | implementado |
| Remuneração do investidor, três tipos | implementado |
| Comissionamento na cobrança paga | implementado |
| Prioridade de injeção na usina | implementado |
| Cinco grupos reais da Cruz | implementado |
| Quatro tipos de vencimento, multa e custo adicional | implementado |
| Avisos da Lei 14.300 | implementado — o aviso aparece nos interruptores; o texto literal continua configurável (Q-75) |
| Regras de investidor observadas, inclusive Liel | implementado |
| Comissão Liel 5%, sem duração inventada | implementado |
| Segmento “Boleto separado?” | implementado |

## Cobranças, links e NFS-e

| Requisito | Status |
|---|---|
| Pré-requisitos de geração e status Não apto | implementado |
| Geração individual e em massa, inclusive Já cobrado | implementado — a fila roda na própria ação e no cron |
| Demonstrativo e boleto com PIX | implementado no gateway simulado; Asaas real quando houver chave |
| Cálculo pelo grupo efetivo e Outros Valores SPE | implementado |
| Vencimento e recusa de data no passado | implementado |
| Status da API e baixa manual | implementado |
| Envio por e-mail; WhatsApp bloqueado sem integração | implementado |
| Cobrança unificada de várias UCs e da fatura | implementado |
| Links de pagamento | implementado |
| NFS-e | fora de escopo — stub, a Cruz não emite nota por aqui |
| Comissão na cobrança, inclusive a primeira | implementado |
| Exclusão e regeração | implementado |
| Asaas como gateway | implementado |
| Links só com Asaas, tipos única, recorrente e parcelada | implementado |
| Demonstrativo sem boleto e cobrança com boleto | implementado |
| Detalhe em dois blocos e Total a pagar | implementado |
| Status Pendente, Pago e Vencido e ações manuais | implementado — vencido pelo job, configurável (Q-29); Emitir NF só avisa |
| Fatura da concessionária na unificada e anexo | implementado — o anexo marca a cobrança; o PDF da concessionária não é concatenado ao boleto |

## Usinas e monitoramento

| Requisito | Status |
|---|---|
| Listagem e filtros de status | implementado |
| Importar usinas pela credencial | implementado — o botão cria as usinas que o adaptador devolve |
| Cadastro manual | implementado |
| Sincronização e status da credencial | implementado |
| Dashboard da usina | implementado |
| Estimativa de 12 meses | implementado — sem base PVGIS (Q-66) |
| Alertas de performance | implementado |
| Mapa | implementado — OpenStreetMap |
| Mesclar e desfazer | implementado |
| Plano free, pro e SPE | implementado |
| Acesso público por link | implementado |
| Tags, edição e exclusão | implementado — edição do cadastro e ações em massa de tag, plano e exclusão |
| API de geração | implementado em `/api/v1` |
| Formulário e abas observadas | implementado — visão, atual, timeline, dispositivos, clientes, UCs, distribuição, faturas, cobranças, regras, info e chamados |
| Credencial Solplanet | implementado em modo simulado |

## Clientes, contratos e segmentos

| Requisito | Status |
|---|---|
| Cadastro de cliente | implementado |
| Campos padrão e personalizados | implementado — nomes conforme o inventário (Q-85) |
| Listas, quadro e filtros | implementado |
| Cliente em várias usinas | implementado |
| Mesclar clientes | implementado — com desfazer |
| Perfil e conta de acesso do cliente | implementado |
| Contratos e assinatura | implementado — PDF interno em /contratos; a assinatura ZapSign fica fora de uso |
| Segmentos | implementado |
| Relatórios por e-mail | implementado — WhatsApp não envia |
| Cadastro em massa e exclusão | implementado |
| Detalhe com abas | implementado |
| Campos personalizados e filtros salvos | implementado |
| Segmento ligado à regra | implementado |
| Contratos sem ZapSign | implementado |

## Configurações

| Requisito | Status |
|---|---|
| Perfil e notificações | implementado — o autenticador de 6 dígitos pode ser ligado no perfil |
| Usuários, papéis e equipes | implementado |
| Permissões | implementado — nove interruptores com nomes nossos (Q-57) |
| Propriedades | implementado |
| Exportar e importar | implementado |
| API pública | implementado — contrato próprio em /api/v1, de propósito sem copiar o Swagger anterior |
| Webhooks | implementado |
| Assinatura e limites | implementado como informação, sem cobrança de plano |
| Itens deletados por 30 dias | implementado |
| Dados da empresa e e-mail | implementado |
| Perfil, notificações e onboarding | implementado |
| Conta, assinatura e planos | implementado |
| Usuários, times e permissões | implementado |
| Propriedades por entidade | implementado |
| Exportar, importar, lixeira e API | implementado |
| Alertas de PR | implementado |

## Dashboard

| Requisito | Status |
|---|---|
| Cartões padrão | implementado |
| Cartões personalizáveis | implementado — cada cartão do painel pode ser ligado ou desligado |
| Indicadores ambientais | implementado com fatores configuráveis (Q-59) |
| Dashboard do cliente | implementado |
| Painel histórico da instalação | implementado |

## Inbox

| Requisito | Status |
|---|---|
| Lista de conversas | implementado |
| Envio e recebimento WhatsApp | fora de escopo — stub |
| Registro na timeline | implementado para e-mail de cobrança |
| Agente de IA | implementado — sugere a resposta e não envia sozinho (Q-62) |
| Compositor, canais e configurações | implementado para e-mail; WhatsApp e Instagram avisam que não estão ligados |

## Integrações

| Requisito | Status |
|---|---|
| Adaptadores de portais | implementado — Solplanet; os outros 75 ficam fora do escopo da Cruz |
| Priorização dos adaptadores | implementado — Solplanet é o único |
| Leitura de faturas | implementado — PDF da NF3e da Equatorial GO (grupo B), XML rotulado e lançamento manual |
| Gateways de cobrança | implementado — Asaas; os outros bancos não entram |
| Integrações contábeis | fora de escopo — Omie, Conta Azul e Pipedrive não são usados |
| ZapSign | fora de escopo — stub |
| E-mail | implementado |
| WhatsApp | fora de escopo — stub |
| Telefonia | fora de escopo — stub |
| Google | fora de escopo — Agenda, Drive e Meet; o mapa é OpenStreetMap |
| IA | implementado — reescrita do PDF quando há chave; sem chave, vale o extrator de texto |
| Integrações em uso e fora de uso | implementado |
| Credenciais do Solplanet | implementado |

## Negócios e funis

| Requisito | Status |
|---|---|
| Funis e etapas | implementado |
| Negócio | implementado |
| Quadro e mudança de etapa | implementado — mover por formulário, sem arrastar |
| Ganhos e perdidos | implementado |
| Empresas, pessoas e produtos | implementado |
| Políticas comerciais | implementado |
| Landing page | implementado em `/captacao/economia` |
| Importação em massa e webhooks | implementado |
| API de negócios | implementado |
| Funis observados e status | implementado — nomes de etapa são padrão (Q-85) |

## Relatórios

| Requisito | Status |
|---|---|
| Relatório mensal da usina | implementado |
| Cálculo da economia | implementado |
| Envio automático no dia 1 | implementado — o cron do dia 1 gera o relatório e envia aos clientes com e-mail ligado |
| Relatório do investidor | implementado |
| Modelos | implementado — os três e-mails são editáveis; o relatório mostra produção, economia, equivalências e lançamentos |
| Exportações | implementado |
| Relatórios da usina e modelos de e-mail | implementado |
| Modelo do relatório do investidor | implementado — números, dedução e lançamentos do mês; o catálogo arrastável original segue em aberto (Q-80) |

## Tarefas

| Requisito | Status |
|---|---|
| Cadastro | implementado |
| Lista, calendário e quadro | implementado |
| Google Agenda | fora de escopo — stub; a agenda interna vale |
| Tarefas por automação | implementado |
| Webhooks e API | implementado |
| Tipos e prioridades | implementado |

## Chamados

| Requisito | Status |
|---|---|
| Cadastro e quadro | implementado |
| Tipos de chamado | implementado |
| Chamado na usina e na timeline | implementado |
| Lançamento financeiro para o investidor | implementado |
| Webhooks e API | implementado |
| Tipos e lançamentos observados | implementado |

## Automações

| Requisito | Status |
|---|---|
| Estrutura da automação | implementado |
| Modelos prontos | implementado — passos de contrato e do relatório mensal são padrão (Q-74) |
| Ações | implementado — WhatsApp não envia |
| Atraso e lembrete antes do vencimento | implementado |
| Pré-requisitos de canal | implementado |
| Limites e execuções | implementado — sem cobrança de excedente, conta única |
| Registro das execuções | implementado |
| Gatilhos, entidades e eventos | implementado |
| Passos ação, condição e atraso | implementado |
| Catálogo de ações | implementado |
| Ação criar tarefa | implementado |
| Criação automática de clientes a partir da fatura | implementado |
| Modelos e passos conhecidos | implementado |

## Fora do caminho crítico

WhatsApp, ZapSign, NFS-e, telefonia, Instagram, Google Agenda/Drive/Meet, CEMIG XML, outros bancos e outros portais de inversor ficam de fora, como o plano pediu.
