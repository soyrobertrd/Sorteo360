# Maquetas de la ruleta de premios. Uso: python generar.py && node exportar.cjs
import math, pathlib, random

LOGOS = '../../../frontend/public/Sorteo360-logos/SVG/sorteo360-logo-horizontal-'
FERIA = 'Feria Expo Acme 2027'

# categoría: (nombre, color de la casilla, color del texto, casos por tanda)
CAT = {
    'f': ('Premio fuerte', '#f2b632', '#2b1d00', 1),
    'p': ('Promocional', '#087f75', '#ffffff', 10),
    'r': ('Otro intento', '#5eead4', '#06302c', 5),
    'n': ('Sin premio', '#2a3a44', '#ffffff', 15),
}
# Casillas en el orden de la rueda: (texto, categoría)
RUEDA = [('Televisor 55"', 'f'), ('Sombrilla', 'p'), ('Sin premio', 'n'), ('Bulto', 'p'),
         ('Otro intento', 'r'), ('Bono RD$5,000', 'f'), ('Termo', 'p'), ('Sin premio', 'n'),
         ('Vaso', 'p'), ('Otro intento', 'r'), ('RD$3,000 efectivo', 'f'), ('Sin premio', 'n')]
# premio: (nombre, categoría, inventario inicial, entregados)
PREMIOS = [('Televisor 55"', 'f', 1, 0), ('Bono de compra RD$5,000', 'f', 3, 2), ('Efectivo RD$3,000', 'f', 1, 0),
           ('Sombrilla', 'p', 15, 7), ('Bulto', 'p', 10, 5), ('Termo', 'p', 15, 6), ('Vaso', 'p', 20, 7)]
TANDA = sum(c[3] for c in CAT.values())


def alcance(cat):
    """Tandas que cubre el inventario de una categoría."""
    return sum(p[2] for p in PREMIOS if p[1] == cat) // CAT[cat][3]


assert TANDA == 31 and alcance('f') == 5 and alcance('p') == 6


def rueda(lado, giro=0):
    c, r = lado / 2, lado / 2 - 18
    paso = 360 / len(RUEDA)
    partes = [f'<circle cx="{c}" cy="{c}" r="{r + 14}" fill="#04201d"/>']
    for i, (texto, cat) in enumerate(RUEDA):
        a0 = -90 - paso / 2 + i * paso + giro
        p0 = (c + r * math.cos(math.radians(a0)), c + r * math.sin(math.radians(a0)))
        p1 = (c + r * math.cos(math.radians(a0 + paso)), c + r * math.sin(math.radians(a0 + paso)))
        _, fondo, tinta, _ = CAT[cat]
        partes.append(f'<path d="M{c} {c}L{p0[0]:.1f} {p0[1]:.1f}A{r} {r} 0 0 1 {p1[0]:.1f} {p1[1]:.1f}Z" '
                      f'fill="{fondo}" stroke="#fff" stroke-opacity=".5"/>')
        partes.append(f'<text transform="rotate({a0 + paso / 2} {c} {c})" x="{c + r - 18}" y="{c + lado * .008}" '
                      f'text-anchor="end" fill="{tinta}" font-weight="800" font-size="{lado * .028:.1f}">{texto}</text>')
    for i in range(24):
        a = math.radians(i * 15)
        partes.append(f'<circle cx="{c + (r + 7) * math.cos(a):.1f}" cy="{c + (r + 7) * math.sin(a):.1f}" r="3" fill="#fff"/>')
    partes.append(f'<circle cx="{c}" cy="{c}" r="{lado * .08}" fill="#087f75" stroke="#fff" stroke-width="5"/>')
    partes.append(f'<path d="M{c - 20} 0h40l-20 42Z" fill="#fff"/>')
    return f'<svg width="{lado}" height="{lado}" viewBox="0 0 {lado} {lado}">{"".join(partes)}</svg>'


def qr(lado):
    azar, n = random.Random(7), 21
    cel = [f'<rect x="{x}" y="{y}" width="1" height="1"/>' for x in range(n) for y in range(n)
           if not ((x < 8 or x > 12) and y < 8 or x < 8 and y > 12) and azar.random() < .48]
    for x, y in ((0, 0), (14, 0), (0, 14)):
        cel.append(f'<path d="M{x} {y}h7v7h-7ZM{x + 1} {y + 1}v5h5v-5ZM{x + 2} {y + 2}h3v3h-3Z" fill-rule="evenodd"/>')
    return f'<svg width="{lado}" height="{lado}" viewBox="-1 -1 {n + 2} {n + 2}" style="background:#fff;border-radius:10px">{"".join(cel)}</svg>'


def logo(tema='color-claro', estilo=''):
    return f'<img class="logo" src="{LOGOS}{tema}.svg" alt="Sorteo360" style="{estilo}">'


BLANCO = 'blanco'


def salon(ident, cuerpo, vivo='Stand abierto'):
    return (f'<section class="screen hall" id="{ident}">{logo(BLANCO)}<span class="live">{vivo}</span>{cuerpo}'
            f'<p style="position:absolute;left:0;right:0;bottom:30px;opacity:.65">{FERIA}</p></section>')


def escritorio(ident, cuerpo):
    menu = ''.join(f'<a class="{"on" if m == "Eventos" else ""}">{m}</a>'
                   for m in ['Inicio', 'Eventos', 'Sorteos', 'Historial de ganadores'])
    return (f'<section class="screen app" id="{ident}"><aside class="side">{logo()}{menu}'
            f'<div class="me">María Fernández<span>Administración General</span></div></aside><main>{cuerpo}</main></section>')


def movil(ident, cuerpo, clase=''):
    return f'<section class="screen m {clase}" id="{ident}">{cuerpo}</section>'


def opcion(titulo, texto, activa=False):
    marca = 'border-color:var(--brand);box-shadow:0 0 0 2px var(--brand)' if activa else ''
    return f'<div class="card" style="padding:13px 15px;{marca}"><b style="font-size:14px">{titulo}</b><p class="muted" style="font-size:12px;margin-top:4px">{texto}</p></div>'


def punto(cat):
    return f'<i style="display:inline-block;width:10px;height:10px;border-radius:9px;background:{CAT[cat][1]};margin-right:8px"></i>'


s = []

# ---------- 1. configuración ----------
filas = ''
for nombre, cat, total, _ in PREMIOS:
    del_cat = sum(p[2] for p in PREMIOS if p[1] == cat)
    prob = 100 * CAT[cat][3] / TANDA * total / del_cat
    filas += (f'<tr><td><b>{nombre}</b></td><td>{punto(cat)}{CAT[cat][0]}</td><td>{total}</td>'
              f'<td class="muted" style="text-align:right">{prob:.1f}%</td></tr>')
for cat in 'rn':
    filas += (f'<tr><td><b>{CAT[cat][0]}</b></td><td>{punto(cat)}{CAT[cat][0]}</td><td class="muted">Sin límite</td>'
              f'<td class="muted" style="text-align:right">{100 * CAT[cat][3] / TANDA:.1f}%</td></tr>')
tanda = ''.join(f'<div class="row" style="padding:9px 16px"><span>{punto(k)}{v[0]}</span><span class="field" style="width:72px;padding:6px 12px;color:var(--ink);text-align:center"><b>{v[3]}</b></span></div>'
                for k, v in CAT.items())
s.append(escritorio('01-configuracion', f'''<div class="head" style="margin-bottom:18px"><div><p class="muted" style="font-size:13px;margin-bottom:6px">Eventos / {FERIA}</p><h1>Ruleta de premios</h1></div>
<div style="display:flex;gap:10px"><span class="btn sec">Vista previa</span><span class="btn">Abrir stand</span></div></div>
<h2 style="margin-bottom:10px">Quién puede girar</h2>
<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px">
{opcion('Lista de invitados', 'Escanea su gafete o escribe su ID.')}
{opcion('Solo con check-in', 'Invitados que ya entraron.')}
{opcion('Público con registro', 'Deja sus datos antes de girar.', True)}
{opcion('Público en fila', 'Sin registro. El personal controla el turno.')}</div>
<p class="muted" style="font-size:13px;margin:10px 0 20px">Intentos por persona: <b style="color:var(--ink)">1</b>. "Otro intento" no lo consume.</p>
<div style="display:grid;grid-template-columns:1fr 296px;gap:20px;align-items:start">
<div class="card" style="overflow:hidden"><table class="pq" style="font-size:13px"><tr><th>Premio o casilla</th><th>Categoría</th><th>Inventario</th><th style="text-align:right">Probabilidad inicial</th></tr>{filas}</table></div>
<div><div class="card"><div class="row"><b>Tanda de {TANDA} giros</b></div>{tanda}</div>
<p class="muted" style="font-size:13px;margin-top:12px;line-height:1.5">En cada tanda salen exactamente estas cantidades, en orden al azar. El inventario de premios fuertes alcanza para <b style="color:var(--ink)">{alcance('f')} tandas ({alcance('f') * TANDA} giros)</b>.</p></div></div>'''))

# ---------- 2. stand en espera ----------
s.append(salon('02-stand-espera', f'''<div style="display:grid;grid-template-columns:720px 1fr;align-items:center;height:100%;padding:60px 80px 40px">
{rueda(680)}<div style="display:grid;gap:26px;justify-items:center">
<h1 style="font-size:58px;line-height:1.05;font-weight:900">Gira y gana</h1>
<p style="font-size:22px;opacity:.85">Toca el botón o pulsa tu control</p>
<span class="btn inv" style="height:120px;width:320px;font-size:42px;border-radius:99px">GIRAR</span>
<div style="display:flex;gap:16px;align-items:center;margin-top:30px;text-align:left">{qr(104)}<p style="font-size:14px;opacity:.75;width:190px">Personal del stand: escanea para girar desde tu móvil</p></div></div></div>'''))

# ---------- 3. identificación con gafete o ID ----------
s.append(salon('03-stand-identificacion', '''<div style="display:grid;place-content:center;justify-items:center;gap:24px;height:100%">
<h1 style="font-size:60px;font-weight:900">Acerca tu gafete al lector</h1>
<p style="font-size:22px;opacity:.8">o escribe tu ID de empleado o tu correo</p>
<div style="background:#fff;border-radius:16px;width:620px;height:84px;display:flex;align-items:center;padding:0 28px;color:var(--soft);font-size:26px">E-10234</div>
<span class="btn inv" style="height:68px;width:620px;font-size:22px">Continuar</span>
<p style="color:var(--accent);font-weight:700">Un intento por persona</p></div>'''))

# ---------- 4. resultados ----------
def resultado(ident, etiqueta, titulo, pie, color='var(--deep)', fondo='#fff'):
    s.append(salon(ident, f'''<div style="display:grid;place-content:center;justify-items:center;gap:28px;height:100%">
<p style="color:var(--accent);font-size:32px;font-weight:800">{etiqueta}</p>
<div style="background:{fondo};color:{color};border-radius:24px;width:1000px;padding:56px 30px;font-size:84px;font-weight:900;letter-spacing:-.02em">{titulo}</div>
<p style="font-size:26px;white-space:pre-line">{pie}</p></div>'''))

resultado('04-premio-fuerte', '¡Premio grande! Felicidades, Laura', 'Televisor 55"', 'Muestra este código para retirarlo: <b style="color:var(--accent);font-size:40px;letter-spacing:.1em">TV-4821</b>', '#2b1d00', '#f2b632')
resultado('05-premio-promocional', '¡Ganaste!', 'Termo', 'Retíralo en el stand con el código <b style="color:var(--accent)">AR-0937</b>')
resultado('06-otro-intento', 'Tienes una oportunidad más', 'Otro intento', 'Pulsa GIRAR de nuevo', '#06302c', '#5eead4')
resultado('07-sin-premio', 'Esta vez no fue', 'Sin premio', 'Gracias por participar', '#fff', 'rgba(255,255,255,.12)')

# ---------- 5. seguimiento ----------
stock = ''
for nombre, cat, total, dados in PREMIOS:
    stock += (f'<tr><td><b>{nombre}</b></td><td>{punto(cat)}{CAT[cat][0]}</td><td>{dados}</td><td>{total - dados}</td>'
              f'<td style="width:220px"><div class="bar"><i style="width:{100 * (total - dados) / total:.0f}%"></i></div></td></tr>')
entregas = [('AR-0937', 'Termo · Laura Benítez', 'ok', 'Entregado'), ('AR-0936', 'Vaso · Roberto Alvarado', 'warn', 'Por entregar'),
            ('AR-0929', 'Bono RD$5,000 · María Torres', 'ok', 'Entregado')]
lista = ''.join(f'<div class="row"><div><b>{n}</b><small>{c}</small></div><span class="tag {k}">{t}</span></div>' for c, n, k, t in entregas)
kpi = ''.join(f'<div class="card" style="padding:16px 20px"><p class="muted" style="font-size:13px">{a}</p><p style="font-size:28px;font-weight:800">{b}</p></div>'
              for a, b in [('Giros', '78'), ('Personas', '66'), ('Premios entregados', str(sum(p[3] for p in PREMIOS))), ('Tanda actual', f'3 · 16 de {TANDA}')])
s.append(escritorio('08-seguimiento', f'''<div class="head"><div><p class="muted" style="font-size:13px;margin-bottom:6px">Eventos / {FERIA}</p><h1>Ruleta de premios</h1></div>
<div style="display:flex;gap:10px"><span class="btn sec">Descargar CSV</span><span class="btn sec">Cerrar stand</span></div></div>
<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-bottom:20px">{kpi}</div>
<div class="card" style="overflow:hidden;margin-bottom:20px"><table class="pq" style="font-size:13px"><tr><th>Premio</th><th>Categoría</th><th>Salieron</th><th>Quedan</th><th>Disponible</th></tr>{stock}</table></div>
<h2 style="margin-bottom:8px">Últimas entregas</h2><div class="card">{lista}</div>'''))

# ---------- 6. móviles ----------
s.append(movil('09-registro-publico-movil', f'''<div class="top">{logo()}<b style="font-size:14px">Registro</b></div><div class="pad">
<h1>Regístrate y gira la ruleta</h1><p class="muted" style="margin:8px 0 20px;font-size:14px">{FERIA}</p>
<span class="label">Nombre y apellido</span><div class="field">Laura Benítez</div>
<span class="label" style="margin-top:14px">Teléfono</span><div class="field">809 555 0142</div>
<span class="label" style="margin-top:14px">Correo (opcional)</span><div class="field">laura@correo.com</div>
<p style="font-size:13px;margin-top:18px;line-height:1.5">☑ Acepto las bases de la rifa y el tratamiento de mis datos.</p></div>
<div class="dock"><span class="btn full">Obtener mi turno</span></div>'''))
s.append(movil('10-turno-movil', f'''<div class="top">{logo()}<b style="font-size:14px">Tu turno</b></div><div class="pad" style="text-align:center;padding-top:44px">
<h1>Muestra este código en el stand</h1><div style="margin:30px 0">{qr(250)}</div><p style="font-size:30px;font-weight:900;letter-spacing:.12em">7Q4-19K</p>
<p class="muted" style="margin-top:14px;font-size:14px">Laura Benítez · 1 intento</p></div>'''))
s.append(movil('11-control-movil', f'''<div style="text-align:center;padding:22px 16px"><p style="font-size:11px;letter-spacing:.15em;text-transform:uppercase;opacity:.5">Control remoto</p>
<h1 style="font-size:20px">{FERIA}</h1><p style="color:var(--accent);font-size:13px;font-weight:700;margin:14px 0">● Conectado al stand</p>
<div style="background:rgba(255,255,255,.07);border-radius:16px;padding:18px"><p style="opacity:.6;font-size:13px">Turno de</p><p style="font-size:26px;font-weight:900">Laura Benítez</p></div>
<span class="btn" style="width:240px;height:240px;border-radius:999px;font-size:36px;margin:36px 0">GIRAR</span>
<div style="border:1px solid rgba(255,255,255,.2);border-radius:12px;padding:14px;font-weight:600">Siguiente persona</div>
<p style="opacity:.6;font-size:13px;margin-top:18px">Último: Termo · AR-0937</p></div>''', 'noche'))

estilo = '.screen.noche{background:#04201d;color:#fff}.m h1{margin:0}.pq td{padding:8px 20px}'
html = ('<!doctype html><html lang="es"><meta charset="utf-8"><title>Ruleta de premios</title>'
        '<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap" rel="stylesheet">'
        f'<link rel="stylesheet" href="../propuesta-2026-12/estilos.css"><style>{estilo}</style><body>{"".join(s)}</body></html>')
pathlib.Path(__file__).with_name('mockups.html').write_text(html, encoding='utf-8')
print(len(s), 'pantallas')
