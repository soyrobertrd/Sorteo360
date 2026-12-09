// Las páginas de SEO programático (`/sorteos/:slug`): una plantilla, estos datos. Sin imports:
// seoPlugin.ts los lee para el sitemap, llms.txt y el robots. Solo afirma lo que el producto hace
// (ver el landing); una página nueva con relleno es contenido pobre y daña a las demás.

export interface PaginaSorteo {
  slug: string
  grupo: 'tipo' | 'formato'
  /** Nombre corto para enlaces y migas. */
  nombre: string
  /** <title> y h1 llevan la búsqueda que queremos atender. */
  titulo: string
  descripcion: string
  /** El párrafo que abre la página: la respuesta, sin rodeos. Es lo que citan los buscadores y la IA. */
  respuesta: string
  retos: [string, string][]
  preguntas: [string, string][]
}

export const PAGINAS_SORTEO: PaginaSorteo[] = [
  {
    slug: 'fiestas-de-empresa',
    grupo: 'tipo',
    nombre: 'Fiestas de empresa',
    titulo: 'Sorteo para fiestas de empresa',
    descripcion:
      'Cómo hacer el sorteo de la fiesta de tu empresa: lista de colaboradores, premios por departamento, entrada con QR y acta lista para el notario.',
    respuesta:
      'Para sortear en una fiesta de empresa carga la lista de colaboradores, define los premios y sortea en pantalla grande entre quienes ya entraron. Sorteo360 lo hace con un premio por persona, reglas por departamento y un acta en PDF al final.',
    retos: [
      [
        'Que nadie se lleve dos premios',
        'Se configura un premio por persona en todo el evento, o uno por departamento, para que la repartición se vea justa.',
      ],
      [
        'Sortear solo entre los presentes',
        'La puerta lee el QR o el ID de cada colaborador y el sorteo corre únicamente entre quienes ya entraron.',
      ],
      [
        'Que el resultado se pueda comprobar',
        'Cada ganador queda en la bitácora con la hora y quién sorteó, y el acta en PDF lo lista todo para el notario.',
      ],
    ],
    preguntas: [
      [
        '¿Cómo sorteo premios entre los empleados de una empresa?',
        'Carga la lista de colaboradores en Excel o CSV, crea los premios, valida la entrada con QR y sortea desde la consola o el teléfono del presentador mientras el salón lo ve en pantalla grande.',
      ],
      [
        '¿Se puede sortear por departamento?',
        'Sí. Un premio puede limitarse a un departamento o a un segmento, y el sistema sortea por rondas.',
      ],
    ],
  },
  {
    slug: 'congresos',
    grupo: 'tipo',
    nombre: 'Congresos y convenciones',
    titulo: 'Sorteo para congresos y convenciones',
    descripcion:
      'Sorteos en congresos con varias conferencias: asistencia por sesión, premios por ronda, patrocinadores y acta del evento.',
    respuesta:
      'En un congreso se sortea por rondas entre las personas presentes en cada conferencia. Sorteo360 registra la entrada con QR, permite varios sorteos dentro de un mismo evento y deja un acta con todos los ganadores.',
    retos: [
      [
        'Varias conferencias, un solo evento',
        'El evento agrupa los sorteos de cada sesión y comparte la lista de participantes y la asistencia entre ellos.',
      ],
      [
        'Premios con patrocinador',
        'Cada premio puede llevar el nombre y el logo de su patrocinador.',
      ],
      [
        'Ganadores que no están en la sala',
        'El ganador confirma su presencia; si no está, se anula con motivo y se sortea un suplente.',
      ],
    ],
    preguntas: [
      [
        '¿Se puede hacer un sorteo por cada conferencia del congreso?',
        'Sí. Cada sesión puede tener su propio sorteo dentro del mismo evento, con la misma lista de participantes.',
      ],
      [
        '¿Qué pasa si el ganador no está presente?',
        'Se anula ese premio con el motivo anotado y se sortea un suplente. Todo queda en la bitácora y en el acta.',
      ],
    ],
  },
  {
    slug: 'ferias-y-exposiciones',
    grupo: 'tipo',
    nombre: 'Ferias y exposiciones',
    titulo: 'Sorteo para ferias y exposiciones',
    descripcion:
      'Sortea premios en una feria o exposición: registro de visitantes por QR, premios de expositores y sorteo en pantalla grande.',
    respuesta:
      'En una feria se registra a cada visitante en la puerta y se sortea entre quienes entraron. Sorteo360 lee el QR o el código de barras desde cualquier teléfono y proyecta el sorteo en una pantalla grande.',
    retos: [
      [
        'Mucha gente entrando a la vez',
        'Cualquier teléfono sirve de lector en la puerta, y las entradas se guardan aunque la red falle.',
      ],
      [
        'Premios de varios expositores',
        'Cada premio lleva su patrocinador, y se pueden hacer varios sorteos a lo largo de la jornada.',
      ],
      [
        'Un salón sin buena señal',
        'La consola, la puerta y el proyector funcionan dentro de la red local y sincronizan cuando vuelve la conexión.',
      ],
    ],
    preguntas: [
      [
        '¿Cómo registro a los visitantes de una feria?',
        'Con un QR, un código de barras o el ID de cada persona, leído desde un teléfono en la puerta.',
      ],
      [
        '¿Funciona si se cae el internet en el recinto?',
        'Sí. Puede correr en una laptop dentro de la red del salón y la puerta guarda las entradas hasta que vuelva la red.',
      ],
    ],
  },
  {
    slug: 'aniversarios-y-lanzamientos',
    grupo: 'tipo',
    nombre: 'Aniversarios y lanzamientos',
    titulo: 'Sorteo para aniversarios y lanzamientos',
    descripcion:
      'Un sorteo que se ve en grande para el aniversario o el lanzamiento: formatos animados, premios con patrocinador y certificado para cada ganador.',
    respuesta:
      'Para un aniversario o un lanzamiento conviene un sorteo que se vea bien en pantalla. Sorteo360 ofrece 10 formatos (ruleta, bombo, sobre dorado y más) y entrega certificado a cada ganador.',
    retos: [
      [
        'Que el sorteo sea parte del espectáculo',
        'Se elige el formato de pantalla que mejor va con el evento, desde la ruleta hasta el sobre dorado.',
      ],
      [
        'Entregar el premio con ceremonia',
        'La entrega queda con firma y código de canje, y el ganador recibe su certificado.',
      ],
      [
        'Dejar constancia',
        'El acta notarial en PDF y el informe en Excel quedan listos al cerrar el sorteo.',
      ],
    ],
    preguntas: [
      [
        '¿Qué formatos de sorteo hay para un evento grande?',
        'Hay 10: ruleta, nombres pasando, tablero de ganadores, libreta, bombo, rodillos, cartas, letrero de estación, sobre dorado y cuadrícula que se apaga.',
      ],
      [
        '¿El ganador recibe algún comprobante?',
        'Sí: un certificado para cada ganador y la entrega con firma y código de canje.',
      ],
    ],
  },
  {
    slug: 'fin-de-ano',
    grupo: 'tipo',
    nombre: 'Fiestas de fin de año',
    titulo: 'Sorteo para la fiesta de fin de año',
    descripcion:
      'El sorteo de la fiesta de fin de año de tu empresa: muchos premios, mucha gente y un resultado que nadie discuta.',
    respuesta:
      'En una fiesta de fin de año hay muchos premios y mucha gente, así que se sortea premio por premio, en vivo, con reglas claras. Sorteo360 maneja miles de premios y deja cada resultado en la bitácora y en el acta.',
    retos: [
      [
        'Cientos de premios pequeños y unos pocos grandes',
        'Los premios se importan en lote y se sortean uno a uno, en el orden que decidas.',
      ],
      [
        'Evitar quejas',
        'Se sortea en el servidor, entre quienes cumplen las reglas, y cada resultado queda con hora y responsable.',
      ],
      [
        'Excluir a quien no aplica',
        'Se puede excluir a una persona del sorteo con un motivo anotado, y volver a incluirla si hace falta.',
      ],
    ],
    preguntas: [
      [
        '¿Cuántos premios se pueden sortear?',
        'La plataforma está pensada para sorteos grandes: el acta se ha medido con 10 000 premios.',
      ],
      [
        '¿Cómo evito que se repita un ganador?',
        'Con la regla de un premio por persona en todo el evento, que ya viene lista para activar.',
      ],
    ],
  },
  {
    slug: 'eventos-con-patrocinadores',
    grupo: 'tipo',
    nombre: 'Eventos con patrocinadores',
    titulo: 'Sorteo para eventos con patrocinadores',
    descripcion:
      'Premios con el logo del patrocinador, pantalla del premio y entrega documentada: el sorteo que el patrocinador quiere ver.',
    respuesta:
      'Si tu evento tiene patrocinadores, cada premio se registra con el nombre y el logo de su patrocinador. Sorteo360 deja la entrega firmada y un informe en Excel con lo que se entregó.',
    retos: [
      [
        'Dar visibilidad al patrocinador',
        'Cada premio guarda el nombre y el logo de su patrocinador, ligados al ganador y a la entrega.',
      ],
      [
        'Probar que el premio se entregó',
        'La entrega queda con firma y código de canje, y se exporta a Excel.',
      ],
      [
        'Cambios de último minuto',
        'Un premio se puede anular con motivo y reasignar sin perder el rastro de lo que pasó.',
      ],
    ],
    preguntas: [
      [
        '¿Se puede poner el logo del patrocinador en cada premio?',
        'Sí. Cada premio admite el nombre y el logo de su patrocinador.',
      ],
      [
        '¿Cómo compruebo que un premio se entregó?',
        'La entrega se registra con firma y código de canje, y el informe en Excel lista todo lo entregado.',
      ],
    ],
  },
  {
    slug: 'ruleta',
    grupo: 'formato',
    nombre: 'Ruleta',
    titulo: 'Sorteo con ruleta en vivo',
    descripcion:
      'Una ruleta que gira en pantalla grande y frena sobre el nombre ganador, con lista de participantes real y acta al final.',
    respuesta:
      'La ruleta es un disco giratorio que frena sobre el nombre ganador. En Sorteo360 el ganador ya lo eligió el servidor al azar: la ruleta es la forma de mostrarlo en pantalla grande.',
    retos: [
      [
        'Un sorteo que todos entienden',
        'La ruleta es el formato clásico: el público sabe qué está pasando sin explicación.',
      ],
      [
        'Un resultado sin trampa',
        'El ganador sale del servidor entre quienes cumplen las reglas, no del azar de la animación.',
      ],
    ],
    preguntas: [
      [
        '¿La ruleta decide el ganador?',
        'No. El servidor elige al ganador al azar y la ruleta lo muestra, de modo que la animación no puede inclinar el resultado.',
      ],
      [
        '¿Puedo cambiar de formato a mitad del evento?',
        'Sí, el formato de pantalla se elige por sorteo.',
      ],
    ],
  },
  {
    slug: 'bombo',
    grupo: 'formato',
    nombre: 'Bombo',
    titulo: 'Sorteo con bombo de bolas numeradas',
    descripcion:
      'Una tómbola con bolas numeradas que suelta el número ganador, en pantalla grande y con respaldo en acta.',
    respuesta:
      'El bombo es una tómbola con bolas numeradas que suelta el número ganador. Sorteo360 lo proyecta en pantalla grande; el ganador lo elige el servidor y queda en la bitácora y en el acta.',
    retos: [
      [
        'El sorteo de toda la vida',
        'Las bolas y la tómbola dan al salón la sensación de un sorteo tradicional.',
      ],
      [
        'Con respaldo digital',
        'El resultado queda en la bitácora con la hora y quién sorteó, y en el acta en PDF.',
      ],
    ],
    preguntas: [
      [
        '¿El bombo decide el ganador?',
        'No. El servidor elige al ganador al azar y el bombo lo muestra, de modo que la animación no puede inclinar el resultado.',
      ],
      [
        '¿Sirve para eventos con muchas personas?',
        'Sí. El formato se proyecta en pantalla grande y el sorteo corre desde la consola o el teléfono del presentador.',
      ],
    ],
  },
  {
    slug: 'nombres-pasando',
    grupo: 'formato',
    nombre: 'Nombres pasando',
    titulo: 'Sorteo con nombres pasando en pantalla',
    descripcion:
      'Un carrusel rápido de participantes que se detiene en el elegido: el formato más directo para sortear muchos premios seguidos.',
    respuesta:
      'En el formato de nombres pasando, los participantes desfilan rápido por la pantalla hasta detenerse en el ganador. Es el más ágil para sortear muchos premios seguidos.',
    retos: [
      [
        'Muchos premios en poco tiempo',
        'Es un carrusel rápido que se detiene en el elegido, pensado para que el sorteo no se alargue.',
      ],
      [
        'Todos se ven en la pantalla',
        'Pasan los nombres de quienes participan, así cada persona ve que está dentro.',
      ],
    ],
    preguntas: [
      [
        '¿Es bueno para sortear muchos premios?',
        'Sí: es un carrusel rápido, uno de los 10 formatos disponibles.',
      ],
      [
        '¿Quién controla el sorteo?',
        'El presentador, desde la consola o desde su teléfono, mientras el salón lo ve en la pantalla grande.',
      ],
    ],
  },
  {
    slug: 'tablero-de-ganadores',
    grupo: 'formato',
    nombre: 'Tablero de ganadores',
    titulo: 'Tablero de ganadores en vivo para tu evento',
    descripcion:
      'Un mural en vivo que acumula a todos los ganadores de la jornada, para que el salón vea quién se lleva cada premio.',
    respuesta:
      'El tablero de ganadores es un mural en vivo que acumula a todos los ganadores de la jornada. Sirve para que los asistentes vean quién ganó qué sin perder el hilo del evento.',
    retos: [
      [
        'Seguir el hilo de un evento largo',
        'El tablero va sumando cada ganador, así quien llega tarde ve lo que ya se entregó.',
      ],
      ['Dar crédito a cada premio', 'Cada ganador aparece con el premio que se llevó.'],
    ],
    preguntas: [
      [
        '¿El tablero se actualiza solo?',
        'Sí. La consola publica cada resultado y la pantalla lo muestra en vivo.',
      ],
      [
        '¿Se puede proyectar mientras se sortea con otro formato?',
        'Sí. La pantalla del premio y el proyector escuchan el mismo canal en vivo que la consola.',
      ],
    ],
  },
]

export const rutaSorteo = (slug: string) => `/sorteos/${slug}`

export const PASOS = [
  ['Prepara', 'Crea el evento, sus sorteos y premios, y carga la lista de participantes.'],
  ['Recibe', 'En la puerta se lee el QR, el código de barras o el ID de cada invitado.'],
  ['Sortea', 'Cada premio se sortea en vivo, desde la consola o el teléfono del presentador.'],
  ['Entrega', 'El ganador confirma su presencia, firma al recibir y el acta queda lista.'],
] as const
