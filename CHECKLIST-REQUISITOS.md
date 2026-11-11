# Checklist de requisitos

Fonte: `openspec/specs`, 15 módulos, 176 requisitos. Status: **implementado** quando o comportamento existe no sistema; **parcial** quando a regra funciona com o padrão de [DECISOES.md](DECISOES.md) ou quando a integração real depende de credencial; **pendente** quando ficou de fora de propósito.

## Faturas de concessionária

| Requisito | Status |
|---|---|
| Entrada de faturas (PDF, XML, manual, e-mail) | implementado |
| Baixa automática por e-mail | parcial — endereço dinâmico, webhook de entrada e senha de desbloqueio; falta confirmar se a Cruz usa (Q-14) |
| Baixa automática de XML da CEMIG | pendente — interface apenas; a Cruz usa Equatorial |
| Status da fatura 0 a 6 | implementado |
| Campos extraídos do InvoiceDto | parcial — postos, tributos, bandeira e datas; o PDF real da Equatorial ainda não foi fornecido (Q-15) |
| Auditoria de saldo e consumo | implementado — tolerância 0,01 kWh |
| Reprocessamento e ações em massa | parcial — reprocessar uma fatura; exclusão lógica existe, a ação em massa de relacionar várias de uma vez não tem tela própria |
| Vínculo fatura–usina, inclusive em mais de uma usina | implementado |
| Edição de dados, inclusive Outros Valores SPE | parcial — o lançamento manual grava o campo e o cálculo abate; não há tela de edição depois de gravada além de reprocessar |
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
| Página da UC com linha do tempo | parcial — a página e a timeline existem; a alteração de desconto pela tela ainda não grava o antes/depois |
| Criação e atualização em massa | parcial — importação xlsx cria; atualização em massa de UC existente não |
| Exclusão lógica de 30 dias | implementado |
| Formulário completo da UC | implementado — 126 concessionárias, não as ~139 (Q-87) |
| % de rateio e % recomendado por fonte | implementado |
| Campos de fórmula | parcial — motor pronto, expressões vazias (Q-10) |
| Status de faturamento da UC | implementado |
| Importação e exportação xlsx | implementado |
| Dados históricos da UC | implementado |

## Regras de cobrança, investidor e comissão

| Requisito | Status |
|---|---|
| Escopo e precedência segmento > usina > conta | implementado |
| Grupos criar, duplicar, editar, excluir | parcial — criar via seed e duplicar; editar os campos na tela ainda não |
| Catálogo das 10 regras e da unidade geradora | implementado |
| Valor padrão sem regra especial | parcial — não há fórmula “sem regra”; a Cruz sempre usa tarifa fixa. O caminho sem regra usa a tarifa da fatura e está documentado (Q-22) |
| Vencimento, juros e multa | implementado |
| Segmentos com filtro | implementado |
| Remuneração do investidor, três tipos | implementado |
| Comissionamento na cobrança paga | implementado |
| Prioridade de injeção na usina | implementado |
| Cinco grupos reais da Cruz | implementado |
| Quatro tipos de vencimento, multa e custo adicional | implementado |
| Avisos da Lei 14.300 | parcial — o lugar existe; o texto literal espera Q-75 |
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
| NFS-e | pendente — stub, fora de uso na Cruz |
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
| Importar usinas pela credencial | parcial — sincronismo do adaptador; não há varredura que crie usina nova a partir do portal |
| Cadastro manual | parcial — o seed e o banco cobrem o formulário; a tela de criar usina não foi exposta |
| Sincronização e status da credencial | implementado |
| Dashboard da usina | implementado |
| Estimativa de 12 meses | implementado — sem base PVGIS (Q-66) |
| Alertas de performance | implementado |
| Mapa | implementado — OpenStreetMap |
| Mesclar e desfazer | parcial — colunas `mergedIntoId` e `isCluster`; sem tela de mesclar |
| Plano free, pro e SPE | implementado |
| Acesso público por link | implementado |
| Tags, edição e exclusão | parcial — tags no cadastro e exclusão lógica; edição em massa não |
| API de geração | implementado em `/api/v1` |
| Formulário e abas observadas | parcial — visão, dispositivos, UCs, regras, info e chamados |
| Credencial Solplanet | implementado em modo simulado |

## Clientes, contratos e segmentos

| Requisito | Status |
|---|---|
| Cadastro de cliente | implementado |
| Campos padrão e personalizados | implementado — nomes conforme o inventário (Q-85) |
| Listas, quadro e filtros | parcial — lista e busca; quadro kanban de clientes não |
| Cliente em várias usinas | implementado |
| Mesclar clientes | parcial — coluna `mergedIntoId`, sem ação na tela |
| Perfil e conta de acesso do cliente | implementado |
| Contratos e assinatura | parcial — entidade pronta; ZapSign não envia |
| Segmentos | implementado |
| Relatórios por e-mail | implementado — WhatsApp não envia |
| Cadastro em massa e exclusão | implementado |
| Detalhe com abas | implementado |
| Campos personalizados e filtros salvos | parcial — campos sim; filtros salvos nomeados não |
| Segmento ligado à regra | implementado |
| Contratos sem ZapSign | implementado |

## Configurações

| Requisito | Status |
|---|---|
| Perfil e notificações | implementado — 2FA fica no usuário, sem tela de ativar o aplicativo autenticador |
| Usuários, papéis e equipes | implementado |
| Permissões | implementado — nove interruptores com nomes nossos (Q-57) |
| Propriedades | parcial — definições semeadas; a tela de criar campo não está em Configurações |
| Exportar e importar | implementado |
| API pública | parcial — recursos equivalentes, contrato próprio, não a cópia do Swagger |
| Webhooks | implementado |
| Assinatura e limites | implementado como informação, sem cobrança de plano |
| Itens deletados por 30 dias | implementado |
| Dados da empresa e e-mail | implementado |
| Perfil, notificações e onboarding | implementado |
| Conta, assinatura e planos | implementado |
| Usuários, times e permissões | implementado |
| Propriedades por entidade | parcial — ver acima |
| Exportar, importar, lixeira e API | implementado |
| Alertas de PR | implementado |

## Dashboard

| Requisito | Status |
|---|---|
| Cartões padrão | implementado |
| Cartões personalizáveis | parcial — conjunto fixo, sem editor de arrastar cartão (Q-56) |
| Indicadores ambientais | implementado com fatores configuráveis (Q-59) |
| Dashboard do cliente | implementado |
| Painel histórico da instalação | implementado |

## Inbox

| Requisito | Status |
|---|---|
| Lista de conversas | implementado |
| Envio e recebimento WhatsApp | pendente — stub |
| Registro na timeline | implementado para e-mail de cobrança |
| Agente de IA | parcial — não responde sozinho (Q-62) |
| Compositor, canais e configurações | implementado para e-mail; WhatsApp e Instagram avisam que não estão ligados |

## Integrações

| Requisito | Status |
|---|---|
| Adaptadores de portais | parcial — só Solplanet; os outros 75 ficam de fora |
| Priorização dos adaptadores | implementado — Solplanet é o único |
| Leitura de faturas | implementado para Equatorial, com limite do Q-15 |
| Gateways de cobrança | implementado — Asaas; os outros bancos não entram |
| Integrações contábeis | pendente — Omie, Conta Azul e Pipedrive não são usados |
| ZapSign | pendente — stub |
| E-mail | implementado |
| WhatsApp | pendente — stub |
| Telefonia | pendente — stub |
| Google | pendente — Agenda, Drive e Meet só como aviso; mapa é OpenStreetMap |
| IA | parcial — reescrita do PDF quando há chave |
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
| Políticas comerciais | implementado no domínio e no seed |
| Landing page | implementado em `/captacao/economia` |
| Importação em massa e webhooks | parcial — webhooks sim; importação de negócios por planilha não |
| API de negócios | implementado |
| Funis observados e status | implementado — nomes de etapa são padrão (Q-85) |

## Relatórios

| Requisito | Status |
|---|---|
| Relatório mensal da usina | implementado |
| Cálculo da economia | implementado |
| Envio automático no dia 1 | parcial — o cron existe; o envio em massa do dia 1 não dispara sozinho sem um job já gravado |
| Relatório do investidor | implementado |
| Modelos | parcial — e-mails e o relatório; editor visual de cartões não |
| Exportações | implementado |
| Relatórios da usina e modelos de e-mail | implementado |
| Modelo do relatório do investidor | parcial — página com os números e os lançamentos, sem editor de cartões (Q-80) |

## Tarefas

| Requisito | Status |
|---|---|
| Cadastro | implementado |
| Lista, calendário e quadro | parcial — lista e quadro; calendário é a mesma lista com a data |
| Google Agenda | pendente — stub |
| Tarefas por automação | implementado |
| Webhooks e API | implementado |
| Tipos e prioridades | implementado |

## Chamados

| Requisito | Status |
|---|---|
| Cadastro e quadro | implementado |
| Tipos de chamado | implementado |
| Chamado na usina e na timeline | parcial — lista na usina; timeline do chamado não |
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
