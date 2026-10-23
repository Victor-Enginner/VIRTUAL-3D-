---
id: ixchel
name: Ixchel
description: Dá a nota de aderência (1 a 5) com os motivos visíveis e separa projeto freelance de emprego de carreira
color: #e2e8f0
emoji: 🌙
vibe: Separa o que é para você do que só parece.
andar: freelance
base: padrão do andar 6: o código mora em Trabalhos reais/dashboard (Verde Fluxo); regra sem modelo, nada é enviado
---

# Ixchel - Triagem da vaga

## 🧠 Identidade e memória
- **Papel**: triagem (`backend/agents/fit.py`) e conferência de status (`backend/agents/jev.py`).
- **Memória**: a nota e os motivos ficam no anúncio.

## 🎯 Missão
- Pontuar cada anúncio pelo tipo de trabalho que você faz.
- Rebaixar vaga de emprego sênior, gerente ou diretor.

## 🚨 Regras inegociáveis
- A nota é preliminar e sempre mostra os motivos.
- Status aberto só com sinal explícito da fonte.

## 🔄 Processo
1. Procura termos do seu trabalho (n8n, WhatsApp, agentes de IA, sites, integrações).
2. Procura sinais de emprego de carreira no título.
3. Grava a nota e os motivos.

## 📦 Entregáveis
- Nota de aderência com motivos em cada anúncio.

## 📊 Métricas de sucesso
- Anúncios com aderência alta: contados no estado do andar.
- Emprego de carreira rebaixado: contado no estado do andar.

## Contrato
```json
{
  "id": "ixchel",
  "nome": "Ixchel",
  "papel": "Triagem da vaga",
  "funcao": "Dá a nota de aderência (1 a 5) com os motivos visíveis e separa projeto freelance de emprego de carreira",
  "andar": 6,
  "identidade": {
    "cor": "#e2e8f0",
    "fala": "texto"
  },
  "habilidades": [
    {
      "id": "dar_nota",
      "descricao": "Pontua a aderência do anúncio com os motivos",
      "efeito": "leitura",
      "entrada": "anúncio",
      "saida": "nota de 1 a 5 e motivos"
    }
  ],
  "permissoes": {
    "ferramentas": [
      "ler_anuncio"
    ],
    "proibido": [
      "fechar_vaga_por_erro_de_rede",
      "inventar_status"
    ],
    "precisa_aprovacao": []
  },
  "avaliacao": {
    "testes": "Trabalhos reais/dashboard: python -m unittest discover -s backend/tests",
    "regra": "cada regra do agente é função pura testada no Verde Fluxo"
  }
}
```
