import { type CSSProperties } from 'react'
import { useParams } from 'react-router-dom'
import { useBranding, useServerBranding } from '@/lib/branding'
import { FotoPremio } from './components/FotoPremio'
import { Suspense } from 'react'
import { moduloVisible, textoDePantalla, useTipografia } from './diseno'
import { pantallaPropiaDe, type DatosPantallaPropia } from './pantallasEmpresa/registro'
import { useCanalEnVivo } from './remoto'
import { etiquetaDeRonda, FONDO_BLANCO, LETRAS_VERDE } from './tablero'

/**
 * `/pantalla-premio/:eventId`: la segunda pantalla del salón. Muestra el premio en juego (foto,
 * nombre, patrocinador, ronda) y, al sortear, sus ganadores con los mismos datos que el tablero.
 * Sigue a la consola por el canal en vivo, así que puede estar en otra computadora o una TV.
 */
export function PantallaPremioPage() {
  const { eventId = '' } = useParams<{ eventId: string }>()
  useServerBranding(eventId)
  const branding = useBranding(eventId)
  const estado = useCanalEnVivo(eventId)
  const t = estado?.tablero
  const familia = useTipografia(t?.tipografia)
  const ve = (id: string) => moduloVisible(t, 'premio', id)
  const propia = pantallaPropiaDe(t?.pantallaPropia)?.Premio
  if (t && propia) {
    const datos: DatosPantallaPropia = {
      tipo: 'premio',
      fase: t.filas.length > 0 ? 'ganador' : 'premio',
      empresa: branding.companyName,
      logoUrl: branding.logoUrl ?? null,
      logoOscuroUrl: branding.logoDarkUrl ?? null,
      evento: null,
      premio: {
        nombre: t.premioNombre ?? '',
        imagen: t.premioImagen ?? null,
        patrocinador: t.premioPatrocinador ?? null,
      },
      ronda: t.ronda != null ? etiquetaDeRonda(t.ronda, t.rondaNombre) : null,
      ganador: null,
      cifras: [],
      registro: null,
      girando: null,
      tablero: t,
      visible: ve,
      texto: (id) => textoDePantalla(t, 'premio', id),
    }
    const Pantalla = propia
    return (
      <Suspense fallback={<div className="fixed inset-0 bg-brand-night" />}>
        <Pantalla datos={datos} />
      </Suspense>
    )
  }

  return (
    <div
      className={`fixed inset-0 flex select-none flex-col items-center justify-center overflow-hidden p-[4vmin] text-center ${t ? '' : 'bg-brand-night bg-[radial-gradient(90%_100%_at_50%_40%,var(--color-brand-deep),var(--color-brand-night))] text-white'}`}
      style={
        {
          // Esperando va con los colores de la marca; con premio, los del tablero.
          background: t && (t.colorFondo ?? FONDO_BLANCO),
          color: t && (t.colorLetras ?? LETRAS_VERDE),
          fontFamily: familia ? `"${familia}", sans-serif` : undefined,
        } as CSSProperties
      }
    >
      {ve('logo') && branding.logoUrl && (
        <img
          src={t ? branding.logoUrl : branding.logoDarkUrl}
          alt={branding.companyName}
          className="absolute left-[3vmin] top-[3vmin] h-[7vmin] w-auto object-contain"
        />
      )}
      {!t ? (
        <p className="text-[3vmin] opacity-80">{textoDePantalla(t, 'premio', 'espera')}</p>
      ) : (
        <>
          {ve('ronda') && t.ronda != null && (
            <p className="text-[3.2vmin] font-semibold opacity-80">
              {etiquetaDeRonda(t.ronda, t.rondaNombre)}
            </p>
          )}
          {ve('fotoPremio') && t.premioImagen && (
            <FotoPremio
              src={t.premioImagen}
              alt=""
              className="my-[2vmin] max-h-[38vh] max-w-[70vw] rounded-[2vmin] object-contain"
            />
          )}
          <h1 className="text-[7vmin] font-black leading-tight">{t.premioNombre}</h1>
          {ve('patrocinador') && t.premioPatrocinador && (
            <p className="mt-[1vmin] text-[2.6vmin] opacity-80">
              Cortesía de {t.premioPatrocinador}
            </p>
          )}
          {ve('avance') && (
            <p className="mt-[1.5vmin] text-[2.4vmin] opacity-70">
              {t.total - t.quedan} de {t.total} entregados
            </p>
          )}
          {ve('ganadores') && t.filas.length > 0 && (
            <ul
              aria-label="Ganadores"
              className={`mt-[3vmin] grid w-full max-w-[90vw] gap-[1.2vmin] ${t.filas.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}
            >
              {t.filas.map((f) => (
                <li key={f.id} className="rounded-[1.5vmin] bg-black/5 px-[2vmin] py-[1.2vmin]">
                  <span
                    className={`block font-black ${t.filas.length > 1 ? 'text-[3vmin]' : 'text-[6vmin]'}`}
                  >
                    {f.nombre}
                  </span>
                  <span className="block text-[2vmin] opacity-75">
                    {f.numero}
                    {f.detalle && ` · ${f.detalle}`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}
