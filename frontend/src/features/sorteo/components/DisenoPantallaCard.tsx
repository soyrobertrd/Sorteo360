import { useRef } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Palette, Trash2, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/api'
import type { AccountAsset, RaffleResponse } from '@/api/types'
import { Card } from '@/components/ui/Card'
import { ErrorNote } from '@/components/ui/Feedback'
import { Field } from '@/components/ui/Field'
import type { RaffleChanges } from '../raffleRequest'
import {
  conDiseno,
  disenoDe,
  FORMATOS,
  MARCOS_INCLUIDOS,
  TIPOGRAFIAS_INCLUIDAS,
  useTipografia,
  type ArchivoDiseno,
  type DisenoPantalla,
} from '../diseno'
import { ajustesPorDefecto, LETRAS_VERDE } from '../tablero'

const SELECT =
  'w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'

const assetsKey = ['account-assets'] as const

const comoArchivo = (a: AccountAsset): ArchivoDiseno => ({ id: a.id, nombre: a.name, url: a.url })

/**
 * El diseño de la pantalla del sorteo, guardado en él: formato, tipografía, marco, colores y
 * adornos. Las tipografías y los marcos salen de la biblioteca de la cuenta (se suben aquí una vez
 * y los usan todos sus sorteos) o de los incluidos.
 */
export function DisenoPantallaCard({
  sorteo,
  canEdit,
  title,
  onSave,
}: {
  sorteo: Pick<RaffleResponse, 'displaySettings' | 'visualStyle'>
  canEdit: boolean
  title?: string
  onSave: (changes: RaffleChanges) => void
}) {
  const queryClient = useQueryClient()
  const diseno = disenoDe(sorteo)
  const tablero = { ...ajustesPorDefecto(), ...diseno.tablero }
  const { data: biblioteca } = useQuery({
    queryKey: assetsKey,
    queryFn: () => api.listAccountAssets(),
  })
  const tipografias = [
    ...TIPOGRAFIAS_INCLUIDAS,
    ...(biblioteca ?? []).filter((a) => a.kind === 'font').map(comoArchivo),
  ]
  const marcos = [
    ...MARCOS_INCLUIDOS,
    ...(biblioteca ?? []).filter((a) => a.kind === 'frame').map(comoArchivo),
  ]
  const guardar = (cambio: DisenoPantalla) => onSave({ displaySettings: conDiseno(sorteo, cambio) })

  const subir = useMutation({
    mutationFn: ({ kind, file }: { kind: AccountAsset['kind']; file: File }) =>
      api.uploadAccountAsset(kind, file.name.replace(/\.[^.]+$/, ''), file),
    onSuccess: (asset) => {
      void queryClient.invalidateQueries({ queryKey: assetsKey })
      toast.success(asset.kind === 'font' ? 'Tipografía agregada.' : 'Marco agregado.')
      guardar(
        asset.kind === 'font' ? { tipografia: comoArchivo(asset) } : { marco: comoArchivo(asset) },
      )
    },
  })
  const quitar = useMutation({
    mutationFn: (id: string) => api.deleteAccountAsset(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: assetsKey }),
  })

  const tipografiaId = diseno.tipografia?.id ?? ''
  const marcoId = diseno.marco?.id ?? MARCOS_INCLUIDOS[0].id
  const familia = useTipografia(diseno.tipografia)

  return (
    <Card className="space-y-4 border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-card">
      <div className="flex items-center gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
        <Palette className="h-5 w-5 text-brand" />
        <h3 className="text-base font-bold text-slate-900 dark:text-white">
          Diseño de la pantalla
        </h3>
      </div>
      <p className="text-xs text-slate-600 dark:text-slate-300">
        Se guarda en el sorteo: la consola de cualquier computadora y el proyector lo muestran
        igual.
      </p>

      <Field label="Formato">
        <select
          aria-label="Formato"
          className={SELECT}
          disabled={!canEdit}
          title={title}
          value={diseno.formato ?? (sorteo.visualStyle === 'roulette' ? 'roulette' : 'tablero')}
          onChange={(e) => {
            const formato = e.target.value as NonNullable<DisenoPantalla['formato']>
            // Ruleta y nombres pasando siguen siendo el estilo del servicio; el resto vive en el diseño.
            onSave({
              displaySettings: conDiseno(sorteo, { formato }),
              ...(formato === 'roulette' || formato === 'sequential_names'
                ? { visualStyle: formato }
                : {}),
            })
          }}
        >
          {FORMATOS.map((f) => (
            <option key={f.valor} value={f.valor}>
              {f.etiqueta}
            </option>
          ))}
        </select>
      </Field>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Tipografía de premios y ganadores">
          <div className="flex gap-2">
            <select
              aria-label="Tipografía"
              className={SELECT}
              disabled={!canEdit}
              value={tipografiaId}
              onChange={(e) =>
                guardar({ tipografia: tipografias.find((t) => t.id === e.target.value) ?? null })
              }
            >
              <option value="">La de siempre</option>
              {tipografias.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nombre}
                </option>
              ))}
            </select>
            <SubirArchivo
              etiqueta="Subir tipografía"
              accept=".woff2,.woff,.otf,.ttf"
              disabled={!canEdit || subir.isPending}
              onFile={(file) => subir.mutate({ kind: 'font', file })}
            />
          </div>
        </Field>
        <Field label="Marco">
          <div className="flex gap-2">
            <select
              aria-label="Marco"
              className={SELECT}
              disabled={!canEdit}
              value={tablero.marco ? marcoId : ''}
              onChange={(e) =>
                e.target.value === ''
                  ? guardar({ tablero: { marco: false } })
                  : guardar({
                      tablero: { marco: true },
                      marco:
                        e.target.value === MARCOS_INCLUIDOS[0].id
                          ? null
                          : (marcos.find((m) => m.id === e.target.value) ?? null),
                    })
              }
            >
              <option value="">Sin marco</option>
              {marcos.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nombre}
                </option>
              ))}
            </select>
            <SubirArchivo
              etiqueta="Subir marco"
              accept="image/png,image/webp,image/jpeg"
              disabled={!canEdit || subir.isPending}
              onFile={(file) => subir.mutate({ kind: 'frame', file })}
            />
          </div>
        </Field>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Field label="Color de las letras">
          <input
            type="color"
            aria-label="Color de las letras"
            disabled={!canEdit}
            value={tablero.colorLetras ?? LETRAS_VERDE}
            onChange={(e) => guardar({ tablero: { colorLetras: e.target.value } })}
            className="h-10 w-full cursor-pointer rounded-md border border-slate-300 dark:border-slate-700"
          />
        </Field>
        <Field label="Color del fondo">
          <input
            type="color"
            aria-label="Color del fondo"
            disabled={!canEdit}
            value={tablero.colorFondo}
            onChange={(e) => guardar({ tablero: { colorFondo: e.target.value } })}
            className="h-10 w-full cursor-pointer rounded-md border border-slate-300 dark:border-slate-700"
          />
        </Field>
        <Field label="Adornos">
          <select
            aria-label="Adornos"
            className={SELECT}
            disabled={!canEdit}
            value={tablero.navidad ? 'navidad' : 'ninguno'}
            onChange={(e) => guardar({ tablero: { navidad: e.target.value === 'navidad' } })}
          >
            <option value="ninguno">Ninguno</option>
            <option value="navidad">Navidad</option>
          </select>
        </Field>
      </div>

      <p
        className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-2xl font-black dark:border-slate-700"
        style={{
          color: tablero.colorLetras ?? LETRAS_VERDE,
          background: tablero.colorFondo,
          fontFamily: familia ? `"${familia}", sans-serif` : undefined,
        }}
      >
        ANA LUCÍA FERNÁNDEZ · RD$ 20,000
      </p>

      {(biblioteca ?? []).length > 0 && (
        <details className="text-xs">
          <summary className="cursor-pointer font-semibold text-slate-700 dark:text-slate-300">
            Biblioteca de la cuenta ({biblioteca?.length})
          </summary>
          <ul className="mt-2 divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            {biblioteca?.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-2 px-3 py-2">
                <span>
                  {a.name}{' '}
                  <span className="text-slate-500">
                    · {a.kind === 'font' ? 'tipografía' : 'marco'}
                  </span>
                </span>
                <button
                  type="button"
                  disabled={!canEdit || quitar.isPending}
                  onClick={() => quitar.mutate(a.id)}
                  className="inline-flex items-center gap-1 rounded px-2 py-1 text-rose-700 hover:bg-rose-50 disabled:opacity-50 dark:text-rose-400"
                  aria-label={`Quitar ${a.name} de la biblioteca`}
                >
                  <Trash2 className="h-3.5 w-3.5" /> Quitar
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
      {subir.error != null && <ErrorNote error={subir.error} />}
      {quitar.error != null && <ErrorNote error={quitar.error} />}
    </Card>
  )
}

function SubirArchivo({
  etiqueta,
  accept,
  disabled,
  onFile,
}: {
  etiqueta: string
  accept: string
  disabled: boolean
  onFile: (file: File) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <button
        type="button"
        disabled={disabled}
        onClick={() => input.current?.click()}
        aria-label={etiqueta}
        title={etiqueta}
        className="inline-flex shrink-0 items-center rounded-md border border-slate-300 px-3 text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200"
      >
        <Upload className="h-4 w-4" />
      </button>
      <input
        ref={input}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) onFile(file)
          // Permite volver a elegir el mismo archivo.
          e.target.value = ''
        }}
      />
    </>
  )
}
