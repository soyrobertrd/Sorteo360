import { useEffect, useState } from 'react'

/**
 * Ilustraciones del landing. Son dibujos hechos para la página, no capturas de la app: muestran la
 * idea (una tómbola, un móvil que sortea, una puerta que lee un QR) sin datos de ningún cliente.
 * Los colores salen de la marca (`currentColor`, `--brand-*`), así que siguen a Sorteo360.
 */

const BOLAS = [
  { x: 92, y: 118, n: '07', c: 'var(--brand-accent)' },
  { x: 128, y: 92, n: '23', c: 'var(--brand-primary)' },
  { x: 160, y: 126, n: '41', c: '#f2b33d' },
  { x: 118, y: 146, n: '15', c: '#e86a5c' },
  { x: 176, y: 96, n: '58', c: 'var(--brand-accent)' },
  { x: 146, y: 162, n: '32', c: 'var(--brand-primary)' },
] as const

/**
 * Héroe: una tómbola que gira y suelta una bola con el número ganador. Corre sola más de 5 s, así
 * que lleva pausa (WCAG 2.2.2) y arranca quieta si el sistema pide menos movimiento.
 */
export function TombolaIlustrada() {
  const [pausada, setPausada] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [ganadora, setGanadora] = useState(0)
  useEffect(() => {
    if (pausada) return
    const id = window.setInterval(() => setGanadora((n) => (n + 1) % BOLAS.length), 3200)
    return () => window.clearInterval(id)
  }, [pausada])
  const bola = BOLAS[ganadora]

  return (
    <figure className="relative mx-auto w-full max-w-md">
      <svg viewBox="0 0 320 300" role="img" aria-labelledby="tombola-titulo" className="w-full">
        <title id="tombola-titulo">Una tómbola girando que suelta la bola ganadora</title>
        {/* Base y soporte */}
        <rect
          x="70"
          y="256"
          width="180"
          height="16"
          rx="8"
          className="fill-slate-300 dark:fill-slate-700"
        />
        <path
          d="M110 256 L136 206 M210 256 L184 206"
          strokeWidth="10"
          strokeLinecap="round"
          className="stroke-slate-400 dark:stroke-slate-600"
        />
        {/* El bombo: un hexágono con las bolas adentro, que gira */}
        <g
          className={pausada ? '' : 'motion-safe:animate-[spin_6s_linear_infinite]'}
          style={{ transformOrigin: '136px 128px', transformBox: 'view-box' }}
        >
          <polygon
            points="136,40 212,84 212,172 136,216 60,172 60,84"
            fill="none"
            strokeWidth="6"
            strokeLinejoin="round"
            style={{ stroke: 'var(--brand-primary)' }}
          />
          <polygon
            points="136,40 212,84 212,172 136,216 60,172 60,84"
            style={{ fill: 'var(--brand-primary)', opacity: 0.08 }}
          />
          {BOLAS.map((b, i) => (
            <g key={b.n} opacity={i === ganadora ? 0.25 : 1}>
              <circle cx={b.x - 22} cy={b.y} r="13" style={{ fill: b.c }} />
              <text
                x={b.x - 22}
                y={b.y + 4}
                textAnchor="middle"
                className="fill-white text-[10px] font-bold"
              >
                {b.n}
              </text>
            </g>
          ))}
        </g>
        {/* Manivela */}
        <circle cx="136" cy="128" r="7" className="fill-slate-500" />
        {/* El tubo de salida y la bola ganadora */}
        <path
          d="M212 172 Q248 196 262 236"
          fill="none"
          strokeWidth="14"
          strokeLinecap="round"
          className="stroke-slate-200 dark:stroke-slate-700"
        />
        <g
          key={ganadora}
          className={pausada ? undefined : 'motion-safe:animate-[bola-sale_0.9s_ease-out]'}
        >
          <circle cx="264" cy="236" r="22" style={{ fill: bola.c }} />
          <text x="264" y="243" textAnchor="middle" className="fill-white text-[18px] font-black">
            {bola.n}
          </text>
        </g>
      </svg>
      <button
        type="button"
        aria-pressed={pausada}
        aria-label={pausada ? 'Animar tómbola' : 'Pausar animación de la tómbola'}
        onClick={() => setPausada((v) => !v)}
        className="absolute right-2 top-2 inline-flex items-center rounded-md bg-background/85 px-2.5 py-1 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        {pausada ? 'Animar' : 'Pausar'}
      </button>
    </figure>
  )
}

/** Un teléfono dibujado, con lo que se le pase adentro como pantalla. */
function Telefono({ children, titulo }: { children: React.ReactNode; titulo: string }) {
  return (
    <svg
      viewBox="0 0 180 320"
      role="img"
      aria-label={titulo}
      className="h-auto w-full max-w-[180px]"
    >
      <rect
        x="4"
        y="4"
        width="172"
        height="312"
        rx="26"
        className="fill-slate-900 dark:fill-slate-950"
      />
      <rect
        x="14"
        y="16"
        width="152"
        height="288"
        rx="18"
        className="fill-white dark:fill-slate-900"
      />
      <rect
        x="66"
        y="22"
        width="48"
        height="7"
        rx="3.5"
        className="fill-slate-900 dark:fill-slate-950"
      />
      {children}
    </svg>
  )
}

/** El presentador sortea desde su teléfono. */
export function MovilSortea() {
  return (
    <Telefono titulo="Un teléfono con el botón Sortear del control remoto">
      <text x="90" y="58" textAnchor="middle" className="fill-slate-500 text-[9px] font-semibold">
        Ronda final · quedan 3
      </text>
      <rect
        x="30"
        y="70"
        width="120"
        height="70"
        rx="10"
        style={{ fill: 'var(--brand-primary)', opacity: 0.1 }}
      />
      <text
        x="90"
        y="100"
        textAnchor="middle"
        className="fill-slate-800 text-[11px] font-bold dark:fill-slate-100"
      >
        Viaje para dos
      </text>
      <text x="90" y="118" textAnchor="middle" className="fill-slate-500 text-[9px]">
        RD$ 85,000
      </text>
      <circle cx="90" cy="200" r="44" style={{ fill: 'var(--brand-primary)' }} />
      <text x="90" y="205" textAnchor="middle" className="fill-white text-[14px] font-black">
        Sortear
      </text>
      <rect
        x="30"
        y="262"
        width="120"
        height="22"
        rx="11"
        className="fill-slate-100 dark:fill-slate-800"
      />
      <text
        x="90"
        y="277"
        textAnchor="middle"
        className="fill-slate-600 text-[9px] font-semibold dark:fill-slate-300"
      >
        Siguiente premio
      </text>
    </Telefono>
  )
}

/** La puerta lee el QR del gafete. */
export function MovilPuerta() {
  const celdas = [
    [0, 0],
    [1, 0],
    [2, 0],
    [4, 0],
    [6, 0],
    [7, 0],
    [8, 0],
    [0, 1],
    [2, 1],
    [3, 1],
    [6, 1],
    [8, 1],
    [0, 2],
    [1, 2],
    [2, 2],
    [4, 2],
    [5, 2],
    [6, 2],
    [7, 2],
    [8, 2],
    [3, 3],
    [5, 3],
    [7, 3],
    [0, 4],
    [2, 4],
    [3, 4],
    [4, 4],
    [6, 4],
    [8, 4],
    [1, 5],
    [4, 5],
    [5, 5],
    [7, 5],
    [0, 6],
    [1, 6],
    [2, 6],
    [5, 6],
    [6, 6],
    [8, 6],
    [0, 7],
    [2, 7],
    [3, 7],
    [4, 7],
    [7, 7],
    [0, 8],
    [1, 8],
    [2, 8],
    [4, 8],
    [6, 8],
    [7, 8],
    [8, 8],
  ]
  return (
    <Telefono titulo="Un teléfono leyendo el código QR de un gafete en la puerta">
      <text x="90" y="56" textAnchor="middle" className="fill-slate-500 text-[9px] font-semibold">
        Puerta norte
      </text>
      <rect
        x="40"
        y="70"
        width="100"
        height="100"
        rx="8"
        className="fill-slate-100 dark:fill-slate-800"
      />
      {celdas.map(([x, y]) => (
        <rect
          key={`${x}-${y}`}
          x={50 + x * 9}
          y={80 + y * 9}
          width="8"
          height="8"
          className="fill-slate-800 dark:fill-slate-200"
        />
      ))}
      <path
        d="M36 76 V66 H46 M134 66 H144 V76 M144 164 V174 H134 M46 174 H36 V164"
        fill="none"
        strokeWidth="3"
        style={{ stroke: 'var(--brand-accent)' }}
      />
      <rect
        x="26"
        y="196"
        width="128"
        height="56"
        rx="10"
        className="fill-emerald-50 dark:fill-emerald-950"
      />
      <circle cx="46" cy="224" r="10" className="fill-emerald-500" />
      <path
        d="M41 224 l4 4 l7 -8"
        fill="none"
        stroke="white"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <text x="64" y="220" className="fill-emerald-900 text-[10px] font-bold dark:fill-emerald-200">
        Entró
      </text>
      <text x="64" y="234" className="fill-emerald-800 text-[8px] dark:fill-emerald-300">
        19:05 · ID ••••4821
      </text>
    </Telefono>
  )
}

/** Miniaturas de los formatos de pantalla: dibujos simples, uno por formato. */
export function MiniaturaFormato({ formato }: { formato: string }) {
  const base = 'h-full w-full'
  const p = 'var(--brand-primary)'
  const a = 'var(--brand-accent)'
  switch (formato) {
    case 'ruleta':
      return (
        <svg viewBox="0 0 120 80" className={base} aria-hidden>
          <circle cx="60" cy="40" r="30" style={{ fill: p, opacity: 0.15 }} />
          {[0, 45, 90, 135].map((g) => (
            <line
              key={g}
              x1="60"
              y1="40"
              x2={60 + 30 * Math.cos((g * Math.PI) / 180)}
              y2={40 + 30 * Math.sin((g * Math.PI) / 180)}
              style={{ stroke: p }}
              strokeWidth="2"
            />
          ))}
          <circle cx="60" cy="40" r="30" fill="none" style={{ stroke: p }} strokeWidth="3" />
          <path d="M60 4 l5 9 h-10z" style={{ fill: a }} />
        </svg>
      )
    case 'nombres':
      return (
        <svg viewBox="0 0 120 80" className={base} aria-hidden>
          {[16, 30, 44, 58].map((y, i) => (
            <rect
              key={y}
              x={i === 1 ? 20 : 30}
              y={y}
              width={i === 1 ? 80 : 60}
              height="8"
              rx="4"
              style={{ fill: i === 1 ? p : '#cbd5e1' }}
            />
          ))}
        </svg>
      )
    case 'tablero':
      return (
        <svg viewBox="0 0 120 80" className={base} aria-hidden>
          <rect x="8" y="12" width="34" height="56" rx="4" style={{ fill: p, opacity: 0.15 }} />
          {[14, 26, 38, 50, 62].map((y) => (
            <rect key={y} x="50" y={y} width="62" height="7" rx="3" className="fill-slate-300" />
          ))}
        </svg>
      )
    case 'libreta':
      return (
        <svg viewBox="0 0 120 80" className={base} aria-hidden>
          <rect
            x="10"
            y="10"
            width="48"
            height="60"
            rx="3"
            className="fill-amber-50"
            stroke="#e2c9a0"
          />
          <rect
            x="62"
            y="10"
            width="48"
            height="60"
            rx="3"
            className="fill-amber-50"
            stroke="#e2c9a0"
          />
          {[22, 32, 42, 52].map((y) => (
            <g key={y}>
              <line x1="16" y1={y} x2="52" y2={y} stroke="#b9a27a" />
              <line x1="68" y1={y} x2="104" y2={y} stroke="#b9a27a" />
            </g>
          ))}
        </svg>
      )
    case 'bombo':
      return (
        <svg viewBox="0 0 120 80" className={base} aria-hidden>
          <circle cx="50" cy="38" r="26" fill="none" style={{ stroke: p }} strokeWidth="3" />
          {[
            [40, 32],
            [56, 28],
            [48, 46],
            [62, 44],
          ].map(([x, y]) => (
            <circle key={`${x}`} cx={x} cy={y} r="5" style={{ fill: a }} />
          ))}
          <circle cx="96" cy="62" r="9" style={{ fill: p }} />
        </svg>
      )
    case 'rodillos':
      return (
        <svg viewBox="0 0 120 80" className={base} aria-hidden>
          {[0, 1, 2, 3].map((i) => (
            <g key={i}>
              <rect
                x={14 + i * 24}
                y="14"
                width="20"
                height="52"
                rx="4"
                className="fill-slate-100"
                stroke="#cbd5e1"
              />
              <text
                x={24 + i * 24}
                y="46"
                textAnchor="middle"
                className="text-[16px] font-black"
                style={{ fill: p }}
              >
                {['4', '8', '2', '1'][i]}
              </text>
            </g>
          ))}
        </svg>
      )
    case 'cartas':
      return (
        <svg viewBox="0 0 120 80" className={base} aria-hidden>
          {[0, 1, 2].map((i) => (
            <rect
              key={i}
              x={22 + i * 26}
              y={16 + (i === 1 ? -4 : 0)}
              width="22"
              height="34"
              rx="3"
              style={{ fill: i === 1 ? a : p, opacity: i === 1 ? 1 : 0.25 }}
              transform={`rotate(${(i - 1) * 8} ${33 + i * 26} 40)`}
            />
          ))}
        </svg>
      )
    case 'letrero':
      return (
        <svg viewBox="0 0 120 80" className={base} aria-hidden>
          {Array.from({ length: 6 }, (_, i) => (
            <g key={i}>
              <rect
                x={8 + i * 18}
                y="26"
                width="16"
                height="26"
                rx="2"
                className="fill-slate-800"
              />
              <line x1={8 + i * 18} y1="39" x2={24 + i * 18} y2="39" className="stroke-slate-600" />
              <text
                x={16 + i * 18}
                y="44"
                textAnchor="middle"
                className="fill-amber-300 text-[13px] font-bold"
              >
                {'SORTEO'[i]}
              </text>
            </g>
          ))}
        </svg>
      )
    case 'sobre':
      return (
        <svg viewBox="0 0 120 80" className={base} aria-hidden>
          <rect x="22" y="26" width="76" height="44" rx="4" className="fill-amber-300" />
          <path d="M22 26 L60 52 L98 26" fill="none" stroke="#b7791f" strokeWidth="2" />
          <rect
            x="34"
            y="8"
            width="52"
            height="30"
            rx="3"
            className="fill-white"
            stroke="#e5e7eb"
          />
          <rect x="42" y="18" width="36" height="5" rx="2" style={{ fill: p }} />
        </svg>
      )
    default:
      return (
        <svg viewBox="0 0 120 80" className={base} aria-hidden>
          {Array.from({ length: 24 }, (_, i) => (
            <rect
              key={i}
              x={10 + (i % 8) * 13}
              y={12 + Math.floor(i / 8) * 20}
              width="11"
              height="16"
              rx="2"
              style={{ fill: i === 13 ? a : '#cbd5e1', opacity: i === 13 ? 1 : 0.5 }}
            />
          ))}
        </svg>
      )
  }
}
