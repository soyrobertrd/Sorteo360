// Una sola fuente para el landing, el JSON-LD FAQPage, el <noscript> y llms.txt (ver seoPlugin.ts).
// Sin imports: vite.config.ts lo lee. Cada respuesta abre con el dato, no con rodeos.
export const PREGUNTAS = [
  [
    '¿Qué es Sorteo360?',
    'Sorteo360 es una plataforma web para realizar sorteos en vivo en eventos: carga la lista de participantes, valida la entrada con QR, proyecta el sorteo en pantalla grande y genera el acta notarial en PDF.',
  ],
  [
    '¿Para qué eventos sirve?',
    'Fiestas de empresa, convenciones y congresos con varias conferencias, ferias, aniversarios y lanzamientos: cualquier evento con una lista de personas y premios que sortear.',
  ],
  [
    '¿Qué pasa si se cae el internet en el salón?',
    'Sorteo360 puede correr en una laptop dentro de la red del salón. La puerta guarda las entradas y las envía cuando vuelve la red.',
  ],
  [
    '¿Cómo sé que el sorteo es justo?',
    'Cada ganador lo elige el servidor al azar entre quienes cumplen las reglas y queda en la bitácora con la hora y quién sorteó. El acta en PDF lo lista todo para el notario.',
  ],
  [
    '¿Se conecta con nuestro sistema?',
    'Sí. Puede recibir la lista y las entradas por webhook, consultar tu sistema cuando alguien no está en la lista o traer la lista completa desde un enlace.',
  ],
  [
    '¿Cómo empiezo?',
    'Solicita una demo. Te mostramos la plataforma con tu tipo de evento y, si sigues, te creamos la cuenta con el acceso para tu equipo.',
  ],
] as const
