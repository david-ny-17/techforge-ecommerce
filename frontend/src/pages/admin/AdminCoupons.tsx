import {
  Archive,
  BadgeCheck,
  Check,
  Copy,
  Loader2,
  Pencil,
  Plus,
  Search,
  Ticket,
  Trash2,
  Wallet,
} from "lucide-react"
import { useEffect, useState } from "react"

import Badge from "@/components/admin/Badge"
import ConfirmModal from "@/components/admin/ConfirmModal"
import CouponFormModal from "@/components/admin/CouponFormModal"
import GlassCard from "@/components/admin/GlassCard"
import KpiCard from "@/components/admin/KpiCard"
import Pagination from "@/components/admin/Pagination"
import { formatDateTime } from "@/lib/admin-format"
import { BTN_GHOST, BTN_PRIMARY, INPUT_CLASS, SELECT_CLASS } from "@/lib/admin-styles"
import { parseApiError } from "@/lib/errors"
import { formatPrice } from "@/lib/format"
import { useDebouncedValue } from "@/lib/use-debounce"
import { usePageTitle } from "@/lib/use-page-title"
import { usePolling } from "@/lib/use-polling"
import {
  deleteAdminCoupon,
  getAdminCoupons,
  getAdminCouponSummary,
  updateAdminCoupon,
} from "@/services/admin-api"
import type { AdminCoupon, CouponStatus } from "@/types"

const PAGE_SIZE = 12 // igual que el backend (AdminPagination)
const POLL_MS = 10_000

const STATUS: Record<
  CouponStatus,
  { label: string; tone: "success" | "purple" | "neutral" | "warning" | "danger" }
> = {
  active: { label: "Vigente", tone: "success" },
  scheduled: { label: "Programado", tone: "purple" },
  expired: { label: "Vencido", tone: "neutral" },
  exhausted: { label: "Agotado", tone: "danger" },
  paused: { label: "Pausado", tone: "warning" },
}

const STATUS_FILTERS: { value: string; label: string }[] = [
  { value: "", label: "Todos" },
  { value: "active", label: "Vigentes" },
  { value: "scheduled", label: "Programados" },
  { value: "expired", label: "Vencidos" },
  { value: "exhausted", label: "Agotados" },
  { value: "paused", label: "Pausados" },
]

const ORDERINGS = [
  { value: "-created_at", label: "Más recientes" },
  { value: "-used_count", label: "Más usados" },
  { value: "-discount_given", label: "Más descuento otorgado" },
  { value: "code", label: "Código (A-Z)" },
]

interface CouponCardProps {
  coupon: AdminCoupon
  busy: boolean
  onToggle: () => void
  onEdit: () => void
  onDelete: () => void
}

function CouponCard({ coupon, busy, onToggle, onEdit, onDelete }: CouponCardProps) {
  const [copied, setCopied] = useState(false)
  const status = STATUS[coupon.status]
  const isPercent = coupon.discount_type === "PERCENT"
  const valueLabel = isPercent
    ? `-${Number(coupon.value)}%`
    : `-S/ ${Number(coupon.value).toFixed(2)}`

  const usedFraction =
    coupon.max_uses != null && coupon.max_uses > 0
      ? Math.min(1, coupon.used_count / coupon.max_uses)
      : 0
  const nearlyOut = coupon.max_uses != null && usedFraction >= 0.9
  const dimmed = coupon.status === "expired" || coupon.status === "paused"

  const facts: string[] = []
  if (Number(coupon.min_purchase) > 0) {
    facts.push(`Compra mínima ${formatPrice(coupon.min_purchase)}`)
  }
  facts.push(
    coupon.max_uses_per_user == null
      ? "Sin límite por cliente"
      : coupon.max_uses_per_user === 1
        ? "1 uso por cliente"
        : `${coupon.max_uses_per_user} usos por cliente`
  )
  if (coupon.starts_at) facts.push(`Desde ${formatDateTime(coupon.starts_at)}`)
  facts.push(
    coupon.expires_at ? `Vence ${formatDateTime(coupon.expires_at)}` : "Sin vencimiento"
  )

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(coupon.code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      // Sin permiso para el portapapeles: el código sigue visible para copiarlo a mano
    }
  }

  return (
    <GlassCard
      className={`relative flex overflow-hidden ${
        coupon.status === "active"
          ? "border-purple-500/40 shadow-[0_0_32px_rgb(139_47_232/0.2)]"
          : ""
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

      {/* Cuerpo del ticket */}
      <div className={`relative flex min-w-0 flex-1 flex-col gap-3 p-5 ${dimmed ? "opacity-75" : ""}`}>
        <div className="flex items-center gap-2">
          <Badge tone={status.tone}>{status.label}</Badge>
        </div>

        <div className="flex items-center gap-2">
          <h3 className="truncate font-mono text-xl font-bold tracking-[0.15em] text-gray-100">
            {coupon.code}
          </h3>
          <button
            type="button"
            onClick={() => void handleCopy()}
            aria-label={`Copiar el código ${coupon.code}`}
            title={copied ? "Copiado" : "Copiar código"}
            className="shrink-0 rounded-lg p-1.5 text-zinc-500 transition-colors hover:bg-white/5 hover:text-purple-300"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-300" /> : <Copy className="h-4 w-4" />}
          </button>
        </div>

        {coupon.description && (
          <p className="line-clamp-2 text-sm text-zinc-400">{coupon.description}</p>
        )}

        {/* Usos */}
        <div>
          <div className="flex items-baseline justify-between gap-3 text-xs">
            <span className="text-zinc-400">
              Usos pagados:{" "}
              <span className="font-semibold text-gray-100">
                {coupon.used_count}
                {coupon.max_uses != null ? ` / ${coupon.max_uses}` : ""}
              </span>
              {coupon.max_uses == null && " (sin límite)"}
            </span>
            <span className="text-zinc-500">
              Descontado {formatPrice(coupon.discount_given)}
            </span>
          </div>
          {coupon.max_uses != null && (
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${usedFraction * 100}%`,
                  backgroundImage: nearlyOut
                    ? "linear-gradient(90deg, #b45309, #f59e0b, #fcd34d)"
                    : "linear-gradient(90deg, #6d28d9, #a966ff, #c9a8ff)",
                }}
              />
            </div>
          )}
        </div>

        <ul className="space-y-0.5 text-xs text-zinc-500">
          {facts.map((fact) => (
            <li key={fact}>{fact}</li>
          ))}
        </ul>

        <div className="mt-auto flex justify-start gap-1 pt-1">
          <button
            type="button"
            aria-label={`Editar ${coupon.code}`}
            title="Editar"
            onClick={onEdit}
            className="rounded-lg p-2 text-zinc-400 transition-colors hover:bg-white/5 hover:text-purple-300"
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label={`Eliminar ${coupon.code}`}
            title="Eliminar"
            onClick={onDelete}
            className="rounded-lg p-2 text-zinc-400 transition-colors hover:bg-white/5 hover:text-red-300"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Talón del ticket: el valor y el interruptor */}
      <div className="relative flex w-36 shrink-0 flex-col items-center justify-center gap-4 border-l border-dashed border-purple-400/40 px-3 py-5 text-center sm:w-44">
        <span
          aria-hidden="true"
          className="absolute -left-2 -top-2 h-4 w-4 rounded-full border border-purple-500/30 bg-zinc-950"
        />
        <span
          aria-hidden="true"
          className="absolute -bottom-2 -left-2 h-4 w-4 rounded-full border border-purple-500/30 bg-zinc-950"
        />

        <div className={dimmed ? "opacity-75" : ""}>
          <span
            className={`text-metal block whitespace-nowrap font-black leading-none ${
              isPercent ? "text-4xl" : "text-2xl"
            }`}
          >
            {valueLabel}
          </span>
          <span className="mt-1.5 block text-[10px] uppercase tracking-widest text-zinc-500">
            de descuento
          </span>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={coupon.is_active}
          aria-label={coupon.is_active ? `Pausar ${coupon.code}` : `Activar ${coupon.code}`}
          title={
            coupon.status === "expired"
              ? "Ya venció: edita la fecha para volver a usarlo"
              : coupon.is_active
                ? "Pausar"
                : "Activar"
          }
          disabled={busy || coupon.status === "expired"}
          onClick={onToggle}
          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
            coupon.is_active
              ? "border-purple-400/60 bg-purple-600"
              : "border-white/10 bg-zinc-800"
          }`}
        >
          <span
            className={`absolute left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
              coupon.is_active ? "translate-x-5" : "translate-x-0"
            }`}
          />
        </button>
      </div>
    </GlassCard>
  )
}

export default function AdminCoupons() {

  usePageTitle("Admin · Cupones")

  const [search, setSearch] = useState("")
  const [status, setStatus] = useState("")
  const [type, setType] = useState("")
  const [ordering, setOrdering] = useState("-created_at")
  const [page, setPage] = useState(1)

  const [editing, setEditing] = useState<AdminCoupon | "new" | null>(null)
  const [deleting, setDeleting] = useState<AdminCoupon | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [togglingId, setTogglingId] = useState<number | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const debouncedSearch = useDebouncedValue(search.trim(), 300)
  const query = { page, search: debouncedSearch, status, discount_type: type, ordering }
  const { data, error, loading, refresh } = usePolling(
    () => getAdminCoupons(query),
    POLL_MS,
    JSON.stringify(query)
  )
  const { data: summary, refresh: refreshSummary } = usePolling(
    () => getAdminCouponSummary(),
    POLL_MS,
    "coupon-summary"
  )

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
  const handleToggle = async (coupon: AdminCoupon) => {
    setTogglingId(coupon.id)
    setActionError(null)
    try {
      await updateAdminCoupon(coupon.id, { is_active: !coupon.is_active })
      setNotice(coupon.is_active ? "Cupón pausado." : "Cupón activado.")
      refreshAll()
    } catch (err) {
      setActionError(parseApiError(err, "No se pudo cambiar el estado del cupón.").message)
    } finally {
      setTogglingId(null)
    }
  }

  const handleDelete = async () => {
    if (!deleting) return
    setDeleteBusy(true)
    setDeleteError(null)
    try {
      await deleteAdminCoupon(deleting.id)
      // Si era el último de la página, se retrocede una
      if (data && data.results.length === 1 && page > 1) setPage(page - 1)
      setNotice("Cupón eliminado.")
      setDeleting(null)
      refreshAll()
    } catch (err) {
      setDeleteError(parseApiError(err, "No se pudo eliminar el cupón.").message)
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
            <span className="text-metal">Cupones</span>
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            {data ? `${data.count} cupones` : "Cargando..."} · los clientes los escriben en el
            carrito. Solo cuentan los pedidos pagados.
          </p>
        </div>
        <button type="button" onClick={() => setEditing("new")} className={BTN_PRIMARY}>
          <Plus className="h-4 w-4" />
          Nuevo cupón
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

      {/* Resumen */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard label="Vigentes" value={count(summary?.active)} hint="Listos para usarse" icon={Ticket} />
        <KpiCard
          label="Canjes"
          value={count(summary?.uses)}
          hint="Pedidos pagados con cupón"
          icon={BadgeCheck}
        />
        <KpiCard
          label="Descuento otorgado"
          value={summary ? formatPrice(summary.discount_given) : "—"}
          hint="En pedidos pagados"
          icon={Wallet}
        />
        <KpiCard
          label="Agotados o vencidos"
          value={summary ? String(summary.exhausted + summary.expired) : "—"}
          hint="Ya no se pueden usar"
          icon={Archive}
        />
      </div>

      {/* Filtros */}
      <GlassCard className="space-y-4 p-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[2fr_1fr_1fr]">
          <div className="relative sm:col-span-2 xl:col-span-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              aria-label="Buscar cupones"
              placeholder="Buscar por código o descripción..."
              className={`${INPUT_CLASS} pl-9`}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
            />
          </div>

          <select
            aria-label="Filtrar por tipo"
            className={SELECT_CLASS}
            value={type}
            onChange={(e) => {
              setType(e.target.value)
              setPage(1)
            }}
          >
            <option value="">Todos los tipos</option>
            <option value="PERCENT">Porcentaje (%)</option>
            <option value="FIXED">Monto fijo (S/)</option>
          </select>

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
          <Ticket className="h-10 w-10 text-zinc-600" />
          <p className="text-zinc-400">
            {search || status || type
              ? "No hay cupones con esos filtros."
              : "Todavía no hay cupones. Crea el primero para ofrecer un descuento extra."}
          </p>
          {!search && !status && !type && (
            <button type="button" onClick={() => setEditing("new")} className={BTN_PRIMARY}>
              <Plus className="h-4 w-4" />
              Nuevo cupón
            </button>
          )}
        </GlassCard>
      )}

      {rows.length > 0 && (
        <div className="grid gap-4 xl:grid-cols-2">
          {rows.map((coupon) => (
            <CouponCard
              key={coupon.id}
              coupon={coupon}
              busy={togglingId === coupon.id}
              onToggle={() => void handleToggle(coupon)}
              onEdit={() => setEditing(coupon)}
              onDelete={() => {
                setDeleteError(null)
                setDeleting(coupon)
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
        <CouponFormModal
          key={editing === "new" ? "new" : editing.id}
          coupon={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={handleSaved}
        />
      )}

      {deleting && (
        <ConfirmModal
          danger
          title="Eliminar cupón"
          message={`Se eliminará el cupón «${deleting.code}». Los pedidos que ya lo usaron conservan su código y su descuento. Si solo quieres detenerlo un tiempo, usa el interruptor de pausa. Esta acción no se puede deshacer.`}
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