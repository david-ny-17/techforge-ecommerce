import {
  CalendarClock,
  Check,
  Flame,
  Loader2,
  Pause,
  Pencil,
  Plus,
  Search,
  TimerOff,
  Trash2,
} from "lucide-react"
import { useEffect, useState } from "react"

import Badge from "@/components/admin/Badge"
import ConfirmModal from "@/components/admin/ConfirmModal"
import GlassCard from "@/components/admin/GlassCard"
import KpiCard from "@/components/admin/KpiCard"
import Pagination from "@/components/admin/Pagination"
import PromotionFormModal from "@/components/admin/PromotionFormModal"
import { formatDateTime } from "@/lib/admin-format"
import { BTN_GHOST, BTN_PRIMARY, INPUT_CLASS, SELECT_CLASS } from "@/lib/admin-styles"
import { parseApiError } from "@/lib/errors"
import { useCountdown } from "@/lib/use-countdown"
import { useDebouncedValue } from "@/lib/use-debounce"
import { usePageTitle } from "@/lib/use-page-title"
import { usePolling } from "@/lib/use-polling"
import {
  deleteAdminPromotion,
  getAdminPromotions,
  getAdminPromotionSummary,
  updateAdminPromotion,
} from "@/services/admin-api"
import { getCategories } from "@/services/api"
import type { AdminPromotion, Category, PromotionStatus } from "@/types"

const PAGE_SIZE = 12 // igual que el backend (AdminPagination)
const POLL_MS = 10_000
const MAX_SCOPE_CHIPS = 3

const STATUS: Record<
  PromotionStatus,
  { label: string; tone: "success" | "purple" | "neutral" | "warning" }
> = {
  active: { label: "Vigente", tone: "success" },
  scheduled: { label: "Programada", tone: "purple" },
  expired: { label: "Vencida", tone: "neutral" },
  paused: { label: "Pausada", tone: "warning" },
}

const STATUS_FILTERS: { value: string; label: string }[] = [
  { value: "", label: "Todas" },
  { value: "active", label: "Vigentes" },
  { value: "scheduled", label: "Programadas" },
  { value: "expired", label: "Vencidas" },
  { value: "paused", label: "Pausadas" },
]

const ORDERINGS = [
  { value: "-starts_at", label: "Más recientes" },
  { value: "ends_at", label: "Terminan primero" },
  { value: "-discount_percent", label: "Mayor descuento" },
  { value: "name", label: "Nombre (A-Z)" },
]

// "2 d 3 h", "5 h 12 min" o "12 min"
function formatSpan(parts: { days: number; hours: number; minutes: number }): string {
  if (parts.days > 0) return `${parts.days} d ${parts.hours} h`
  if (parts.hours > 0) return `${parts.hours} h ${parts.minutes} min`
  return `${Math.max(1, parts.minutes)} min`
}

interface PromotionCardProps {
  promo: AdminPromotion
  busy: boolean
  onToggle: () => void
  onEdit: () => void
  onDelete: () => void
}

function PromotionCard({ promo, busy, onToggle, onEdit, onDelete }: PromotionCardProps) {
  const toEnd = useCountdown(promo.ends_at)
  const toStart = useCountdown(promo.starts_at)
  const status = STATUS[promo.status]

  // Cuánto de la oferta ya transcurrió (0 antes de empezar, 1 al terminar)
  const span = Date.parse(promo.ends_at) - Date.parse(promo.starts_at)
  const elapsed = span > 0 ? Math.min(1, Math.max(0, 1 - toEnd.totalMs / span)) : 0

  let caption: string
  if (promo.status === "active") {
    caption = toEnd.expired ? "Terminando..." : `Termina en ${formatSpan(toEnd)}`
  } else if (promo.status === "scheduled") {
    caption = `Empieza en ${formatSpan(toStart)}`
  } else if (promo.status === "paused") {
    caption = "En pausa: no se aplica ningún descuento."
  } else {
    caption = "Esta oferta ya terminó."
  }

  const dimmed = promo.status === "expired" || promo.status === "paused"
  const names = promo.categories.map((category) => category.name)
  const extraNames = Math.max(0, names.length - MAX_SCOPE_CHIPS)
  const noScope = names.length === 0 && promo.products.length === 0

  return (
    <GlassCard
      className={`relative flex flex-col overflow-hidden p-5 ${
        promo.status === "active" ? "border-purple-500/40 shadow-[0_0_32px_rgb(139_47_232/0.2)]" : ""
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "radial-gradient(90% 120% at 0% 0%, rgb(139 47 232 / 0.16), transparent 55%)",
        }}
      />

      <div className={`relative flex flex-1 flex-col gap-4 ${dimmed ? "opacity-75" : ""}`}>
        <div className="flex items-start justify-between gap-3">
          <Badge tone={status.tone}>{status.label}</Badge>
          <button
            type="button"
            role="switch"
            aria-checked={promo.is_active}
            aria-label={promo.is_active ? `Pausar ${promo.name}` : `Activar ${promo.name}`}
            title={
              promo.status === "expired"
                ? "Ya terminó: edita las fechas para volver a usarla"
                : promo.is_active
                  ? "Pausar"
                  : "Activar"
            }
            disabled={busy || promo.status === "expired"}
            onClick={onToggle}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
              promo.is_active
                ? "border-purple-400/60 bg-purple-600"
                : "border-white/10 bg-zinc-800"
            }`}
          >
            <span
              className={`absolute left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                promo.is_active ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>

        <div className="flex items-center gap-4">
          <span className="text-metal shrink-0 text-5xl font-black leading-none">
            -{promo.discount_percent}%
          </span>
          <div className="min-w-0">
            <h3 className="truncate text-lg font-bold text-gray-100">{promo.name}</h3>
            {promo.description && (
              <p className="mt-0.5 line-clamp-2 text-sm text-zinc-400">{promo.description}</p>
            )}
          </div>
        </div>

        {/* Línea de tiempo de la oferta */}
        <div>
          <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full"
              style={{
                width: `${elapsed * 100}%`,
                backgroundImage: "linear-gradient(90deg, #6d28d9, #a966ff, #c9a8ff)",
              }}
            />
          </div>
          <div className="mt-2 flex justify-between gap-3 text-[11px] text-zinc-500">
            <span>{formatDateTime(promo.starts_at)}</span>
            <span className="text-right">{formatDateTime(promo.ends_at)}</span>
          </div>
          <p className="mt-1 text-xs font-medium text-purple-200">{caption}</p>
        </div>

        {/* Alcance */}
        <div className="flex flex-wrap gap-1.5">
          {names.slice(0, MAX_SCOPE_CHIPS).map((name) => (
            <span
              key={name}
              className="rounded-full border border-purple-400/30 bg-purple-500/10 px-2.5 py-1 text-xs text-purple-200"
            >
              {name}
            </span>
          ))}
          {extraNames > 0 && (
            <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-zinc-300">
              +{extraNames} más
            </span>
          )}
          {promo.products.length > 0 && (
            <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-zinc-300">
              {promo.products.length}{" "}
              {promo.products.length === 1 ? "producto suelto" : "productos sueltos"}
            </span>
          )}
          {noScope && (
            <span className="text-xs text-amber-300">
              Sin categorías ni productos: no afecta ningún precio.
            </span>
          )}
        </div>
      </div>

      <div className="relative mt-4 flex justify-end gap-1 border-t border-white/10 pt-3">
        <button
          type="button"
          aria-label={`Editar ${promo.name}`}
          title="Editar"
          onClick={onEdit}
          className="rounded-lg p-2 text-zinc-400 transition-colors hover:bg-white/5 hover:text-purple-300"
        >
          <Pencil className="h-4 w-4" />
        </button>
        <button
          type="button"
          aria-label={`Eliminar ${promo.name}`}
          title="Eliminar"
          onClick={onDelete}
          className="rounded-lg p-2 text-zinc-400 transition-colors hover:bg-white/5 hover:text-red-300"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </GlassCard>
  )
}

export default function AdminPromotions() {

  usePageTitle("Admin · Promociones")

  const [search, setSearch] = useState("")
  const [status, setStatus] = useState("")
  const [ordering, setOrdering] = useState("-starts_at")
  const [page, setPage] = useState(1)

  const [categories, setCategories] = useState<Category[]>([])
  const [editing, setEditing] = useState<AdminPromotion | "new" | null>(null)
  const [deleting, setDeleting] = useState<AdminPromotion | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [togglingId, setTogglingId] = useState<number | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const debouncedSearch = useDebouncedValue(search.trim(), 300)
  const query = { page, search: debouncedSearch, status, ordering }
  const { data, error, loading, refresh } = usePolling(
    () => getAdminPromotions(query),
    POLL_MS,
    JSON.stringify(query)
  )
  const { data: summary, refresh: refreshSummary } = usePolling(
    () => getAdminPromotionSummary(),
    POLL_MS,
    "promotion-summary"
  )

  // Las categorías se cargan una sola vez (para el formulario)
  useEffect(() => {
    let cancelled = false
    getCategories()
      .then((result) => {
        if (!cancelled) setCategories(result)
      })
      .catch(() => {
        // Sin categorías el formulario no ofrece categorías; la lista sigue funcionando
      })
    return () => {
      cancelled = true
    }
  }, [])

  // El aviso de "guardado" se oculta solo
  useEffect(() => {
    if (!notice) return
    const id = window.setTimeout(() => setNotice(null), 4000)
    return () => window.clearTimeout(id)
  }, [notice])

  const refreshAll = () => {
    refresh()
    refreshSummary()
  }

  const handleSaved = (message: string) => {
    setEditing(null)
    setActionError(null)
    setNotice(message)
    refreshAll()
  }

  // Pausar o activar desde la tarjeta (solo cambia is_active)
  const handleToggle = async (promo: AdminPromotion) => {
    setTogglingId(promo.id)
    setActionError(null)
    try {
      await updateAdminPromotion(promo.id, { is_active: !promo.is_active })
      setNotice(promo.is_active ? "Promoción pausada." : "Promoción activada.")
      refreshAll()
    } catch (err) {
      setActionError(parseApiError(err, "No se pudo cambiar el estado de la promoción.").message)
    } finally {
      setTogglingId(null)
    }
  }

  const handleDelete = async () => {
    if (!deleting) return
    setDeleteBusy(true)
    setDeleteError(null)
    try {
      await deleteAdminPromotion(deleting.id)
      // Si era la última de la página, se retrocede una
      if (data && data.results.length === 1 && page > 1) setPage(page - 1)
      setNotice("Promoción eliminada.")
      setDeleting(null)
      refreshAll()
    } catch (err) {
      setDeleteError(parseApiError(err, "No se pudo eliminar la promoción.").message)
    } finally {
      setDeleteBusy(false)
    }
  }

  const rows = data?.results ?? []
  const count = (value: number | undefined) => (summary ? String(value ?? 0) : "—")

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">
            <span className="text-metal">Promociones</span>
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            {data ? `${data.count} promociones` : "Cargando..."} · descuentos por porcentaje sobre
            categorías o productos. El precio de lista nunca se modifica.
          </p>
        </div>
        <button type="button" onClick={() => setEditing("new")} className={BTN_PRIMARY}>
          <Plus className="h-4 w-4" />
          Nueva promoción
        </button>
      </header>

      {notice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300"
        >
          <Check className="h-4 w-4 shrink-0" />
          {notice}
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-red-900/60 bg-red-950/30 p-4 text-sm text-red-300"
        >
          {actionError}
        </div>
      )}

      {/* Resumen por estado */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard label="Vigentes" value={count(summary?.active)} hint="Aplicando descuento" icon={Flame} />
        <KpiCard
          label="Programadas"
          value={count(summary?.scheduled)}
          hint="Empiezan más adelante"
          icon={CalendarClock}
        />
        <KpiCard label="Pausadas" value={count(summary?.paused)} hint="Desactivadas a mano" icon={Pause} />
        <KpiCard label="Vencidas" value={count(summary?.expired)} hint="Ya terminaron" icon={TimerOff} />
      </div>

      {/* Filtros */}
      <GlassCard className="space-y-4 p-4">
        <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              aria-label="Buscar promociones"
              placeholder="Buscar por nombre o descripción..."
              className={`${INPUT_CLASS} pl-9`}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
            />
          </div>

          <select
            aria-label="Ordenar por"
            className={SELECT_CLASS}
            value={ordering}
            onChange={(e) => {
              setOrdering(e.target.value)
              setPage(1)
            }}
          >
            {ORDERINGS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por estado">
          {STATUS_FILTERS.map((item) => {
            const active = status === item.value
            return (
              <button
                key={item.value}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setStatus(item.value)
                  setPage(1)
                }}
                className={`rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
                  active
                    ? "border-purple-400/60 bg-purple-500/25 text-purple-100"
                    : "border-white/10 bg-white/[0.04] text-zinc-400 hover:border-purple-500/40 hover:text-purple-200"
                }`}
              >
                {item.label}
              </button>
            )
          })}
        </div>
      </GlassCard>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-900/60 bg-red-950/30 p-4 text-sm text-red-300"
        >
          <span>No se pudo cargar la lista. Se reintenta solo.</span>
          {page > 1 && (
            <button type="button" onClick={() => setPage(1)} className={BTN_GHOST}>
              Volver a la página 1
            </button>
          )}
        </div>
      )}

      {loading && !data && (
        <div className="flex justify-center py-16">
          <Loader2 className="h-7 w-7 animate-spin text-purple-500" />
        </div>
      )}

      {data && rows.length === 0 && (
        <GlassCard className="flex flex-col items-center gap-4 px-6 py-14 text-center">
          <Flame className="h-10 w-10 text-zinc-600" />
          <p className="text-zinc-400">
            {search || status
              ? "No hay promociones con esos filtros."
              : "Todavía no hay promociones. Crea la primera para lanzar una oferta."}
          </p>
          {!search && !status && (
            <button type="button" onClick={() => setEditing("new")} className={BTN_PRIMARY}>
              <Plus className="h-4 w-4" />
              Nueva promoción
            </button>
          )}
        </GlassCard>
      )}

      {rows.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {rows.map((promo) => (
            <PromotionCard
              key={promo.id}
              promo={promo}
              busy={togglingId === promo.id}
              onToggle={() => void handleToggle(promo)}
              onEdit={() => setEditing(promo)}
              onDelete={() => {
                setDeleteError(null)
                setDeleting(promo)
              }}
            />
          ))}
        </div>
      )}

      {data && data.count > 0 && (
        <GlassCard>
          <Pagination page={page} count={data.count} pageSize={PAGE_SIZE} onChange={setPage} />
        </GlassCard>
      )}

      {editing !== null && (
        <PromotionFormModal
          key={editing === "new" ? "new" : editing.id}
          promotion={editing === "new" ? null : editing}
          categories={categories}
          onClose={() => setEditing(null)}
          onSaved={handleSaved}
        />
      )}

      {deleting && (
        <ConfirmModal
          danger
          title="Eliminar promoción"
          message={`Se eliminará «${deleting.name}». Los productos vuelven a su precio de lista y los pedidos anteriores no cambian. Si solo quieres detenerla un tiempo, usa el interruptor de pausa. Esta acción no se puede deshacer.`}
          confirmLabel="Eliminar"
          busy={deleteBusy}
          error={deleteError}
          onConfirm={() => void handleDelete()}
          onCancel={() => setDeleting(null)}
        />
      )}
    </div>
  )
}