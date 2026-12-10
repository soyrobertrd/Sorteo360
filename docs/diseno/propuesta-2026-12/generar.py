# Arma nuevas.html: la barra lateral, la cabecera y la navegación se repiten en varias pantallas.
LOGOS = '../../../frontend/public/Sorteo360-logos/SVG/sorteo360-logo-horizontal-'
LOGO = f'<img class="logo" src="{LOGOS}color-claro.svg" alt="Sorteo360">'
MENU = ['Inicio', 'Eventos', 'Sorteos', 'Historial de ganadores']
FIESTA = 'Fiesta de Navidad Corporativa 2026'

def lateral(activo):
    enlaces = ''.join(f'<a class="{"on" if m == activo else ""}">{m}</a>' for m in MENU)
    return f'<aside class="side">{LOGO}{enlaces}<div class="me">María Fernández<span>Administración General</span></div></aside>'

def escritorio(ident, activo, cuerpo):
    return f'<section class="screen app" id="{ident}">{lateral(activo)}<main>{cuerpo}</main></section>'

def movil(ident, cuerpo, estilo=''):
    return f'<section class="screen m" id="{ident}" style="{estilo}">{cuerpo}</section>'

def cabecera(derecha='Menú'):
    return f'<div class="top">{LOGO}<b style="font-size:14px">{derecha}</b></div>'

def nav(activo):
    return '<nav class="nav">' + ''.join(
        f'<a class="{"on" if m == activo else ""}">{m}</a>' for m in ['Inicio', 'Eventos', 'Sorteos', 'Ganadores']) + '</nav>'

def filas(datos):
    return ''.join(f'<div class="row"><div><b>{a}</b><small>{b}</small></div>{c}</div>' for a, b, c in datos)

def tag(texto, clase=''):
    return f'<span class="tag {clase}">{texto}</span>'

s = []

# ---------- móviles de las pantallas ya propuestas ----------
s.append(movil('01-portada-movil', f'''{cabecera()}<div class="pad" style="padding-top:28px">
<h1 style="font-size:36px;line-height:1.08;font-weight:900;letter-spacing:-.03em">Sorteos en vivo, de la puerta al acta notarial</h1>
<p class="muted" style="margin:14px 0 22px;line-height:1.55">Carga la lista, valida entradas con QR, proyecta el sorteo y genera el acta en PDF.</p>
<span class="btn full">Solicitar una demo</span><div style="height:10px"></div><span class="btn sec full">Hacer un sorteo gratis</span>
<div class="hall" style="height:210px;border-radius:12px;display:grid;place-content:center;gap:8px;margin-top:28px;border:8px solid var(--ink)">
<p style="color:var(--accent);font-size:12px;font-weight:700">Ronda 2: Grandes Premios de Navidad</p><p style="font-size:30px;font-weight:900">María Torres</p></div></div>''', 'background:var(--card)'))

s.append(movil('02-inicio-movil', f'''{cabecera('MF')}<div class="pad">
<h1>Inicio</h1>
<div style="background:var(--deep);color:#fff;border-radius:16px;padding:20px;margin-top:14px">
<p style="color:var(--accent);font-size:12px;font-weight:700">18 de diciembre, faltan 9 días</p>
<p style="font-size:22px;font-weight:800;margin:8px 0 14px;line-height:1.2">{FIESTA}</p>
<p style="font-size:13px;margin-bottom:16px">39 premios · 51 participantes · 4 rondas</p>
<span class="btn inv full">Completar preparación</span></div>
<div class="card" style="margin-top:14px;padding:16px"><h2>Preparación: 4 de 6</h2><div class="bar" style="margin:10px 0 4px"><i style="width:66%"></i></div>
<p class="row" style="padding:12px 0 0;border:0">Firmantes del certificado{tag('Pendiente','warn')}</p>
<p class="row" style="padding:12px 0 0;border:0">Instrucciones de retiro{tag('Pendiente','warn')}</p></div>
<h2 style="margin:20px 0 10px">Otros sorteos</h2>
<div class="card">{filas([('Fiesta de Navidad 2025', '2 de 2 premios · 1 por entregar', tag('Completado','ok'))])}</div></div>{nav('Inicio')}'''))

s.append(movil('03-ficha-sorteo-movil', f'''{cabecera('Más')}<div class="pad">
<h1>{FIESTA}</h1><p class="muted" style="font-size:13px;margin-top:8px">{tag('Borrador')} 18 de diciembre · 51 participantes</p>
<div class="tabs"><span class="on">Premios 39</span><span>Participantes 51</span><span>Ganadores 0</span><span>Más</span></div>
<div class="card">{filas([(r, d, f'<b class="muted">0/{n}</b>') for r, d, n in [
 ('1. Tecnología y regalos', '2 premios', 2), ('2. Grandes premios de Navidad', '2 premios', 2),
 ('3. Bonos de compra', '30 bonos iguales', 30), ('4. Tecnología', '5 premios', 5)]])}</div>
<p style="color:var(--brand);font-weight:700;font-size:14px;margin-top:16px">Agregar ronda o premio</p></div>
<div class="dock"><span class="btn full">Iniciar sorteo</span></div>'''))

# ---------- participantes ----------
GENTE = [('Alejandro Silva', '19:43'), ('Laura Benítez', '19:42'), ('Roberto Alvarado', '19:41'),
         ('María Torres', '19:38'), ('Jean-Marc Fontaine', '19:35')]
seg = lambda: '<div style="display:flex;gap:4px;background:#eaecf7;border-radius:10px;padding:4px;font-size:13px;font-weight:700;white-space:nowrap"><span style="background:#fff;border-radius:7px;padding:8px 12px">Califican 51</span><span style="padding:8px 12px">Pendientes 0</span><span style="padding:8px 12px">Excluidos 0</span></div>'
filas_t = ''.join(f'<tr><td><b>{n}</b></td><td>{h}</td><td>{tag("Califica","ok")}</td><td class="muted" style="text-align:right">Editar · Excluir</td></tr>' for n, h in GENTE)
s.append(escritorio('07-participantes', 'Sorteos', f'''<p class="muted" style="font-size:13px;margin-bottom:14px">Sorteos / {FIESTA}</p>
<div class="head" style="margin:0;align-items:center"><h1>{FIESTA}</h1><div style="display:flex;gap:10px"><span class="btn sec">Exportar</span><span class="btn">Cargar lista</span></div></div>
<div class="tabs"><span>Premios 39</span><span class="on">Participantes 51</span><span>Proveedores</span><span>Ganadores 0</span><span>Configuración</span></div>
<div style="display:flex;justify-content:space-between;margin-bottom:16px"><div class="field" style="width:380px">Buscar por nombre o ID</div>{seg()}</div>
<div class="card" style="overflow:hidden"><table><tr><th>Participante</th><th>Entrada</th><th>Estado</th><th></th></tr>{filas_t}</table></div>
<p class="muted" style="font-size:13px;margin-top:14px">Mostrando 5 de 51</p>'''))
s.append(movil('07-participantes-movil', f'''{cabecera('Más')}<div class="pad"><h1>Participantes</h1><p class="muted" style="font-size:13px;margin:4px 0 14px">{FIESTA}</p>
<div class="field">Buscar por nombre o ID</div><div style="margin:10px 0 14px">{seg()}</div>
<div class="card">{filas([(n, f'Entró a las {h}', tag('Califica','ok')) for n, h in GENTE])}</div></div>
<div class="dock"><span class="btn full">Cargar lista</span></div>'''))

# ---------- sorteo en vivo: consola y control remoto ----------
s.append(escritorio('08-consola-en-vivo', 'Sorteos', f'''<div class="head"><div><h1>Sorteo en vivo</h1><p class="muted" style="margin-top:6px">{FIESTA}</p></div><div style="display:flex;gap:10px"><span class="btn sec">Control remoto</span><span class="btn sec">Salir</span></div></div>
<div style="display:grid;grid-template-columns:1fr 340px;gap:24px">
<div><div class="hall" style="height:470px;border-radius:16px;display:grid;place-content:center;gap:16px">
<p style="color:var(--accent);font-weight:700">Ronda 2: Grandes Premios de Navidad</p><p style="font-size:24px">Bono Navideño de Compra US$500</p><p style="font-size:68px;font-weight:900">María Torres</p></div>
<div style="display:flex;gap:12px;margin-top:20px"><span class="btn" style="flex:1;height:60px">Confirmar presencia</span><span class="btn sec" style="height:60px">Anular ganador</span><span class="btn sec" style="height:60px">Siguiente premio</span></div>
<p class="muted" style="font-size:13px;margin-top:12px">Así se ve ahora en el proyector.</p></div>
<div><h2 style="margin-bottom:10px">Orden de premios</h2><div class="card">{filas([
 ('Bono Navideño de Compra US$500', 'Ronda 2 · en pantalla', tag('Ahora','warn')),
 ('Bonos de compra', 'Ronda 3 · lotes de 10', '<b class="muted">30</b>'),
 ('Tecnología', 'Ronda 4', '<b class="muted">5</b>')])}</div>
<p class="muted" style="font-size:13px;margin-top:16px">51 en la tómbola</p></div></div>'''))
s.append(movil('08-control-remoto-movil', f'''<div style="padding:18px 16px;text-align:center">
<p style="font-size:13px;color:var(--accent);font-weight:700" class="live">Conectado a la consola</p><h1 style="font-size:19px;margin-top:6px">{FIESTA}</h1>
<div style="border:1px solid #ffffff33;background:#ffffff12;border-radius:14px;padding:14px;margin-top:18px;text-align:left;display:flex;justify-content:space-between;align-items:center"><span><small style="opacity:.7">Premio en juego</small><br><b>Bono Navideño US$500</b></span><b style="color:var(--accent);font-size:13px">Cambiar</b></div>
<p style="margin-top:22px;opacity:.75;font-size:14px">Ronda 2 · quedan 2 de 2</p>
<div style="width:232px;height:232px;border-radius:50%;background:var(--brand);margin:28px auto;display:grid;place-content:center;font-size:32px;font-weight:900;box-shadow:0 0 0 14px #ffffff14">Sortear</div>
<div style="border:1px solid #ffffff33;border-radius:12px;padding:15px;font-weight:700">Siguiente premio</div>
<p style="margin-top:22px;font-size:13px;opacity:.7;line-height:1.5">El resultado sale en el proyector y también aquí.</p></div>''', 'background:var(--night);color:#fff'))

# ---------- ganadores y entregas ----------
G = [('María Torres', 'Premio 1', True), ('Alejandro Silva', 'Premio 2', False)]
s.append(escritorio('09-ganadores-entregas', 'Historial de ganadores', f'''<div class="head"><div><h1>Fiesta de Navidad 2025</h1><p class="muted" style="margin-top:6px">19 de diciembre de 2025 · 2 ganadores · falta 1 entrega</p></div><div style="display:flex;gap:10px"><span class="btn sec">Certificados</span><span class="btn">Descargar acta</span></div></div>
<div class="field" style="width:380px;margin-bottom:16px">Buscar ganador</div>
<div class="card" style="overflow:hidden"><table><tr><th>Ganador</th><th>Premio</th><th>Entrega</th><th></th></tr>''' + ''.join(
 f'<tr><td><b>{n}</b></td><td>{p}</td><td>{tag("Entregado","ok") if e else tag("Pendiente","warn")}</td><td style="text-align:right;color:var(--brand);font-weight:700">{"Ver comprobante" if e else "Registrar entrega"}</td></tr>' for n, p, e in G) + '</table></div>'))
s.append(movil('09-ganadores-entregas-movil', f'''{cabecera('Más')}<div class="pad"><h1>Fiesta de Navidad 2025</h1><p class="muted" style="font-size:13px;margin:4px 0 16px">Falta 1 entrega de 2</p>
<div class="field">Buscar ganador</div>''' + ''.join(
 f'<div class="card" style="padding:16px;margin-top:12px"><p class="row" style="padding:0;border:0"><b style="font-size:18px">{n}</b>{tag("Entregado","ok") if e else tag("Pendiente","warn")}</p><p class="muted" style="font-size:13px;margin:4px 0 14px">{p}</p><span class="btn full {"sec" if e else ""}">{"Ver comprobante" if e else "Registrar entrega"}</span></div>' for n, p, e in G) + f'</div>{nav("Ganadores")}'))

# ---------- sorteo gratis ----------
caja = lambda titulo, texto, alto: f'<div><span class="label">{titulo}</span><div class="field" style="height:{alto}px;line-height:1.8;color:var(--ink);white-space:pre-line">{texto}</div></div>'
P, R = 'Ana Pérez\nLuis Gómez\nMarta Díaz', 'Una cena para dos\nUn bono de regalo'
res = filas([('Marta Díaz', 'Una cena para dos', ''), ('Ana Pérez', 'Un bono de regalo', '')])
publica = f'<header style="display:flex;justify-content:space-between;padding:20px 232px;background:var(--card);border-bottom:1px solid var(--line);font-size:14px;font-weight:700">{LOGO}<span>Entrar</span></header>'
s.append(f'''<section class="screen" id="10-sorteo-gratis">{publica}<div style="padding:44px 232px"><h1 style="font-size:36px">Sorteo gratis online, sin registro</h1>
<p class="muted" style="margin:12px 0 28px">Hasta 30 participantes y 20 premios. Cada persona gana como máximo un premio.</p>
<div style="display:grid;grid-template-columns:1fr 1fr 360px;gap:20px;align-items:start">{caja('Participantes (3/30)', P, 280)}{caja('Premios (2/20)', R, 280)}
<div><span class="label">Resultado</span><div class="card">{res}</div><div style="margin-top:12px"><span class="btn sec">Copiar resultado</span></div></div></div>
<div style="margin-top:24px;display:flex;gap:16px;align-items:center"><span class="btn" style="height:56px;padding:0 40px">Sortear ahora</span><span class="muted" style="font-size:13px">Un sorteo cada 24 horas por conexión. No guardamos tu lista.</span></div></div></section>''')
s.append(movil('10-sorteo-gratis-movil', f'''{cabecera('Entrar')}<div class="pad"><h1>Sorteo gratis, sin registro</h1><p class="muted" style="font-size:13px;margin:8px 0 18px">Hasta 30 participantes y 20 premios.</p>
{caja('Participantes (3/30)', P, 120)}<div style="height:14px"></div>{caja('Premios (2/20)', R, 96)}<div style="height:18px"></div><span class="label">Resultado</span><div class="card">{res}</div></div>
<div class="dock"><span class="btn full">Sortear ahora</span></div>''', ''))

# ---------- inscripción pública a sesiones ----------
# Las sesiones son de ejemplo: la demo no trae ninguna.
def sesion(nombre, detalle, estado):
    marca = {'si': 'background:var(--brand);border-color:var(--brand)', 'no': '', 'off': 'background:#eaecf7'}[estado]
    return f'<div class="card" style="display:flex;gap:12px;padding:14px;margin-bottom:10px;opacity:{.55 if estado == "off" else 1}"><i style="flex:none;width:20px;height:20px;border-radius:5px;border:2px solid var(--line);{marca}"></i><div><b style="font-size:15px">{nombre}</b><p class="muted" style="font-size:12px;margin-top:3px">{detalle}</p></div></div>'
SES = (sesion('Charla de bienvenida', '18 dic, 3:00 a 4:00 p. m. · quedan 40 lugares', 'si')
       + sesion('Taller de cocina navideña', '18 dic, 3:30 a 4:30 p. m. · choca con tu selección', 'off')
       + sesion('Cata de café', '18 dic, 4:15 a 5:00 p. m. · quedan 12 lugares', 'no'))
datos = '<span class="label">Tu correo o tu ID (cédula, carné)</span><div class="field">&nbsp;</div><div style="height:14px"></div><span class="label">Tu nombre completo</span><div class="field">&nbsp;</div>'
s.append(f'''<section class="screen" id="11-inscripcion"><div style="display:grid;grid-template-columns:520px 1fr;height:900px">
<div style="background:var(--deep);color:#fff;padding:56px"><img class="logo" src="{LOGOS}blanco.svg" alt="Sorteo360"><p style="margin-top:200px;color:var(--accent);font-weight:700">18 de diciembre de 2026</p><p style="font-size:40px;font-weight:900;line-height:1.15;margin-top:12px">{FIESTA}</p><p style="margin-top:20px;opacity:.85;line-height:1.6">Elige tus sesiones. En la puerta, muestra tu ID o tu correo.</p></div>
<div style="padding:80px 160px"><h1 style="margin-bottom:24px">Inscripción a las sesiones</h1>{SES}<div style="height:16px"></div>{datos}<div style="height:22px"></div><span class="btn" style="width:100%;height:54px">Inscribirme</span></div></div></section>''')
s.append(movil('11-inscripcion-movil', f'''<div style="background:var(--deep);color:#fff;padding:18px 16px"><p style="color:var(--accent);font-size:12px;font-weight:700">18 de diciembre de 2026</p><p style="font-size:19px;font-weight:800;margin-top:4px">{FIESTA}</p></div>
<div class="pad"><h1 style="font-size:20px;margin-bottom:14px">Elige tus sesiones</h1>{SES}<div style="height:6px"></div>{datos}</div><div class="dock"><span class="btn full">Inscribirme</span></div>'''))

# ---------- eventos, sorteos y configuración ----------
PROX = [('Almuerzo Navideño de Jubilados', '8 dic 2026'), ('Fiesta de Navidad Región Este 2026', '11 dic 2026'), ('Brindis de Año Nuevo 2027', '30 dic 2026')]
ANT = [('Cena de Gala de Fin de Año 2025', '30 dic 2025'), ('Navidad Solidaria 2025', '20 dic 2025')]
def tarjetas(lista, cols):
    return f'<div style="display:grid;grid-template-columns:repeat({cols},1fr);gap:12px">' + ''.join(
        f'<div class="card" style="padding:16px"><b style="font-size:15px">{n}</b><p class="muted" style="font-size:13px;margin-top:6px">{f}</p><p style="font-size:13px;margin-top:10px">Sin sorteos todavía</p></div>' for n, f in lista) + '</div>'
def grupos(cols):
    return f'<h2 style="margin:20px 0 10px">Próximos</h2>{tarjetas(PROX, cols)}<h2 style="margin:24px 0 10px">Anteriores</h2>{tarjetas(ANT, cols)}'
s.append(escritorio('12-eventos', 'Eventos', f'<div class="head" style="margin-bottom:16px"><div><h1>Eventos</h1><p class="muted" style="margin-top:6px">La lista de participantes de un evento la usan todos sus sorteos.</p></div><span class="btn">Nuevo evento</span></div><div class="field" style="width:380px">Buscar evento</div>{grupos(3)}'))
s.append(movil('12-eventos-movil', f'{cabecera("MF")}<div class="pad"><h1>Eventos</h1><div class="field" style="margin-top:12px">Buscar evento</div>{grupos(1)}</div>{nav("Eventos")}'))

filtro = '<div style="display:inline-flex;gap:4px;background:#eaecf7;border-radius:10px;padding:4px;font-size:13px;font-weight:700;white-space:nowrap"><span style="background:#fff;border-radius:7px;padding:8px 12px">Todos 2</span><span style="padding:8px 12px">Borrador 1</span><span style="padding:8px 12px">En curso 0</span><span style="padding:8px 12px">Completados 1</span></div>'
s.append(escritorio('13-sorteos', 'Sorteos', f'<div class="head"><div><h1>Sorteos</h1><p class="muted" style="margin-top:6px">Uno por fiesta o ronda grande de premios.</p></div><span class="btn">Nuevo sorteo</span></div><div style="display:flex;justify-content:space-between;margin-bottom:16px"><div class="field" style="width:380px">Buscar por evento</div>{filtro}</div><div class="card" style="overflow:hidden"><table><tr><th>Sorteo</th><th>Premios sorteados</th><th>Entregas</th><th>Estado</th></tr><tr><td><b>{FIESTA}</b><small>18 dic 2026</small></td><td>0 de 39</td><td class="muted">Aún no empieza</td><td>{tag("Borrador")}</td></tr><tr><td><b>Fiesta de Navidad 2025</b><small>19 dic 2025</small></td><td>2 de 2</td><td>Falta 1</td><td>{tag("Completado","ok")}</td></tr></table></div>'))
s.append(movil('13-sorteos-movil', f'{cabecera("MF")}<div class="pad"><h1>Sorteos</h1><div class="field" style="margin:12px 0 10px">Buscar por evento</div><div style="overflow:hidden">{filtro}</div><div class="card" style="margin-top:14px">{filas([(FIESTA, "18 dic · 0 de 39 premios", tag("Borrador")), ("Fiesta de Navidad 2025", "19 dic · 2 de 2 premios", tag("Completado","ok"))])}</div></div>{nav("Sorteos")}'))

SECC = ['Marca', 'Mi plan', 'Datos personales', 'Correo', 'Seguridad', 'Interfaz']
def campo(t, v, ancho='100%'):
    return f'<div style="margin-bottom:16px;width:{ancho}"><span class="label">{t}</span><div class="field" style="color:var(--ink)">{v}</div></div>'
formulario = campo('Nombre de la plataforma', 'Sorteo360') + campo('Organización por defecto', 'Acme Corp') + campo('Subtítulo del portal y certificados', 'Plataforma de rifas y check-in con QR')
tabs = '<div class="tabs" style="white-space:nowrap;overflow:hidden">' + ''.join(f'<span class="{"on" if i == 0 else ""}">{t}</span>' for i, t in enumerate(SECC)) + '</div>'
s.append(escritorio('14-configuracion', '', f'<h1>Configuración</h1>{tabs}<div class="card" style="padding:28px;max-width:720px"><h2 style="margin-bottom:18px">Marca</h2>{formulario}<span class="btn">Guardar cambios</span></div>'))
s.append(movil('14-configuracion-movil', f'{cabecera("MF")}<div class="pad"><h1>Configuración</h1>{tabs}{formulario}</div><div class="dock"><span class="btn full">Guardar cambios</span></div>'))

cabeza = '<!doctype html>\n<html lang="es">\n<meta charset="utf-8">\n<title>Sorteo360: pantallas nuevas y móviles</title>\n<!-- Generado por generar.py: editar allí. -->\n<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap">\n<link rel="stylesheet" href="estilos.css">\n<body>\n'
open('nuevas.html', 'w', encoding='utf-8').write(cabeza + '\n'.join(s) + '\n</body>\n</html>\n')
