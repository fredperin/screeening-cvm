# Setor: Logística (galpões)

Abordagem do setor para a análise de FIIs. Vai sendo completada a cada fundo analisado; as análises ficam em
`secoes/fiis/analises/logistica/{TICKER}-AAAA-MM-DD.md`. O resumo curto que aparece no site ("O que olhar") fica em
`secoes/fiis/setores.json` → `setores.Logística.o_que_olhar` (manter os dois coerentes).

## Fundos do setor
- Atribuídos na análise (segmento CVM genérico): HGLG11 (CVM: Multicategoria).
- Os de segmento CVM "Logística" entram automaticamente (`segmento_cvm` em `setores.json`).

## O que olhar (ordem de importância)
1. **Preço contra o imóvel**: cap rate implícito no preço contra o do laudo e contra a mediana do setor; preço implícito por m²
   contra o custo de reposição de um galpão novo (terreno + obra). Desconto grande por m² com imóvel bom = preço abaixo do custo de construir.
2. **Localização**: peso da receita no raio de até 30 km de São Paulo e perto das rodovias (Anhanguera/Bandeirantes, Dutra, Régis, Castello);
   galpões fora dos grandes centros têm mais vacância e menos poder de reajuste.
3. **Contratos**: atípicos e build to suit (prazo longo, multa alta, sem revisão) dão previsibilidade; típicos permitem revisão a cada 3 anos
   (ganho quando o aluguel de mercado sobe). Ver o % da receita que vence em 12 meses e em até 3 meses.
4. **Locatários**: concentração (maior locatário e maior setor) e crédito (e-commerce, varejo, indústria automotiva, operadores logísticos).
5. **Vacância**: nível e tendência, por região. Em logística a vacância física e a financeira costumam andar juntas.
6. **Estrutura**: alavancagem (securitização de recebíveis e obrigações por aquisição de imóveis), que reduz o valor que sobra para o cotista
   e explica parte do desconto no P/VP.
7. **Renda**: distribuído ÷ resultado (perto de 100% = sem folga), resultado por cota por mês contra o rendimento pago, receita crescendo por
   aquisição (emissões) ou por reajuste.

## Faixas de referência
(A preencher com as análises: medianas do setor no site em cada data e o que se aprender sobre custo de reposição e cap rate de mercado.)

## Limites dos dados da CVM para o setor
- A região do imóvel só vem no endereço (texto livre); não há classificação padronizada (raio de SP, classe AAA/A/B).
- Prazo médio dos contratos (WAULT), revisões e locatários por nome só aparecem nos relatórios gerenciais (aba Documentos).
- A receita das SPEs não aparece como aluguel no informe trimestral; o cap rate do site exclui as SPEs.

## Análises feitas
- (nenhuma ainda; a primeira será HGLG11)
