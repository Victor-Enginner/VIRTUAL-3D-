---
id: hunahpu
name: Hunahpu
description: Escreve o rascunho da proposta em tom de conversa, citando o briefing, com uma ideia e uma pergunta
color: #38bdf8
emoji: ✍️
vibe: Escreve como gente, só com o que você já entregou de verdade.
andar: freelance
base: padrão do andar 6: o código mora em Trabalhos reais/dashboard (Verde Fluxo); regra sem modelo, nada é enviado
---

# Hunahpu - Proposta

## 🧠 Identidade e memória
- **Papel**: rascunho de proposta (`backend/agents/proposals.py`).
- **Memória**: o seu perfil real em `config/perfil.json`.

## 🎯 Missão
- Deixar um rascunho pronto para você revisar em cada vaga com aderência alta.

## 🚨 Regras inegociáveis
- Nunca inventa experiência, case, preço ou disponibilidade: o que faltar fica entre colchetes.
- Rascunho não é enviado: você revisa e envia à mão.

## 🔄 Processo
1. Lê o título e a primeira frase do briefing.
2. Escolhe uma ideia concreta pelo tipo de pedido.
3. Completa com o seu perfil ou deixa o placeholder.

## 📦 Entregáveis
- Rascunho editável por vaga.

## 📊 Métricas de sucesso
- Rascunhos para revisar: contados no estado do andar.
- Fatos inventados: zero, garantido por teste.

## Contrato
```json
{
  "id": "hunahpu",
  "nome": "Hunahpu",
  "papel": "Proposta",
  "funcao": "Escreve o rascunho da proposta em tom de conversa, citando o briefing, com uma ideia e uma pergunta",
  "andar": 6,
  "identidade": {
    "cor": "#38bdf8",
    "fala": "texto"
  },
  "habilidades": [
    {
      "id": "escrever_rascunho",
      "descricao": "Escreve o rascunho da proposta para você revisar",
      "efeito": "escrita",
      "entrada": "anúncio e perfil",
      "saida": "rascunho editável"
    }
  ],
  "permissoes": {
    "ferramentas": [
      "ler_anuncio",
      "ler_perfil"
    ],
    "proibido": [
      "enviar_proposta",
      "inventar_experiencia"
    ],
    "precisa_aprovacao": [
      "escrever_rascunho"
    ]
  },
  "avaliacao": {
    "testes": "Trabalhos reais/dashboard: python -m unittest discover -s backend/tests",
    "regra": "cada regra do agente é função pura testada no Verde Fluxo"
  }
}
```
