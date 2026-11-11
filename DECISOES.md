# Decisões

Perguntas de `a-confirmar.md` que continuam sem resposta da operação. Cada uma virou uma opção configurável, com o padrão abaixo. Nada disso é apresentado como regra confirmada do sistema anterior.

| Código | Padrão adotado | Onde mudar |
|---|---|---|
| Q-01 | Status da usina sai dos inversores: normal, parcialmente offline, alarme, offline, sem comunicação, aguardando integração | `derivePlantStatus` |
| Q-02 | Credencial vira erro depois de 5 falhas seguidas | Configurações, `credentialErrorAfter` |
| Q-04 | Aba atual mostra a série diária e a potência instantânea dos inversores. Aba de clientes lista as UCs da usina | Usina |
| Q-05 | Inversor guarda nome, modelo, série, potência nominal, status e potência instantânea | Cadastro do dispositivo |
| Q-07 | Modalidades numéricas observadas na API interna: 1 A1, 3 A2, 2 A3, 4 A3a, 5 A4, 6 AS, 10 B1, 7 B2, 8 B3, 9 B4 | `TARIFF_MODALITIES` |
| Q-08 | UC de água existe como categoria, sem regra de cobrança própria | Campo `category` |
| Q-09 | Campo contrato da UC é texto livre, significado não confirmado | `contractNumber` |
| Q-10 | O motor de fórmula existe. As expressões de “Economia prevista 12m” e “% recomendado” ficam vazias até alguém gravar a fórmula | Propriedades da UC |
| Q-11 | Média de consumo usa a janela de 12 meses | `avgConsumptionMonths` |
| Q-13 | O posto HI é gravado e rotulado como “HI”, sem interpretação extra | Fatura |
| Q-14 | A captura por e-mail dinâmico está disponível e ligada na conta. A demonstração só cria a caixa da Maria Alfa | `autoCaptureEnabled` e `mailboxes` |
| Q-15 | Três NF3e reais da Equatorial GO (ref. 2026-11, mono, bi e trifásica) fecharam o extrator. Os testes usam textos sintéticos no mesmo formato, sem dados pessoais. Grupo B preenche só HFP. INJEÇÃO SCEE é a energia compensada recebida, não a injeção da própria UC. Quando o texto cola o ICMS como `NN,NN,NN`, entra a alíquota e o valor fica em branco. PDF fora do modelo fica em Erro. Com `AI_GATEWAY_API_KEY`, o texto é reescrito antes da segunda leitura | Upload de fatura |
| Q-16 | Auditoria tolera 0,01 kWh | `auditToleranceKwh` |
| Q-17 | Economia simultânea = (geração − injeção) × tarifa cheia. Compensada = kWh × tarifa de compensação, por UC | Relatório mensal |
| Q-18 | Rateio acima de 100% avisa e deixa gravar | `rateioMode`: `warn` ou `block` |
| Q-19 | A distribuição mostra usina, geradora, percentual e o disponível | `/unidades/distribuicao` |
| Q-22 | Ordem: tarifa (fixa, se houver) × energia, desconto da UC, abatimento do GD II. Arredondamento por linha, meia para cima, em centavos | `CalcOptions` |
| Q-23 | Na carência, se a regra “sem desconto” está ligada e não há compensação, o boleto é o valor da fatura. Se há compensação, vale o percentual de desconto na carência | UC e grupo de regras |
| Q-24 | “Unificadas” soma a fatura da concessionária, uma cobrança por UC. “Unificada por cliente + separadas” junta as UCs do mesmo cliente e não soma a fatura. “Separadas” é uma cobrança por UC, só a parte da geradora | `billingKind` |
| Q-25 | Iluminação, multas e outros entram no total só na regra R05. Na cobrança unificada, o que entra no total é o valor da conta, uma vez. O bloco da concessionária é demonstrativo | Cálculo |
| Q-26 | Juros 1% pró-rata de 30 dias e multa única de 2% são prévia local. O boleto delega o cálculo ao Asaas depois do vencimento | `previewFineInterest` |
| Q-27 | Envio: `not_sent`, `sent_email`, `sent_whatsapp` | Coluna da cobrança |
| Q-29 | Pagamento confirmado pelo webhook do Asaas. Cobrança vira Vencida no job diário quando o vencimento passou e não houve pagamento. Dá para desligar e deixar só a baixa manual | `overdueMode` |
| Q-30 | Comissão recorrente não tem prazo. Vale em toda cobrança paga depois da primeira | Grupo Comissão Liel |
| Q-31 | Status da comissão: `a_pagar`, `paga`, `estornada`, `nao_se_aplica` | Cobrança |
| Q-32 | Cancelamento ou estorno reverte a comissão. Há um vendedor: o responsável do cliente | `shouldReverseCommission` |
| Q-33 | Uma regra de investidor por usina. Falta de fatura avisa e gera o relatório marcado como incompleto | `investorMissingBills` |
| Q-34 | Com prioridade ligada, o excedente cobre o consumo em ordem. O percentual continua gravado para a auditoria | Usina |
| Q-35 | Na demonstração, Sol Nascente usa Boleto único e Buriti usa Regras ABC. O segmento “Boleto separado?” aponta para Boleto separados | Seed e aba de regras |
| Q-43 | Link pago também chega pelo webhook do Asaas. Recorrência e parcelamento existem no cadastro do link | Links de pagamento |
| Q-50 | Os nove campos do cliente seguem o inventário da tela: nascimento, profissão, estado civil, matrícula, dia de cobrança, próxima leitura, boleto separado, origem e observação. Os nomes originais dos personalizados não foram lidos (Q-85) | Propriedades |
| Q-51 | Pessoa e empresa do CRM são cadastros separados do cliente solar e podem ser ligados ao negócio | Negócios |
| Q-52 | Política comercial: preço fixo ou fórmula (base + operação). Exemplo: consumo médio × 0,85 | Produtos |
| Q-53 | Prioridade do chamado reutiliza Baixa, Média e Alta. A lista original não foi aberta | Chamados |
| Q-54 | Tipos de campo: texto, número, data, lista, booleano, fórmula, contador, status e moeda | `custom_field_definitions` |
| Q-55 | Contrato é PDF interno. ZapSign não envia nada | Contratos |
| Q-56 | Cartões do painel: status, potência, produção, cobranças em aberto, faturas, alertas e primeiros passos | `/painel` |
| Q-57 | Nove interruptores nomeados pela operação que a ajuda descreve: restringir negócios, restringir usinas, restringir links, ver financeiro, ver documento, gerir cobranças, gerir regras, gerir usuários, exportar | Configurações |
| Q-58 | Mapa com OpenStreetMap e marcadores, sem chave do Google | `/usinas/mapa` |
| Q-59 | Equivalências configuráveis: 0,075 kg CO₂/kWh, 0,0005 árvore/kWh, 4 km evitados/kWh | `settings` |
| Q-60 | Sistema só da Cruz. Sem multiempresa e sem planos vendidos a terceiros | Conta única |
| Q-61 | Condições iniciais: status da cobrança, do negócio, da fatura, do chamado, tag e campo personalizado | Automação |
| Q-62 | Agente de IA do inbox não responde sozinho. A tela deixa a sugestão desligada | Inbox |
| Q-64 | PR = geração do mês ÷ estimativa do mês × 100. Irradiação não entra enquanto a fonte não for confirmada | Usina |
| Q-65 | Clima não é buscado de um provedor | — |
| Q-66 | Estimativa mensal é editável. O botão de sincronismo não inventa PVGIS | Usina |
| Q-67 | CPF some para quem não tem o interruptor de ver documento. Lixeira de 30 dias e trilha em `audit_logs` | Permissões |
| Q-68 | Interface em português e valores em BRL | Pedido deste projeto |
| Q-69 | Busca no topo. Convite de usuário em Configurações. Não há programa de recompensas | — |
| Q-70 | Desconto por pagamento antecipado existe na política comercial e nasce desligado | `earlyPaymentDiscountEnabled` |
| Q-71 | Exportação `.xlsx` de clientes, UCs, faturas, cobranças e usinas | `/api/export` |
| Q-72 | Avisos: alerta de PR, fatura com erro, cobrança paga, lead da captação | Sino do painel |
| Q-73 | Na unidade geradora, o desconto incide sobre compensado + simultâneo, e o simultâneo entra no posto HFP | Regra da unidade geradora |
| Q-74 | Passos de Contrato PF, Contrato PJ e Relatório de economia mensal são modelos editáveis, porque o original não foi aberto | Automações inativas |
| Q-75 | O aviso da Lei 14.300 fica com o texto “ainda não confirmado” até alguém gravar o texto literal | Configurações |
| Q-76 | Dias vazio significa zero: o vencimento é o da fatura. Dia fixo cai no mês seguinte ao de referência, limitado ao último dia | `CalcOptions` |
| Q-77 | Variáveis: `{{name}}`, `{{Billing_link}}`, `{{automation_document_link}}`, `{{due_date}}`, `{{amount}}`, `{{plant_name}}`, `{{reference_month}}`, `{{customer_document}}` | Modelos |
| Q-78 | Os três e-mails (produção, cobrança, cobrança vencida) têm texto próprio da Cruz | Modelos |
| Q-79 | O formulário manual pede UC, mês, vencimento, valores, posto HFP e multa detalhada | Nova fatura |
| Q-80 | O relatório do investidor mostra regra, faturado, dedução, lançamentos e valor a pagar | `/relatorios` |
| Q-81 | Volume não se aplica a uma base de demonstração | — |
| Q-82 | Tooltips de total e equivalência usam texto nosso | Relatório |
| Q-83 | Plano Avançado informativo, sem franquia cobrada | Configurações |
| Q-84 | Dedução dinâmica: `not_applicable` (outras podem ser acrescentadas). Agrupamento: mês de competência ou mês de pagamento | Regra do investidor |
| Q-85 | Etapas do O&M: Entrada, Diagnóstico, Execução, Concluído. Leads: Novo lead | Funis |
| Q-86 | Tarifa HP vazia reutiliza a tarifa HFP | Cálculo |
| Q-87 | Catálogo com as 126 concessionárias da API. A diferença até ~139 não foi inventada; dá para informar outro slug | Formulário da UC |

Q-29, Q-22, Q-14, Q-35 e Q-60 eram as que mais bloqueavam. Q-15 e Q-60 estão fechadas: a leitura da NF3e da Equatorial GO entrou, e o sistema é só da Cruz. As outras seguem com o padrão desta tabela.
