"""Recorta a imagem escondida de cada marco, do Sol e de cada planeta.

Uso: python3 -I ferramentas/fotos.py [marco ...]   (sem nome, recorta todos; precisa de Pillow)
Origem e crédito de cada foto: _bmad-output/design-direction-viagem-no-tempo/DESIGN.md
"""
import sys
from multiprocessing import Pool
from PIL import Image, ImageEnhance

PASTA = 'ferramentas/fotos/'
SAIDA = {'desktop': (2160, 1350), 'celular': (780, 1688)}
# arquivo, brilho e, por formato, (centro x, centro y, parte da foto que cabe no recorte)
# o cursor abre a foto também atrás do astro, então o recorte põe algo interessante no meio e em volta
FOTOS = {
    'cosmos': ('webb-first-deep-field.jpg', 1, (.50, .50, 1.0), (.50, .50, 1.0)),
    'planeta-sol': ('GSFC_20171208_Archive_e001435.jpg', 1, (.50, .50, .84), (.50, .56, .80)),
    'planeta-mercurio': ('GSFC_20171208_Archive_e000764.png', .95, (.52, .42, 1.0), (.60, .50, 1.0)),
    'planeta-venus': ('PIA00104.jpg', 1, (.50, .50, .84), (.56, .56, .80)),
    'planeta-terra': ('PIA18033.jpg', 1, (.50, .48, .84), (.50, .56, .80)),
    'planeta-marte': ('PIA00407.jpg', 1, (.42, .60, .80), (.50, .56, .92)),
    'planeta-jupiter': ('PIA04866.jpg', 1.1, (.355, .60, .64), (.36, .62, .74)),
    'planeta-saturno': ('PIA17172.jpg', 1.35, (.32, .57, 1.0), (.345, .65, .70)),
    'planeta-urano': ('weic2310a.jpg', 1, (.51, .56, 1.0), (.36, .66, .90)),
    'planeta-netuno': ('PIA01492.jpg', 1.1, (.41, .48, .55), (.56, .55, .60)),
    'planeta-lua': ('PIA14011.jpg', 1.15, (.50, .50, .84), (.50, .56, .80)),
    'terra': ('grindavik-2023.jpg', 1, (.50, .50, 1.0), (.50, .50, 1.0)),
    'terra-lua': ('lro-nascer-da-terra.jpg', 1.05, (.50, .275, 1.0), (.50, .42, .85)),
    'terra-vida': ('grand-prismatic-spring.jpg', .95, (.45, .50, 1.0), (.55, .50, 1.0)),
    'vida-cambriana': ('paradoxides.jpg', 1.1, (.50, .50, 1.0), (.50, .50, 1.0)),
    'vida-agua': ('tiktaalik-varsovia.jpg', 1.4, (.50, .50, 1.0), (.36, .70, .74)),
    'vida': ('trex-newcastle.jpg', 1, (.50, .50, 1.0), (.64, .50, 1.0)),
    'humanidade-fogo': ('fogueira.jpg', 1, (.50, .50, 1.0), (.55, .50, 1.0)),
    'humanidade': ('cueva-de-las-manos.jpg', 1, (.50, .50, 1.0), (.40, .50, 1.0)),
    'humanidade-trigo': ('trigal.jpg', 1, (.50, .50, 1.0), (.50, .50, 1.0)),
    'civilizacao-piramides': ('piramides-munteanu.jpg', 1.15, (.50, .60, 1.0), (.695, .50, 1.0)),
    'civilizacao': ('farol-oakley.jpg', 1.1, (.32, .20, .66), (.42, .45, .95)),
    'civilizacao-imprensa': ('biblia-gutenberg.jpg', .85, (.50, .80, 1.0), (.40, .55, .92)),
    'moderna-vapor': ('locomotiva-99-6101.jpg', 1, (.603, .485, .736), (.655, .50, 1.0)),
    'moderna-lua': ('as11-40-5875.jpg', 1.15, (.50, .42, 1.0), (.58, .50, 1.0)),
    'moderna': ('iss029e012564.jpg', 1.15, (.50, .60, .95), (.62, .55, .95)),
}


def alongar(foto, acima, abaixo):
    """Continua o céu para cima e o chão escuro para baixo, para a pirâmide e o sol caberem juntos na tela em pé."""
    L, A = foto.size
    alta = Image.new('RGB', (L, A + acima + abaixo), foto.crop((0, A - 40, L, A)).resize((1, 1), Image.BOX).getpixel((0, 0)))
    ceu = foto.crop((0, 0, L, acima)).transpose(Image.FLIP_TOP_BOTTOM)
    chao = foto.crop((0, A - 60, L, A)).resize((40, 1), Image.BOX).resize((L, abaixo), Image.BICUBIC)
    alta.paste(ceu, (0, 0))
    alta.paste(foto, (0, acima))
    alta.paste(chao, (0, acima + A), Image.linear_gradient('L').resize((L, abaixo)).point([255 - v for v in range(256)]))
    return alta


def recortar(nome):
    arquivo, brilho, *cortes = FOTOS[nome]
    Image.MAX_IMAGE_PIXELS = 100_000_000  # a maior foto tem 64 milhões de pixels
    foto = Image.open(PASTA + arquivo).convert('RGB')
    for (formato, (w, h)), (cx, cy, parte) in zip(SAIDA.items(), cortes):
        if nome == 'civilizacao-piramides' and formato == 'celular':
            foto = alongar(foto, 420, 860)
        L, A = foto.size
        escala = min(L / w, A / h) * parte
        lw, lh = w * escala, h * escala
        x, y = max(min(cx * L - lw / 2, L - lw), 0), max(min(cy * A - lh / 2, A - lh), 0)
        corte = foto.resize((w, h), Image.LANCZOS, box=(x, y, min(x + lw, L), min(y + lh, A)), reducing_gap=2)
        if nome == 'cosmos':  # preto do céu mais fundo e galáxias mais claras
            corte = ImageEnhance.Color(corte.point([min(255, max(0, round((v - 16) * 1.7))) for v in range(256)] * 3)).enhance(1.2)
        if nome == 'moderna-vapor':  # neve menos clara, para a foto não estourar no escuro da cena
            corte = corte.point([round(255 * (v / 255) ** g * k) for g, k in ((1.35, .95), (1.33, .95), (1.25, 1)) for v in range(256)])
        if nome == 'vida':  # tira o azul da iluminação do museu
            corte = ImageEnhance.Color(corte).enhance(.12)
        ImageEnhance.Brightness(corte).enhance(brilho).save(f'public/fundos/{nome}-{formato}-escondida.webp', quality=86, method=4)


if __name__ == '__main__':
    nomes = sys.argv[1:] or list(FOTOS)
    with Pool(6) as p:
        p.map(recortar, nomes, chunksize=1)
    print(len(nomes) * len(SAIDA), 'recortes gravados')
