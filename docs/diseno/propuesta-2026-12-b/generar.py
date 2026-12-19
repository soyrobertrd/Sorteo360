# Arma mockups.html (pantallas nuevas o cambiadas desde la propuesta anterior). Uso: python generar.py && node exportar.cjs
LOGOS = '../../../frontend/public/Sorteo360-logos/SVG/sorteo360-logo-horizontal-'
LOGO = f'<img class="logo" src="{LOGOS}color-claro.svg" alt="Sorteo360">'
LOGO_OSCURO = f'<img class="logo" src="{LOGOS}color-oscuro.svg" alt="Sorteo360">'
FIESTA = 'Fiesta de Navidad Corporativa 2026'

s = []

def lateral(menu, activo):
    enlaces = ''.join(f'<a class="{"on" if m == activo else ""}">{m}</a>' for m in menu)
    return f'<aside class="side">{LOGO}{enlaces}<div class="me">María Fernández<span>Administración General</span></div></aside>'

SORTEO = ['Inicio', 'Eventos', 'Sorteos', 'Historial de ganadores']

def escritorio(ident, cuerpo, menu=SORTEO, activo='Eventos'):
    s.append(f'<section class="screen app" id="{ident}">{lateral(menu, activo)}<main>{cuerpo}</main></section>')

def pantalla(ident, cuerpo, clase='', estilo=''):
    s.append(f'<section class="screen {clase}" id="{ident}" style="{estilo}">{cuerpo}</section>')

def top(derecha=''):
    return f'<div class="top">{LOGO}<b style="font-size:14px">{derecha}</b></div>'

def filas(datos):
    return ''.join(f'<div class="row"><div><b>{a}</b><small>{b}</small></div>{c}</div>' for a, b, c in datos)

def tag(t, c=''):
    return f'<span class="tag {c}">{t}</span>'

def btn(t, c='', estilo=''):
    return f'<span class="btn {c}" style="{estilo}">{t}</span>'

def campo(etiqueta, valor):
    return f'<div><span class="label">{etiqueta}</span><div class="field">{valor}</div></div>'

def tabs(items, on=0):
    return '<div class="tabs">' + ''.join(f'<span class="{"on" if i == on else ""}">{t}</span>' for i, t in enumerate(items)) + '</div>'

def miga(t):
    return f'<p class="muted" style="font-size:13px;margin-bottom:10px">{t}</p>'

# ---------- 01 facturas ----------
FACT = [('B0100004821', 'Laura Benítez', 'RD$ 4,250.00', '4', tag('Por revisar')),
        ('B0100004822', 'Roberto Alvarado', 'RD$ 18,900.00', '18', tag('Monto alto', 'warn')),
        ('B0100004823', 'María Torres', 'RD$ 2,100.00', '2', tag('Por revisar')),
        ('B0100004824', 'Alejandro Silva', 'RD$ 3,600.00', '3', tag('Muchas hoy', 'warn'))]
filas_f = ''.join(f'<tr class="{"sel" if i == 0 else ""}"><td><b>{n}</b><small>{p}</small></td><td>{m}</td><td>{b}</td><td>{a}</td></tr>'
                  for i, (n, p, m, b, a) in enumerate(FACT))
foto = '<div class="foto" style="height:{h}px">Foto de la factura</div>'
motivos = ''.join(f'<span class="chip">{m}</span>' for m in ['Foto ilegible', 'Los datos no coinciden', 'Fuera de vigencia', 'No participa'])

escritorio('01-facturas', f'''{miga(f"Eventos / {FIESTA} / Facturas")}
<div class="head" style="margin:0"><h1>Facturas</h1><div style="display:flex;gap:10px">{btn("Copiar enlace público","sec")}{btn("Más","sec")}</div></div>
{tabs(["Por revisar 4","Aprobadas 0","Rechazadas 0","Sospechosas 2","Reglas"])}
<div style="display:grid;grid-template-columns:1fr 420px;gap:24px">
<div><div class="field" style="margin-bottom:14px">Buscar NCF, cédula o nombre</div>
<div class="card" style="overflow:hidden"><table><tr><th>Factura</th><th>Monto</th><th>Boletos</th><th>Alerta</th></tr>{filas_f}</table></div></div>
<div class="card" style="padding:18px">{foto.format(h=230)}
<b style="display:block;margin-top:14px">Laura Benítez</b><p class="muted" style="font-size:13px;margin:2px 0 14px">Cédula 001-0000000-0 · laura.benitez@empresa.com</p>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">{campo("NCF","B0100004821")}{campo("Monto","4250.00")}</div>
{btn("Aprobar y dar 4 boletos","","width:100%;margin-top:14px")}
<p style="text-align:center;margin-top:12px;color:#a4243b;font-weight:700;font-size:14px">Rechazar</p></div></div>''')

pantalla('01-facturas-movil', f'''{top("Más")}<div class="pad"><h1>Factura 1 de 4</h1><p class="muted" style="font-size:13px;margin:4px 0 12px">Laura Benítez · B0100004821</p>
{foto.format(h=250)}<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px">{campo("NCF","B0100004821")}{campo("Monto","4250.00")}</div>
<span class="label" style="margin-top:14px">Si la rechazas, elige el motivo</span><div>{motivos}</div></div>
<div class="dock"><div style="display:flex;gap:10px">{btn("Rechazar","sec")}{btn("Aprobar, 4 boletos","","flex:1")}</div></div>''', 'm')

# ---------- 02 ruleta ----------
rueda = '<div class="rueda" style="width:{t}px;height:{t}px"></div>'
CASILLAS = [('Smart TV 55"', 'Premio fuerte', '2', '3.2%'), ('Sombrilla', 'Promocional', '20', '8.1%'),
            ('Termo', 'Promocional', '15', '8.1%'), ('Vaso térmico', 'Promocional', '25', '8.1%')]
filas_r = ''.join(f'<tr><td><b>{a}</b></td><td>{b}</td><td>{c}</td><td>{d}</td><td class="muted" style="text-align:right">Editar</td></tr>' for a, b, c, d in CASILLAS)

escritorio('02-ruleta', f'''{miga(f"Eventos / {FIESTA} / Ruleta de stand")}
<div class="head" style="margin:0"><div><h1>Ruleta Stand Principal</h1><p style="margin-top:8px">{tag("Stand abierto","ok")}</p></div>
<div style="display:flex;gap:10px">{btn("Más","sec")}{btn("Control móvil","sec")}{btn("Abrir stand")}</div></div>
{tabs(["Configurar","Seguimiento","Otra ruleta"])}
<div style="display:grid;grid-template-columns:1fr 360px;gap:24px">
<div><div class="card" style="overflow:hidden"><table><tr><th>Casilla</th><th>Tipo</th><th>Quedan</th><th>Sale</th><th></th></tr>{filas_r}</table>
<p class="row" style="color:var(--brand);font-weight:700">Agregar casilla</p></div>
<div class="card" style="padding:18px;margin-top:16px"><h2>Quién puede girar</h2><div class="field" style="margin-top:10px">Público en fila sin registro · el personal controla cada turno</div>
<h2 style="margin-top:16px">Dosificación por tanda de 31 giros</h2><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:10px">{campo("Premio fuerte","1")}{campo("Promocional","10")}{campo("Otro intento","5")}{campo("Sin premio","15")}</div></div></div>
<div class="card" style="padding:20px;background:var(--night);color:#fff;display:grid;justify-items:center;gap:18px;align-content:start"><b>Vista previa</b>{rueda.format(t=300)}{btn("Probar giro","inv")}<p style="font-size:12px;opacity:.7">No registra giros ni descuenta existencias.</p></div></div>''')

pantalla('02-ruleta-movil', f'''{top("Más")}<div class="pad"><h1>Ruleta Stand Principal</h1><p style="margin-top:8px">{tag("Stand abierto","ok")}</p>
{tabs(["Configurar","Seguimiento"])}
<div class="card">{filas([(a, b, f'<b class="muted">{c}</b>') for a, b, c, _ in CASILLAS])}<p class="row" style="color:var(--brand);font-weight:700">Agregar casilla</p></div>
<div class="card" style="margin-top:12px">{filas([("Quién puede girar","Público en fila sin registro","Cambiar"),("Tanda de 31 giros","1 fuerte · 10 promo · 5 otro · 15 sin","Cambiar")])}</div></div>
<div class="dock"><div style="display:flex;gap:10px">{btn("Control móvil","sec")}{btn("Abrir stand","","flex:1")}</div></div>''', 'm')

# ---------- 03 dinámicas ----------
cab_evento = f'''<div style="background:var(--deep);color:#fff;padding:18px 16px 22px">{LOGO_OSCURO.replace('class="logo"','style="height:24px"')}
<p style="color:var(--accent);font-size:12px;font-weight:700;margin:18px 0 4px">18 de diciembre · Santo Domingo</p><h1>{FIESTA}</h1></div>'''
ACT = [('Pasaporte de stands', '1 de 2 sellos', tag('En curso', 'warn')), ('Trivia en vivo', 'Espera la próxima pregunta', tag('Pronto')),
       ('Encuesta', 'Un minuto', tag('Disponible', 'ok')), ('Referidos', '+1 boleto a quien te invitó', tag('Disponible', 'ok'))]

pantalla('03-dinamicas-1-datos-movil', f'''{cab_evento}<div class="pad"><h2 style="margin-bottom:14px">Participa y suma boletos</h2>
{campo("Tu nombre completo","Ana Pérez")}<div style="height:12px"></div>{campo("Tu correo","ana@ejemplo.com")}</div>
<div class="dock">{btn("Ver actividades","full")}</div>''', 'm')

pantalla('03-dinamicas-2-actividades-movil', f'''{cab_evento}<div class="pad"><p class="muted" style="font-size:13px;margin-bottom:12px">Ana Pérez · <b style="color:var(--brand)">Cambiar</b></p>
<div class="card">{filas(ACT)}</div></div>''', 'm')

stand = lambda n, hecho: f'<div class="row"><b>{n}</b>{tag("Sellado","ok") if hecho else tag("Falta")}</div>'
pantalla('03-dinamicas-3-pasaporte-movil', f'''{top("Actividades")}<div class="pad"><h1>Pasaporte de stands</h1><p class="muted" style="margin:6px 0 10px;font-size:14px">Visita 2 stands y pide su código.</p>
<div class="bar"><i style="width:50%"></i></div><div class="card" style="margin:16px 0">{stand("Stand Principal",True)}{stand("Zona Innovación",False)}{stand("Patrocinador Oficial",False)}</div>
{campo("Código del stand","Escríbelo como aparece en el stand")}</div><div class="dock">{btn("Sellar stand","full")}</div>''', 'm')

pantalla('03-dinamicas-escritorio', f'''<div style="display:grid;grid-template-columns:520px 1fr;height:900px">
<div style="background:var(--deep);color:#fff;padding:48px">{LOGO_OSCURO}<p style="color:var(--accent);font-weight:700;margin:220px 0 10px">18 de diciembre · Santo Domingo</p><h1 style="font-size:44px;line-height:1.1">{FIESTA}</h1><p style="margin-top:16px;opacity:.85">Participa en las actividades y suma boletos.</p></div>
<div style="padding:64px 120px"><p class="muted" style="margin-bottom:14px">Ana Pérez · ana@ejemplo.com · <b style="color:var(--brand)">Cambiar</b></p><h2 style="margin-bottom:14px">Actividades</h2><div class="card">{filas(ACT)}</div></div></div>''')

# ---------- 04 enlaces públicos ----------
aviso = f'''<div class="card" style="padding:28px 22px;text-align:center"><h1>Este enlace ya no funciona</h1>
<p class="muted" style="margin:12px 0 22px;line-height:1.55">Venció o el registro ya cerró. Pide uno nuevo a quien organiza el evento.</p>{btn("Ver eventos abiertos","sec full")}</div>'''
pantalla('04-enlace-vencido-movil', f'{top()}<div class="pad" style="padding-top:80px">{aviso}</div>', 'm')

def publica(ident, cuerpo):
    pantalla(ident, f'<div class="pubtop">{LOGO}<b>Sorteos en vivo</b></div><div style="width:560px;margin:90px auto">{cuerpo}</div>')

publica('04-enlace-vencido', aviso)
publica('05-verificar', f'''<h1>Comprueba un ganador</h1><p class="muted" style="margin:10px 0 24px;line-height:1.55">Escribe el código que aparece en el certificado del premio.</p>
<div class="card" style="padding:22px">{campo("Código de verificación","S360-A1B2-C3D4")}{btn("Verificar","","width:100%;margin-top:14px")}</div>
<div class="card" style="margin-top:16px">{filas([("María Torres","Viaje para dos · Ronda 2",tag("Certificado válido","ok")),(FIESTA,"Sorteado el 18 de diciembre, 21:14",""),("Huella del padrón (SHA-256)","9f2c41d8 a07b55e1 3c9d02aa 71b4e6f0","<b style='color:var(--brand)'>Copiar</b>")])}</div>''')
pantalla('05-verificar-movil', f'''{top()}<div class="pad"><h1>Comprueba un ganador</h1><p class="muted" style="margin:8px 0 18px;line-height:1.5;font-size:14px">Escribe el código del certificado.</p>
{campo("Código de verificación","S360-A1B2-C3D4")}<div style="height:12px"></div>{btn("Verificar","full")}
<div class="card" style="margin-top:18px">{filas([("María Torres","Viaje para dos · Ronda 2",tag("Válido","ok")),("Sorteado","18 de diciembre, 21:14",""),("Huella del padrón","9f2c41d8 a07b55e1 …","")])}</div></div>''', 'm')

# ---------- 06 pantalla de premio ----------
pantalla('06-pantalla-premio', f'''{LOGO_OSCURO}<span class="live">En vivo</span>
<div style="display:grid;grid-template-columns:520px 1fr;gap:64px;align-items:center;padding:0 96px;height:900px;text-align:left">
<div class="foto" style="height:520px;background:#ffffff14;color:#ffffffaa;border-color:#ffffff33">Foto del premio</div>
<div><p style="color:var(--accent);font-weight:700;font-size:24px">Ronda 1: Tecnología y regalos navideños</p>
<p style="font-size:64px;font-weight:900;line-height:1.08;margin:18px 0 32px">Canasta navideña premium y audífonos Bluetooth</p>
<p style="font-size:30px;font-weight:700">1 por sortear · 0 entregados</p></div></div>''', 'hall')

# ---------- 07 convocatorias ----------
CONV = ['Inicio', 'Eventos', 'Campañas', 'Plantillas']
EV = [('Fiesta de Navidad Corporativa 2026', '18 dic · Santo Domingo', 'Abierto', '26', '0', '0'),
      ('Brindis de Año Nuevo 2027', '30 dic · Santo Domingo', 'Abierto', '26', '0', '0'),
      ('Fiesta de Navidad Región Este 2026', '11 dic · Punta Cana', 'Sin campaña', '0', '0', '0'),
      ('Almuerzo Navideño de Jubilados 2026', '8 dic · Puerto Plata', 'Sin campaña', '0', '0', '0')]
reg = lambda r: tag(r, 'ok' if r == 'Abierto' else '')
filas_c = ''.join(f'<tr><td><b>{n}</b><small>{f}</small></td><td>{reg(r)}</td><td>{i}</td><td>{ins}</td><td>{c}</td><td style="text-align:right;color:var(--brand);font-weight:700">{"Ver" if r == "Abierto" else "Crear campaña"}</td></tr>' for n, f, r, i, ins, c in EV)

escritorio('07-convocatorias', f'''<div class="head" style="margin:0"><h1>Eventos</h1>{btn("Nueva campaña")}</div>
{tabs(["Próximos 4","Pasados 8"])}<div class="field" style="width:420px;margin-bottom:16px">Buscar evento</div>
<div class="card" style="overflow:hidden"><table><tr><th>Evento</th><th>Registro</th><th>Invitados</th><th>Inscritos</th><th>Check-in</th><th></th></tr>{filas_c}</table></div>''', CONV, 'Eventos')

pantalla('07-convocatorias-movil', f'''{top("Nueva")}<div class="pad"><h1>Eventos</h1>{tabs(["Próximos 4","Pasados 8"])}<div class="field" style="margin-bottom:12px">Buscar evento</div>
<div class="card">{filas([(n, f"{f} · {i} invitados, {ins} inscritos", reg(r) if r == "Abierto" else "") for n, f, r, i, ins, c in EV])}</div></div>''', 'm')

# ---------- 08 contactos en el teléfono ----------
CT = [('Roberto Alvarado', True), ('María Torres', True), ('Alejandro Silva', True), ('Laura Benítez', False), ('Jean-Marc Fontaine', True), ('Beatriz Ruiz', True)]
pantalla('08-contactos-movil', f'''{top("Más")}<div class="pad"><h1>Contactos</h1><div class="field" style="margin:14px 0 12px">Buscar por nombre, correo o empresa</div>
<div class="card">{filas([(n, "Marriott International", tag("Se puede invitar","ok") if ok else tag("No invitar","warn")) for n, ok in CT])}</div></div>
<div class="dock">{btn("Agregar contacto","full")}</div>''', 'm')

CSS = '''.foto{display:grid;place-content:center;border:2px dashed var(--line);border-radius:12px;background:#eef0f8;color:var(--soft);font-weight:700}
tr.sel{background:color-mix(in oklab,var(--brand),white 92%)}
.chip{display:inline-block;border:1px solid var(--line);background:var(--card);border-radius:99px;padding:9px 13px;margin:0 6px 8px 0;font-size:13px;font-weight:600}
.rueda{border-radius:50%;border:10px solid #ffffff1f;background:conic-gradient(var(--brand) 0 45deg,#334155 0 90deg,#b7791f 0 135deg,var(--brand) 0 225deg,#334155 0 270deg,var(--brand) 0 315deg,#334155 0)}
.pubtop{display:flex;justify-content:space-between;align-items:center;padding:20px 48px;background:var(--card);border-bottom:1px solid var(--line);font-size:14px}'''

with open('mockups.html', 'w', encoding='utf-8') as f:
    f.write(f'<!doctype html><html lang="es"><meta charset="utf-8"><link rel="stylesheet" href="../propuesta-2026-12/estilos.css"><style>{CSS}</style><body>{"".join(s)}</body></html>')
