"""Leitor de arXiv do laboratório do Paraíso — lê o paper INTEIRO, sem LLM.

Pedido do Victor (14/10/2026): toda evolução dos agentes da ala do Paraíso vem de paper lido de ponta a ponta,
entendendo as entrelinhas. Este leitor faz por algoritmo o que um bom leitor faz à mão:
  1. baixa o PDF oficial (O:\\data\\arxiv\\pdfs) e os metadados da API do arXiv;
  2. lê TODAS as páginas e reconhece as seções (incluindo Limitações e Apêndice);
  3. confronta RESUMO × CORPO: cada número do resumo é procurado no texto, com a página e a frase em volta —
     é ali que aparece a condição que o resumo omite ("only when", "on X benchmark", "with N runs");
  4. caça ressalvas: limitação, suposição, falha, ameaça à validade, com a página;
  5. grava laboratorio/estudos/<id>.md (memória do projeto) e um .json com tudo para os agentes lerem.

Uso:  laboratorio/.venv/Scripts/python laboratorio/leitor_arxiv.py 2609.38983 [outros ids...]
Citações curtas (uma frase) só para estudo interno; o estudo resume com palavras próprias."""
import json, re, sys, time, urllib.request
from pathlib import Path
from pypdf import PdfReader

RAIZ = Path(__file__).resolve().parent
PDFS = Path(r'O:\data\arxiv\pdfs')
ESTUDOS = RAIZ / 'estudos'
UA = {'User-Agent': 'paraiso-laboratorio/1.0 (estudo local; contato: dono do projeto)'}

# seções que importam, na ordem em que costumam aparecer (cabeçalho numerado ou não)
SECOES = ['abstract', 'introduction', 'related work', 'background', 'method', 'approach', 'methodology', 'experiment',
          'evaluation', 'results', 'discussion', 'analysis', 'limitation', 'threats to validity', 'ethic', 'conclusion',
          'references', 'appendix']
RESSALVAS = [
    r'\bwe assume\b', r'\bassum(e|es|ing|ption)\b', r'\bonly (when|if|on|for|in)\b', r'\blimitation', r'\bfails?\b',
    r'\bdoes not (generalize|hold|scale|transfer)\b', r'\bnot (evaluated|tested|guaranteed)\b', r'\bthreats? to validity\b',
    r'\bcaveat', r'\bin contrast\b', r'\bhowever\b', r'\bunder (the|our) (assumption|setting)', r'\bsingle (run|seed|dataset)\b',
    r'\bsmall (sample|dataset)\b', r'\bmay not\b', r'\bwe do not\b', r'\bfuture work\b', r'\bcherry', r'\bsensitive to\b',
]
NUMERO = re.compile(r'(?<![\w.])(\d{1,3}(?:[.,]\d+)?)\s?(%|x\b|×|pp\b|points?\b|ms\b|s\b|tokens?\b|B\b|M\b)?')


def baixar(arxiv_id):
    """Metadados pela API oficial e PDF pelo endereço oficial (sem espelhos)."""
    PDFS.mkdir(parents=True, exist_ok=True)
    meta_xml = urllib.request.urlopen(urllib.request.Request(
        f'https://export.arxiv.org/api/query?id_list={arxiv_id}', headers=UA), timeout=60).read().decode('utf-8')
    entrada = re.search(r'<entry>(.*?)</entry>', meta_xml, re.S)
    if not entrada: raise SystemExit(f'{arxiv_id}: não achei na API do arXiv')
    e = entrada.group(1)
    meta = {
        'id': arxiv_id,
        'titulo': ' '.join(re.search(r'<title>(.*?)</title>', e, re.S).group(1).split()),
        'resumo': ' '.join(re.search(r'<summary>(.*?)</summary>', e, re.S).group(1).split()),
        'publicado': re.search(r'<published>(.*?)</published>', e).group(1)[:10],
        'autores': [' '.join(a.split()) for a in re.findall(r'<name>(.*?)</name>', e)],
        'categorias': re.findall(r'<category term="([^"]+)"', e),
    }
    pdf = PDFS / f'{arxiv_id}.pdf'
    if not pdf.exists():
        dados = urllib.request.urlopen(urllib.request.Request(f'https://arxiv.org/pdf/{arxiv_id}', headers=UA), timeout=120).read()
        if not dados.startswith(b'%PDF'): raise SystemExit(f'{arxiv_id}: o arXiv não devolveu um PDF')
        pdf.write_bytes(dados)
        time.sleep(3)  # educação com o servidor do arXiv
    return meta, pdf


def ler_paginas(pdf):
    paginas = []
    for i, p in enumerate(PdfReader(str(pdf)).pages, start=1):
        t = p.extract_text() or ''
        t = re.sub(r'-\n(\w)', r'\1', t)          # junta palavra quebrada no fim da linha
        paginas.append((i, re.sub(r'[ \t]+', ' ', t)))
    return paginas


def achar_secoes(paginas):
    """Primeira página onde cada seção começa (cabeçalho em linha própria, numerado ou não)."""
    achadas = {}
    for n, texto in paginas:
        for linha in texto.split('\n'):
            l = linha.strip().lower()
            if len(l) > 60: continue
            l = re.sub(r'^([a-z]|\d+(\.\d+)*)[.)]?\s+', '', l)
            for s in SECOES:
                if s not in achadas and (l == s or l == s + 's' or (l.startswith(s) and len(l) < len(s) + 25)):
                    achadas[s] = n
    return dict(sorted(achadas.items(), key=lambda kv: kv[1]))


def frases(texto):
    return [f.strip() for f in re.split(r'(?<=[.!?])\s+(?=[A-Z(])', texto.replace('\n', ' ')) if 25 < len(f.strip()) < 420]


def confrontar(meta, paginas):
    """Cada número do resumo → onde aparece no corpo e com qual frase (a condição costuma estar nela)."""
    numeros = []
    for m in NUMERO.finditer(meta['resumo']):
        valor = m.group(1)
        if re.fullmatch(r'(19|20)\d\d', valor) or valor in {'1', '2', '3'}: continue
        trecho = meta['resumo'][max(0, m.start() - 70): m.end() + 50]
        ocorrencias = []
        for n, texto in paginas[1:]:  # pula a página 1 (repete o resumo)
            for f in frases(texto):
                if re.search(rf'(?<![\d.]){re.escape(valor)}(?![\d])', f):
                    ocorrencias.append({'pagina': n, 'frase': f[:300]})
        numeros.append({'valor': valor + (m.group(2) or ''), 'no_resumo': trecho.strip(), 'no_corpo': ocorrencias[:4],
                        'encontrado_no_corpo': bool(ocorrencias)})
    return numeros


def ressalvas(paginas):
    achadas, vistas = [], set()
    for n, texto in paginas:
        for f in frases(texto):
            for r in RESSALVAS:
                if re.search(r, f, re.I):
                    chave = f[:80]
                    if chave not in vistas:
                        vistas.add(chave)
                        achadas.append({'pagina': n, 'gatilho': re.search(r, f, re.I).group(0), 'frase': f[:300]})
                    break
    return achadas


def numeros_por_secao(paginas, secoes):
    inicio = sorted(secoes.items(), key=lambda kv: kv[1])
    def secao_da(p):
        atual = 'início'
        for s, n in inicio:
            if n <= p: atual = s
        return atual
    conta = {}
    for n, texto in paginas:
        s = secao_da(n)
        conta[s] = conta.get(s, 0) + len(re.findall(r'\d+(?:\.\d+)?\s?%', texto))
    return conta


def estudar(arxiv_id):
    meta, pdf = baixar(arxiv_id)
    paginas = ler_paginas(pdf)
    palavras = sum(len(t.split()) for _, t in paginas)
    secoes = achar_secoes(paginas)
    conf = confrontar(meta, paginas)
    ress = ressalvas(paginas)
    dados = {**meta, 'paginas': len(paginas), 'palavras_lidas': palavras, 'secoes': secoes, 'confronto': conf,
             'ressalvas': ress, 'percentuais_por_secao': numeros_por_secao(paginas, secoes), 'pdf': str(pdf),
             'lido_em': time.strftime('%Y-%m-%d %H:%M')}
    ESTUDOS.mkdir(parents=True, exist_ok=True)
    (ESTUDOS / f'{arxiv_id}.json').write_text(json.dumps(dados, ensure_ascii=False, indent=2), encoding='utf-8')
    sem_corpo = [c for c in conf if not c['encontrado_no_corpo']]
    md = [f"# {meta['titulo']}", '',
          f"arXiv **{arxiv_id}** · publicado {meta['publicado']} · {', '.join(meta['categorias'][:4])}",
          f"Lido por inteiro: **{len(paginas)} páginas, {palavras:,} palavras** · PDF em `{pdf}` · {dados['lido_em']}".replace(',', '.'), '',
          '## Seções encontradas (página onde começam)', '',
          ' · '.join(f'{s} p.{n}' for s, n in secoes.items()) or '(não reconheci cabeçalhos: PDF fora do padrão)', '',
          '## Resumo × corpo — onde cada número do resumo aparece de verdade', '',
          '| número | no corpo? | onde e em que frase (primeira ocorrência) |', '|---|---|---|']
    for c in conf:
        primeira = c['no_corpo'][0] if c['no_corpo'] else None
        md.append(f"| {c['valor']} | {'sim' if primeira else '**não achei**'} | "
                  + (f"p.{primeira['pagina']}: {primeira['frase'][:180].replace('|', '/')}" if primeira else 'conferir à mão: pode estar só em tabela/figura') + ' |')
    md += ['', f"Números do resumo sem eco no corpo: **{len(sem_corpo)} de {len(conf)}** (tabelas e figuras às vezes não viram texto no PDF).", '',
           '## Ressalvas, suposições e limites (as entrelinhas)', '']
    for r in ress[:40]:
        md.append(f"- p.{r['pagina']} · *{r['gatilho']}* — {r['frase'][:220]}")
    if len(ress) > 40: md.append(f'- … mais {len(ress) - 40} no `.json`')
    md += ['', '## Onde estão os números (percentuais por seção)', '',
           ' · '.join(f'{s}: {n}' for s, n in dados['percentuais_por_secao'].items() if n), '',
           '## Para o Victor decidir (preencher à mão depois de ler este estudo)', '',
           '- O que muda no Paraíso:', '- Condição em que o resultado vale:', '- O que não foi testado e precisamos medir:', '']
    (ESTUDOS / f'{arxiv_id}.md').write_text('\n'.join(md), encoding='utf-8')
    print(f"{arxiv_id}: {len(paginas)} páginas, {palavras} palavras, {len(secoes)} seções, "
          f"{len(conf)} números do resumo ({len(sem_corpo)} sem eco), {len(ress)} ressalvas → estudos/{arxiv_id}.md")


if __name__ == '__main__':
    for i in sys.argv[1:] or ['2609.38983']:
        estudar(i)
