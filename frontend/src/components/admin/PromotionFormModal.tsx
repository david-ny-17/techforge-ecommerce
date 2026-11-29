import { Loader2, Plus, Search, X } from "lucide-react"
import { useEffect, useId, useRef, useState } from "react"
import type { FormEvent } from "react"

import Field from "@/components/admin/Field"
import Modal from "@/components/admin/Modal"
import { fromDateTimeLocal, toDateTimeLocal } from "@/lib/admin-format"
import { BTN_GHOST, BTN_PRIMARY, INPUT_CLASS } from "@/lib/admin-styles"
import { parseApiError } from "@/lib/errors"
import { formatPrice } from "@/lib/format"
import { useDebouncedValue } from "@/lib/use-debounce"
import { createAdminPromotion, getAdminProducts, updateAdminPromotion } from "@/services/admin-api"
import type {
  AdminProduct,
  AdminPromotion,
  AdminPromotionPayload,
  AdminPromotionProduct,
  Category,
} from "@/types"

// Debe coincidir con MAX_PRODUCTS_PER_PROMOTION en backend/store/admin_promotions_api.py
const MAX_PRODUCTS = 300
const DEFAULT_DURATION_MS = 7 * 24 * 60 * 60 * 1000

// Descuentos más usados, para elegirlos con un toque
const PERCENT_PRESETS = [5, 10, 15, 20, 30, 50]

interface PromotionFormModalProps {
  // null = promoción nueva
  promotion: AdminPromotion | null
  categories: Category[]
  onClose: () => void
  onSaved: (message: string) => void
}

interface SearchResult {
  key: string // texto buscado al que pertenece este resultado
  items: AdminProduct[]
  failed: boolean
}

export default function PromotionFormModal({
  promotion,
  categories,
  onClose,
  onSaved,
}: PromotionFormModalProps) {
  const isEdit = promotion !== null
  const uid = useId()
  const formId = `${uid}-form`
  const errorRef = useRef<HTMLDivElement>(null)

  const [name, setName] = useState(promotion?.name ?? "")
  const [description, setDescription] = useState(promotion?.description ?? "")
  const [percent, setPercent] = useState(promotion ? String(promotion.discount_percent) : "15")
  // Una oferta nueva empieza ahora y dura 7 días (se puede cambiar)
  const [startsAt, setStartsAt] = useState(() =>
    toDateTimeLocal(promotion?.starts_at ?? new Date().toISOString())
  )
  const [endsAt, setEndsAt] = useState(() =>
    toDateTimeLocal(promotion?.ends_at ?? new Date(Date.now() + DEFAULT_DURATION_MS).toISOString())
  )
  const [isActive, setIsActive] = useState(promotion?.is_active ?? true)
  const [categoryIds, setCategoryIds] = useState<number[]>(
    () => promotion?.categories.map((category) => category.id) ?? []
  )
  const [selected, setSelected] = useState<AdminPromotionProduct[]>(
    () => promotion?.products ?? []
  )

  const [productSearch, setProductSearch] = useState("")
  const debouncedSearch = useDebouncedValue(productSearch.trim(), 300)
  const [searchResult, setSearchResult] = useState<SearchResult | null>(null)

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  // Busca productos para añadir (solo con 2 letras o más)
  useEffect(() => {
    if (debouncedSearch.length < 2) return
    let cancelled = false

    getAdminProducts({ search: debouncedSearch })
      .then((data) => {
        if (!cancelled) setSearchResult({ key: debouncedSearch, items: data.results, failed: false })
      })
      .catch(() => {
        if (!cancelled) setSearchResult({ key: debouncedSearch, items: [], failed: true })
      })

    return () => {
      cancelled = true
    }
  }, [debouncedSearch])

  const typed = productSearch.trim()
  const searchReady = debouncedSearch.length >= 2
  const resultReady = searchReady && searchResult?.key === debouncedSearch
  const searching = (searchReady && !resultReady) || (typed.length >= 2 && typed !== debouncedSearch)
  const selectedIds = new Set(selected.map((product) => product.id))
  const found = resultReady && searchResult
    ? searchResult.items.filter((item) => !selectedIds.has(item.id))
    : []

  const percentNumber = Number(percent)
  const percentValid =
    /^\d{1,2}$/.test(percent.trim()) && percentNumber >= 1 && percentNumber <= 90

  // Lleva la vista al aviso de error, que está arriba del formulario (dentro del área con scroll)
  const scrollToError = () => {
    window.requestAnimationFrame(() => {
      errorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
    })
  }

  const clearFieldError = (field: string) =>
    setFieldErrors((prev) => {
      const next = { ...prev }
      delete next[field]
      return next
    })

  const toggleCategory = (id: number) => {
    setCategoryIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
    clearFieldError("category_ids")
  }

  const addProduct = (item: AdminProduct) => {
    if (selected.length >= MAX_PRODUCTS) return
    setSelected((prev) => [...prev, { id: item.id, name: item.name, slug: item.slug }])
    clearFieldError("product_ids")
  }

  const removeProduct = (id: number) =>
    setSelected((prev) => prev.filter((product) => product.id !== id))

  // Valida en el navegador; el servidor vuelve a validar todo igualmente
  const validate = () => {
    const errors: Record<string, string> = {}
    const start = fromDateTimeLocal(startsAt)
    const end = fromDateTimeLocal(endsAt)

    if (name.trim().length < 2) errors.name = "El nombre debe tener al menos 2 caracteres."
    if (!percentValid) errors.discount_percent = "Ingresa un descuento entero entre 1 y 90."
    if (!start) errors.starts_at = "Elige la fecha de inicio."
    if (!end) errors.ends_at = "Elige la fecha de fin."
    else if (start && Date.parse(end) <= Date.parse(start)) {
      errors.ends_at = "El fin debe ser posterior al inicio."
    }
    return { errors, start, end }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return

    const { errors, start, end } = validate()
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0 || !start || !end) {
      setError("Revisa los campos marcados.")
      scrollToError()
      return
    }

    const payload: AdminPromotionPayload = {
      name: name.trim(),
      description: description.trim(),
      discount_percent: percentNumber,
      starts_at: start,
      ends_at: end,
      is_active: isActive,
      product_ids: selected.map((product) => product.id),
      category_ids: categoryIds,
    }

    setSaving(true)
    setError(null)
    try {
      if (promotion) await updateAdminPromotion(promotion.id, payload)
      else await createAdminPromotion(payload)
      onSaved(isEdit ? "Promoción actualizada." : "Promoción creada.")
    } catch (err) {
      const info = parseApiError(err, "No se pudo guardar la promoción. Inténtalo de nuevo.")
      setError(info.message)
      setFieldErrors(info.fields)
      scrollToError()
    } finally {
      setSaving(false)
    }
  }

  const noScope = categoryIds.length === 0 && selected.length === 0

  return (
    <Modal
      title={isEdit ? "Editar promoción" : "Nueva promoción"}
      onClose={onClose}
      busy={saving}
      wide
      footer={
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} disabled={saving} className={BTN_GHOST}>
            Cancelar
          </button>
          {/* El atributo form lo enlaza con el formulario aunque el botón esté fuera de él */}
          <button type="submit" form={formId} disabled={saving} className={BTN_PRIMARY}>
            {saving ? "Guardando..." : isEdit ? "Guardar cambios" : "Crear promoción"}
          </button>
        </div>
      }
    >
      <form id={formId} onSubmit={handleSubmit} noValidate className="space-y-5">
        {error && (
          <div
            ref={errorRef}
            role="alert"
            className="rounded-xl border border-red-900/60 bg-red-950/30 p-3 text-sm text-red-300"
          >
            {error}
          </div>
        )}

        {/* Vista previa: así se verá el descuento */}
        <div
          className="overflow-hidden rounded-xl border border-purple-500/30 bg-black/30 p-4"
          style={{
            backgroundImage:
              "radial-gradient(120% 160% at 0% 0%, rgb(139 47 232 / 0.22), transparent 55%)",
          }}
        >
          <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.25em] text-purple-400">
            Vista previa
          </p>
          <div className="flex items-center gap-4">
            <span className="text-metal shrink-0 text-5xl font-black leading-none">
              {percentValid ? `-${percentNumber}%` : "-- %"}
            </span>
            <div className="min-w-0">
              <p className="truncate text-lg font-bold text-gray-100">
                {name.trim() || "Nombre de la oferta"}
              </p>
              <p className="text-sm text-zinc-400">
                {percentValid
                  ? `Un producto de ${formatPrice(100)} costaría ${formatPrice(100 - percentNumber)}.`
                  : "Elige un descuento entre 1 y 90."}
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nombre" htmlFor={`${uid}-name`} error={fieldErrors.name} className="sm:col-span-2">
            <input
              id={`${uid}-name`}
              className={INPUT_CLASS}
              value={name}
              maxLength={120}
              placeholder="Semana Gamer"
              onChange={(e) => {
                setName(e.target.value)
                clearFieldError("name")
              }}
            />
          </Field>

          <Field
            label="Descripción (opcional)"
            htmlFor={`${uid}-description`}
            error={fieldErrors.description}
            hint="Se muestra en la barra de ofertas y en la página de ofertas."
            className="sm:col-span-2"
          >
            <input
              id={`${uid}-description`}
              className={INPUT_CLASS}
              value={description}
              maxLength={255}
              onChange={(e) => setDescription(e.target.value)}
            />
          </Field>

          <Field
            label="Descuento (%)"
            htmlFor={`${uid}-percent`}
            error={fieldErrors.discount_percent}
            hint="Escribe el número o arrastra el control deslizante."
            className="sm:col-span-2"
          >
            <div className="space-y-3">
              <div className="flex items-center gap-4">
                {/* Caja del número: compacta, con el % dentro */}
                <div className="relative w-24 shrink-0">
                  <input
                    id={`${uid}-percent`}
                    inputMode="numeric"
                    className={`${INPUT_CLASS} pr-8 text-center text-base font-semibold`}
                    value={percent}
                    maxLength={2}
                    onChange={(e) => {
                      setPercent(e.target.value.replace(/\D/g, ""))
                      clearFieldError("discount_percent")
                    }}
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-zinc-500">
                    %
                  </span>
                </div>

                {/* Deslizador: se arrastra la bolita para elegir el descuento */}
                <div className="min-w-0 flex-1">
                  <input
                    type="range"
                    min={1}
                    max={90}
                    aria-label="Descuento: arrastra para ajustar"
                    value={percentValid ? percentNumber : 1}
                    onChange={(e) => {
                      setPercent(e.target.value)
                      clearFieldError("discount_percent")
                    }}
                    className="block h-2 w-full cursor-pointer accent-purple-500"
                  />
                  <div className="mt-1 flex justify-between text-[11px] text-zinc-500">
                    <span>1%</span>
                    <span>90%</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-zinc-500">Atajos:</span>
                {PERCENT_PRESETS.map((preset) => {
                  const active = percentValid && percentNumber === preset
                  return (
                    <button
                      key={preset}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setPercent(String(preset))
                        clearFieldError("discount_percent")
                      }}
                      className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                        active
                          ? "border-purple-400/60 bg-purple-500/25 text-purple-100"
                          : "border-white/10 bg-white/[0.04] text-zinc-400 hover:border-purple-500/40 hover:text-purple-200"
                      }`}
                    >
                      {preset}%
                    </button>
                  )
                })}
              </div>
            </div>
          </Field>

          <Field label="Inicio" htmlFor={`${uid}-starts`} error={fieldErrors.starts_at}>
            <input
              id={`${uid}-starts`}
              type="datetime-local"
              className={INPUT_CLASS}
              value={startsAt}
              onChange={(e) => {
                setStartsAt(e.target.value)
                clearFieldError("starts_at")
              }}
            />
          </Field>

          <Field
            label="Fin"
            htmlFor={`${uid}-ends`}
            error={fieldErrors.ends_at}
            hint="Hora de tu navegador."
          >
            <input
              id={`${uid}-ends`}
              type="datetime-local"
              className={INPUT_CLASS}
              value={endsAt}
              onChange={(e) => {
                setEndsAt(e.target.value)
                clearFieldError("ends_at")
              }}
            />
          </Field>
        </div>

        {/* Alcance: categorías enteras y/o productos sueltos */}
        <div className="rounded-xl border border-white/10 bg-black/20 p-4">
          <p className="text-sm font-medium text-zinc-300">Alcance de la oferta</p>
          <p className="mb-4 mt-1 text-xs text-zinc-500">
            Elige categorías enteras, productos sueltos o ambos. Si un producto entra por varias
            ofertas, se aplica solo la de mayor descuento.
          </p>

          <p className="mb-2 text-xs font-medium uppercase tracking-wider text-zinc-500">
            Categorías
          </p>
          <div className="flex flex-wrap gap-2">
            {categories.length === 0 && (
              <span className="text-xs text-zinc-500">Cargando categorías...</span>
            )}
            {categories.map((category) => {
              const active = categoryIds.includes(category.id)
              return (
                <button
                  key={category.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleCategory(category.id)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? "border-purple-400/60 bg-purple-500/25 text-purple-100"
                      : "border-white/10 bg-white/[0.04] text-zinc-400 hover:border-purple-500/40 hover:text-purple-200"
                  }`}
                >
                  {category.name}
                </button>
              )
            })}
          </div>
          {fieldErrors.category_ids && (
            <p role="alert" className="mt-2 text-xs text-red-300">
              {fieldErrors.category_ids}
            </p>
          )}

          <p className="mb-2 mt-5 text-xs font-medium uppercase tracking-wider text-zinc-500">
            Productos sueltos ({selected.length})
          </p>
          {selected.length > 0 && (
            <ul className="mb-3 flex flex-wrap gap-2">
              {selected.map((product) => (
                <li
                  key={product.id}
                  className="flex max-w-full items-center gap-1.5 rounded-full border border-purple-400/40 bg-purple-500/15 py-1 pl-3 pr-1.5 text-xs text-purple-100"
                >
                  <span className="truncate">{product.name}</span>
                  <button
                    type="button"
                    aria-label={`Quitar ${product.name}`}
                    onClick={() => removeProduct(product.id)}
                    className="rounded-full p-0.5 text-purple-200 transition-colors hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              aria-label="Buscar productos para añadir"
              placeholder="Busca un producto por nombre para añadirlo..."
              className={`${INPUT_CLASS} pl-9`}
              value={productSearch}
              onChange={(e) => setProductSearch(e.target.value)}
              // Enter no debe enviar el formulario: aquí solo se está buscando
              onKeyDown={(e) => {
                if (e.key === "Enter") e.preventDefault()
              }}
            />
          </div>

          {selected.length >= MAX_PRODUCTS && (
            <p className="mt-2 text-xs text-amber-300">
              Llegaste al máximo de {MAX_PRODUCTS} productos sueltos. Para más, elige categorías
              enteras.
            </p>
          )}

          {searching && (
            <p className="mt-3 flex items-center gap-2 text-xs text-zinc-500">
              <Loader2 className="h-4 w-4 animate-spin text-purple-500" />
              Buscando...
            </p>
          )}
          {!searching && resultReady && searchResult?.failed && (
            <p role="alert" className="mt-3 text-xs text-red-300">
              No se pudo buscar. Inténtalo de nuevo.
            </p>
          )}
          {!searching && resultReady && !searchResult?.failed && found.length === 0 && (
            <p className="mt-3 text-xs text-zinc-500">No hay productos nuevos con ese nombre.</p>
          )}
          {!searching && found.length > 0 && (
            <ul className="mt-3 max-h-52 divide-y divide-white/5 overflow-y-auto rounded-xl border border-white/10 [scrollbar-color:rgb(139_47_232/0.5)_transparent] [scrollbar-width:thin]">
              {found.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => addProduct(item)}
                    disabled={selected.length >= MAX_PRODUCTS}
                    className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left transition-colors hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm text-gray-100">{item.name}</span>
                      <span className="block truncate text-xs text-zinc-500">
                        {item.category_name} · {formatPrice(item.price)}
                      </span>
                    </span>
                    <Plus className="h-4 w-4 shrink-0 text-purple-300" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {fieldErrors.product_ids && (
            <p role="alert" className="mt-2 text-xs text-red-300">
              {fieldErrors.product_ids}
            </p>
          )}

          {noScope && (
            <p className="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
              Sin categorías ni productos, la oferta no afectará ningún precio hasta que añadas
              alguno.
            </p>
          )}
        </div>

        <label className="flex cursor-pointer items-center gap-3 text-sm text-zinc-300">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="h-4 w-4 accent-purple-500"
          />
          Activa (si la desmarcas, queda pausada aunque las fechas coincidan)
        </label>
      </form>
    </Modal>
  )
}