// Las herramientas gratis de `/sorteo-gratis`: cada una con su URL, su título y sus preguntas, para
// que cada búsqueda («ruleta online», «amigo secreto online»…) llegue a su propia página. Sin imports:
// seoPlugin.ts las lee para el sitemap, llms.txt y <noscript>. Solo afirma lo que la herramienta
// hace de verdad.

export interface HerramientaGratis {
  /** `premios` no tiene sufijo: es `/sorteo-gratis`. */
  slug: string
  /** La clave de la pestaña: `premios`, `ruleta` o un `QuickSplitMode`. */
  key: string
  /** Pestaña y migas. */
  nombre: string
  /** Texto corto bajo la pestaña. */
  resumen: string
  /** <title> y h1: llevan la búsqueda que queremos atender. */
  titulo: string
  descripcion: string
  /** El párrafo que abre la página: la respuesta, sin rodeos. */
  respuesta: string
  preguntas: [string, string][]
}

export const HERRAMIENTAS_GRATIS: HerramientaGratis[] = [
  {
    slug: '',
    key: 'premios',
    nombre: 'Premios',
    resumen: 'Hasta 30 personas y 20 premios.',
    titulo: 'Sorteo gratis online, sin registro',
    descripcion:
      'Sorteo gratis sin registro: pega hasta 30 participantes y 20 premios, y el servidor los sortea al azar. Un premio por persona.',
    respuesta:
      'Escribe los participantes y los premios, uno por línea, y pulsa «Sortear ahora»: el servidor elige al azar y cada persona gana como máximo un premio. Es gratis, sin correo ni cuenta.',
    preguntas: [
      [
        '¿Es gratis y necesito registrarme?',
        'Es gratis y no pide registro ni correo. Escribes los participantes y se sortea al momento.',
      ],
      [
        '¿Cuántas personas y premios admite?',
        'Hasta 30 participantes y 20 premios, y nunca más premios que participantes. Cada persona gana como máximo un premio.',
      ],
      [
        '¿Por qué solo puedo sortear premios una vez al día?',
        'Para mantenerlo gratis, cada conexión puede hacer un sorteo de premios cada 24 horas. Para sortear sin ese límite, con entrada por QR y acta notarial, pide una demo de Sorteo360.',
      ],
      [
        '¿Es justo el sorteo?',
        'Sí. El ganador de cada premio lo elige el servidor con un generador criptográfico y no el navegador, y todos los participantes tienen la misma probabilidad.',
      ],
    ],
  },
  {
    slug: 'ruleta',
    key: 'ruleta',
    nombre: 'Ruleta',
    resumen: 'Opciones libres, sin límite de giros.',
    titulo: 'Ruleta online gratis para decidir al azar',
    descripcion:
      'Ruleta online gratis: escribe tus opciones, gira y la rueda frena en una al azar. Sin registro y sin límite de giros.',
    respuesta:
      'Escribe tus opciones, una por línea (de 2 a 36), y gira la ruleta: frena en una al azar. No pide registro, no tiene límite de giros y funciona en tu navegador.',
    preguntas: [
      [
        '¿Para qué sirve la ruleta?',
        'Para decidir entre opciones libres (dónde almorzar, quién empieza, qué se hace primero) sin premios ni listas de participantes.',
      ],
      [
        '¿Puedo girarla todas las veces que quiera?',
        'Sí. La ruleta no tiene cupo diario ni pide registro; el servidor no interviene.',
      ],
      [
        '¿Cómo se elige la opción?',
        'En tu navegador, con un generador criptográfico. La rueda solo muestra el resultado: no lo decide. Si repites una línea, ocupa más porciones y tiene más probabilidad.',
      ],
      ['¿Cuántas opciones admite?', 'Hasta 36, que es lo que la rueda dibuja.'],
    ],
  },
  {
    slug: 'amigo-secreto',
    key: 'secret_friend',
    nombre: 'Amigo secreto',
    resumen: 'Un enlace privado para cada persona.',
    titulo: 'Amigo secreto online gratis (angelito)',
    descripcion:
      'Amigo secreto online gratis: pega los nombres y cada persona recibe un enlace privado para ver a quién le regala. Sin registro.',
    respuesta:
      'Pega los nombres de quienes participan y la herramienta empareja a todos al azar, sin que nadie se regale a sí mismo. Hacen falta al menos 3 personas. Cada una recibe un enlace privado para ver a quién le toca; nadie más lo ve. Es gratis y no pide registro.',
    preguntas: [
      [
        '¿Cómo funciona el amigo secreto online?',
        'Escribes los nombres, sorteas y compartes con cada quien su enlace privado. Al abrirlo, la persona ve únicamente a quién le regala.',
      ],
      [
        '¿Puede tocarme mi propio nombre?',
        'No. El sorteo empareja a cada persona con otra distinta.',
      ],
      [
        '¿Es gratis y necesito registrarme?',
        'Es gratis y no pide registro ni correo. Cada tipo de reparto se puede sortear una vez cada 24 horas por conexión.',
      ],
    ],
  },
  {
    slug: 'equipos',
    key: 'teams',
    nombre: 'Equipos',
    resumen: 'Equipos parejos al azar.',
    titulo: 'Sorteo de equipos al azar, gratis',
    descripcion:
      'Sortea equipos al azar gratis: pega los nombres, elige cuántos equipos y recibe grupos parejos. Sin registro.',
    respuesta:
      'Pega los nombres, indica cuántos equipos quieres y la herramienta los reparte al azar en grupos del mismo tamaño o con la menor diferencia posible. Es gratis y no pide registro.',
    preguntas: [
      [
        '¿Cómo formo equipos al azar?',
        'Escribes los nombres, eliges cuántos equipos y sorteas. Cada persona queda en un solo equipo.',
      ],
      [
        '¿Es gratis y necesito registrarme?',
        'Es gratis y no pide registro ni correo. Cada tipo de reparto se puede sortear una vez cada 24 horas por conexión.',
      ],
    ],
  },
  {
    slug: 'turnos',
    key: 'turns',
    nombre: 'Orden de turnos',
    resumen: 'Quién expone o juega primero.',
    titulo: 'Sorteo de orden de turnos y exposiciones',
    descripcion:
      'Sortea el orden de turnos gratis: quién expone, juega o habla primero. Pega los nombres y obtén la lista ordenada al azar.',
    respuesta:
      'Pega los nombres y obtén la lista en un orden al azar: quién expone, juega o habla primero. Es gratis y no pide registro.',
    preguntas: [
      [
        '¿Para qué sirve sortear turnos?',
        'Para definir sin discusiones quién expone primero en una clase, quién juega primero o en qué orden se habla en una reunión.',
      ],
      [
        '¿Es gratis y necesito registrarme?',
        'Es gratis y no pide registro ni correo. Cada tipo de reparto se puede sortear una vez cada 24 horas por conexión.',
      ],
    ],
  },
  {
    slug: 'temas',
    key: 'topics',
    nombre: 'Repartir temas',
    resumen: 'Capítulos o tareas para cada quien.',
    titulo: 'Sorteo de temas y tareas entre personas',
    descripcion:
      'Reparte temas, capítulos o tareas al azar entre las personas de un grupo. Gratis y sin registro.',
    respuesta:
      'Escribe las personas y los temas, capítulos o tareas, y la herramienta le asigna uno a cada quien al azar. Es gratis y no pide registro.',
    preguntas: [
      [
        '¿Cómo reparto temas o tareas al azar?',
        'Escribes las personas y los temas, uno por línea, y sorteas: cada persona recibe el suyo.',
      ],
      [
        '¿Es gratis y necesito registrarme?',
        'Es gratis y no pide registro ni correo. Cada tipo de reparto se puede sortear una vez cada 24 horas por conexión.',
      ],
    ],
  },
]

export const rutaGratis = (h: Pick<HerramientaGratis, 'slug'>) =>
  h.slug ? `/sorteo-gratis/${h.slug}` : '/sorteo-gratis'
