import { QrCodeCanvas } from '@/features/ruleta-stand/QrCodeCanvas'
import type { DatosPantallaPropia } from './registro'

/**
 * Ejemplo de pantalla a la medida: fondo oscuro liso, una sola idea por fase y tipografía grande.
 * Sirve de plantilla para las que se diseñen para una empresa; no usa la ruleta, así que en
 * «girando» muestra los nombres pasando de forma sencilla.
 */
export function Minimalista({ datos }: { datos: DatosPantallaPropia }) {
  const { fase, premio, ganador, cifras, registro, visible, texto } = datos
  return (
    <div className="fixed inset-0 flex select-none flex-col items-center justify-center gap-[4vmin] overflow-hidden bg-brand-night p-[5vmin] text-center text-white">
      {visible('logo') && datos.logoOscuroUrl && (
        <img
          src={datos.logoOscuroUrl}
          alt={datos.empresa}
          className="absolute left-[4vmin] top-[4vmin] h-[8vmin] w-auto object-contain"
        />
      )}
      {visible('enVivo') && (
        <p className="absolute right-[4vmin] top-[4vmin] text-[2.2vmin] font-bold text-brand-accent">
          En vivo
        </p>
      )}

      {fase === 'espera' && (
        <>
          {visible('nombreEvento') && datos.evento && (
            <p className="text-[3vmin] font-bold text-brand-accent">{datos.evento}</p>
          )}
          <h1 className="max-w-[85vw] text-balance text-[9vmin] font-black leading-none">
            {texto('espera')}
          </h1>
          {visible('cifras') && cifras.length > 0 && (
            <dl className="flex gap-[8vmin]">
              {cifras.map((c) => (
                <div key={c.etiqueta} className="flex flex-col-reverse">
                  <dt className="text-[2.4vmin] text-white/70">{c.etiqueta}</dt>
                  <dd className="text-[8vmin] font-black tabular-nums">{c.valor}</dd>
                </div>
              ))}
            </dl>
          )}
          {visible('qrRegistro') && registro && (
            <div className="flex items-center gap-[3vmin] rounded-[3vmin] bg-white p-[2vmin] text-brand-deep">
              <QrCodeCanvas value={registro.url} size={180} ariaLabel="QR para participar" />
              <p className="text-[3.5vmin] font-black">Escanea y participa</p>
            </div>
          )}
        </>
      )}

      {fase === 'premio' && premio && (
        <h1 className="max-w-[85vw] text-balance text-[10vmin] font-black leading-none">
          {premio.nombre}
        </h1>
      )}

      {fase === 'girando' && (
        <p className="text-[6vmin] font-black text-brand-accent">Sorteando…</p>
      )}

      {fase === 'ganador' && ganador && (
        <>
          {visible('ronda') && datos.ronda && (
            <p className="text-[3vmin] font-bold text-brand-accent">{datos.ronda}</p>
          )}
          <p className="text-[3.5vmin] font-bold">{texto('ganador')}</p>
          <h2 className="max-w-[88vw] text-balance text-[11vmin] font-black leading-none [overflow-wrap:anywhere]">
            {ganador.nombre}
          </h2>
          {visible('detalleGanador') && ganador.detalle && (
            <p className="text-[3.5vmin] text-white/80">{ganador.detalle}</p>
          )}
          {visible('boletos') && (ganador.identificador || ganador.boletos) && (
            <p className="font-mono text-[2.8vmin] tabular-nums text-white/70">
              {[ganador.identificador, ganador.boletos].filter(Boolean).join(' · ')}
            </p>
          )}
          {premio && <p className="text-[4vmin] font-black">{premio.nombre}</p>}
          {visible('presencia') && ganador.presente && (
            <p className="rounded-full bg-emerald-600 px-[3vmin] py-[1.2vmin] text-[2.6vmin] font-bold">
              Presente en la sala
            </p>
          )}
        </>
      )}
    </div>
  )
}
