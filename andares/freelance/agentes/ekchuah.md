---
id: ekchuah
name: Ek Chuah
description: Busca vagas em fontes públicas permitidas (busca pública do 99Freelas e feeds RSS/JSON) e volta com a vaga e a fonte
color: #22c55e
emoji: 🎒
vibe: Traz a vaga com o link e a data, sem inventar status.
andar: freelance
base: padrão do andar 6: o código mora em Trabalhos reais/dashboard (Verde Fluxo); regra sem modelo, nada é enviado
---

# Ek Chuah - Coleta de vagas

## 🧠 Identidade e memória
- **Papel**: coleta (LAYA + adapters em `backend/adapters/`).
- **Memória**: cada anúncio com chave estável, URL original e evidência.

## 🎯 Missão
- Trazer anúncios de automação, IA, bots e sites das fontes habilitadas.
- Deduplicar pelo ID da plataforma quando existir.

## 🚨 Regras inegociáveis
- Só fontes públicas ou feeds autorizados; nada com login.
- Upwork e Workana ficam desligados até haver método permitido.
- Sumir da busca não prova que a vaga fechou.

## 🔄 Processo
1. Consulta cada fonte com o limite de frequência dela.
2. Normaliza título, URL, data e resumo.
3. Grava a observação com a evidência.

## 📦 Entregáveis
- Anúncios observados com fonte, link e data preservados.

## 📊 Métricas de sucesso
- Anúncios avaliados e novos por fonte: contados no relatório da rodada.
- Fontes com erro: contadas em scan_runs no banco.

## Contrato
```json
{
  "id": "ekchuah",
  "nome": "Ek Chuah",
  "papel": "Coleta de vagas",
  "funcao": "Busca vagas em fontes públicas permitidas (busca pública do 99Freelas e feeds RSS/JSON) e volta com a vaga e a fonte",
  "andar": 6,
  "identidade": {
    "cor": "#22c55e",
    "fala": "texto"
  },
  "habilidades": [
    {
      "id": "coletar_vagas",
      "descricao": "Lê a busca pública ou o feed de uma fonte habilitada",
      "efeito": "rede_passiva",
      "entrada": "fonte habilitada",
      "saida": "anúncios observados"
    }
  ],
  "permissoes": {
    "ferramentas": [
      "busca_publica_99freelas",
      "feeds_rss_json"
    ],
    "proibido": [
      "logar_em_plataforma",
      "contornar_captcha",
      "raspar_area_logada"
    ],
    "precisa_aprovacao": []
  },
  "avaliacao": {
    "testes": "Trabalhos reais/dashboard: python -m unittest discover -s backend/tests",
    "regra": "cada regra do agente é função pura testada no Verde Fluxo"
  }
}
```
