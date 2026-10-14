"""Gera o fundo do elevador: UMA imagem no ComfyUI (SD 1.5, CreativeML OpenRAIL-M) + laço em FFmpeg.
Por quê: o shader e o mascote 3D pesavam o PC durante o carregamento; um vídeo curto toca no decodificador da placa.
Pré: ComfyUI em O:\data\comfyui rodando (python main.py --directml --listen 127.0.0.1 --port 41300).
Uso: python scripts/gerar-elevador-comfy.py   → public/assets/elevador/{descendo,subindo}.mp4"""
import json, os, shutil, subprocess, sys, time, urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
COMFY = 'http://127.0.0.1:41300'
SAIDA = RAIZ / 'public' / 'assets' / 'elevador'
FFMPEG_DIR = Path(os.environ.get('FFMPEG_DIR', RAIZ / 'video' / 'node_modules' / '@remotion' / 'compositor-win32-x64-msvc'))
POSITIVO = ('inside a futuristic elevator shaft, looking straight down the shaft, one-point perspective, perfectly symmetrical, '
            'dark metal walls, thin cyan and magenta neon light strips running along the walls, rails, cables, depth, '
            'volumetric haze, cyberpunk, cinematic, highly detailed, sharp focus')
NEGATIVO = 'text, letters, watermark, logo, people, person, face, blurry, lowres, deformed, cartoon'

def fluxo(semente):
    return {
        '1': {'class_type': 'CheckpointLoaderSimple', 'inputs': {'ckpt_name': 'sd15-pruned-emaonly.safetensors'}},
        '2': {'class_type': 'CLIPTextEncode', 'inputs': {'text': POSITIVO, 'clip': ['1', 1]}},
        '3': {'class_type': 'CLIPTextEncode', 'inputs': {'text': NEGATIVO, 'clip': ['1', 1]}},
        '4': {'class_type': 'EmptyLatentImage', 'inputs': {'width': 768, 'height': 512, 'batch_size': 1}},
        '5': {'class_type': 'KSampler', 'inputs': {'model': ['1', 0], 'positive': ['2', 0], 'negative': ['3', 0], 'latent_image': ['4', 0],
              'seed': semente, 'steps': 24, 'cfg': 7.0, 'sampler_name': 'dpmpp_2m', 'scheduler': 'karras', 'denoise': 1.0}},
        '6': {'class_type': 'VAEDecode', 'inputs': {'samples': ['5', 0], 'vae': ['1', 2]}},
        '7': {'class_type': 'SaveImage', 'inputs': {'images': ['6', 0], 'filename_prefix': 'elevador'}},
    }

def pedir(caminho, corpo=None):
    req = urllib.request.Request(COMFY + caminho, data=json.dumps(corpo).encode() if corpo else None, headers={'Content-Type': 'application/json'})
    return json.loads(urllib.request.urlopen(req, timeout=30).read())

def gerar(semente):
    pid = pedir('/prompt', {'prompt': fluxo(semente)})['prompt_id']
    inicio = time.time()
    while True:
        h = pedir(f'/history/{pid}')
        if pid in h and h[pid].get('outputs'):
            img = h[pid]['outputs']['7']['images'][0]
            print(f'imagem pronta em {time.time() - inicio:.0f} s: {img["filename"]}')
            return Path(r'O:\data\comfyui\output') / img.get('subfolder', '') / img['filename']
        if time.time() - inicio > 1800: sys.exit('ComfyUI não respondeu em 30 min')
        time.sleep(5)

def laco(imagem):
    """Laço de 3 s a 30 fps: aproximação contínua no centro da imagem (zoom 1.0 → 1.35 em 4 s), e o último segundo se funde
    com o primeiro, então o vídeo termina exatamente onde recomeça. Quadros feitos em Python (Pillow): o FFmpeg do Remotion
    é enxuto (sem zoompan/overlay) e só codifica. Subindo = o mesmo laço ao contrário."""
    import tempfile
    from PIL import Image
    SAIDA.mkdir(parents=True, exist_ok=True)
    ff = str(FFMPEG_DIR / 'ffmpeg.exe') if (FFMPEG_DIR / 'ffmpeg.exe').exists() else 'ffmpeg'
    base = Image.open(imagem).convert('RGB')
    W, H, FPS, TOTAL, FUSAO = 1280, 720, 30, 120, 30
    largura = int(base.width * 2)  # amplia uma vez (o recorte do zoom não fica borrado demais)
    base = base.resize((largura, int(base.height * 2)), Image.LANCZOS)
    def quadro(n):
        z = 1 + 0.35 * n / TOTAL
        cw, ch = base.width / z, base.width / z * H / W
        ch = min(ch, base.height); cw = ch * W / H
        x, y = (base.width - cw) / 2, (base.height - ch) / 2
        return base.crop((int(x), int(y), int(x + cw), int(y + ch))).resize((W, H), Image.LANCZOS)
    tmp = Path(tempfile.mkdtemp(prefix='elevador-'))
    for k in range(TOTAL - FUSAO):  # quadros 30..119; nos últimos 30 entra o começo (0..29) por cima
        n = k + FUSAO
        q = quadro(n)
        if n >= TOTAL - FUSAO:
            a = (n - (TOTAL - FUSAO)) / FUSAO
            q = Image.blend(q, quadro(n - (TOTAL - FUSAO)), a)
        q.save(tmp / f'q{k:04d}.png')
    inv = tmp / 'inv'; inv.mkdir()  # subindo = mesma sequência ao contrário (sem o filtro reverse, que esse FFmpeg não tem)
    qs = sorted(tmp.glob('q*.png'))
    for k, q in enumerate(reversed(qs)): shutil.copy(q, inv / f'q{k:04d}.png')
    for nome, pasta in (('descendo.mp4', tmp), ('subindo.mp4', inv)):
        args = [ff, '-loglevel', 'error', '-y', '-framerate', str(FPS), '-i', str(pasta / 'q%04d.png')]
        args += ['-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '28', '-preset', 'slow', '-movflags', '+faststart', '-an', str(SAIDA / nome)]
        subprocess.run(args, check=True)
    shutil.copy(imagem, SAIDA / 'quadro.png')
    shutil.rmtree(tmp, ignore_errors=True)
    for f in ('descendo.mp4', 'subindo.mp4'): print(f, f'{(SAIDA / f).stat().st_size // 1024} KB')

if __name__ == '__main__':
    # --so-laco CAMINHO.png: refaz só o vídeo a partir de uma imagem já gerada
    if len(sys.argv) > 2 and sys.argv[1] == '--so-laco': laco(Path(sys.argv[2]))
    else: laco(gerar(int(sys.argv[1]) if len(sys.argv) > 1 else 1014))
