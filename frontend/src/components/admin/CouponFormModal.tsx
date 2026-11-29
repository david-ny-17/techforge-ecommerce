import { Dices } from "lucide-react"
import { useId, useRef, useState } from "react"
import type { FormEvent } from "react"

import Field from "@/components/admin/Field"
import Modal from "@/components/admin/Modal"
import { formatDateTime, fromDateTimeLocal, toDateTimeLocal } from "@/lib/admin-format"
import { BTN_GHOST, BTN_PRIMARY, INPUT_CLASS } from "@/lib/admin-styles"
import { parseApiError } from "@/lib/errors"
import { formatPrice } from "@/lib/format"
import { createAdminCoupon, updateAdminCoupon } from "@/services/admin-api"
import type { AdminCoupon, AdminCouponPayload, CouponDiscountType } from "@/types"

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789" // sin letras que se confunden (O/0, I/1)

// Un código al azar de 8 caracteres, por ejemplo "K7QX2M9B"
function randomCode(): string {
  return Array.from(
    { length: 8 },
    () => CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]
  ).join("")
}

const DISCOUNT_TYPES: { value: CouponDiscountType; label: string; hint: string }[] = [
  { value: "PERCENT", label: "Porcentaje", hint: "Ej: 10 % del total" },
  { value: "FIXED", label: "Monto fijo", hint: "Ej: S/ 50 de descuento" },
]

const MONEY_PATTERN = /^\d+(\.\d{1,2})?$/
const MAX_FIXED = 100_000

interface CouponFormModalProps {
  // null = cupón nuevo
  coupon: AdminCoupon | null
  onClose: () => void
  onSaved: (message: string) => void
}

export default function CouponFormModal({ coupon, onClose, onSaved }: CouponFormModalProps) {
  const isEdit = coupon !== null
  const uid = useId()
  const formId = `${uid}-form`
  const errorRef = useRef<HTMLDivElement>(null)

  const [code, setCode] = useState(coupon?.code ?? "")
  const [description, setDescription] = useState(coupon?.description ?? "")
  const [discountType, setDiscountType] = useState<CouponDiscountType>(
    coupon?.discount_type ?? "PERCENT"
  )
  const [value, setValue] = useState(coupon ? String(Number(coupon.value)) : "10")
  const [minPurchase, setMinPurchase] = useState(coupon ? String(Number(coupon.min_purchase)) : "0")
  const [startsAt, setStartsAt] = useState(() => toDateTimeLocal(coupon?.starts_at))
  const [expiresAt, setExpiresAt] = useState(() => toDateTimeLocal(coupon?.expires_at))
  const [maxUses, setMaxUses] = useState(coupon?.max_uses != null ? String(coupon.max_uses) : "")
  // Un cupón nuevo se puede usar 1 vez por cliente (vacío = sin límite)
  const [maxPerUser, setMaxPerUser] = useState(
    coupon ? (coupon.max_uses_per_user != null ? String(coupon.max_uses_per_user) : "") : "1"
  )
  const [isActive, setIsActive] = useState(coupon?.is_active ?? true)

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  const clearFieldError = (field: string) =>
    setFieldErrors((prev) => {
      const next = { ...prev }
      delete next[field]
      return next
    })

  // Lleva la vista al aviso de error, que está arriba del formulario (dentro del área con scroll)
  const scrollToError = () => {
    window.requestAnimationFrame(() => {
      errorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
    })
  }

  const valueText = value.trim().replace(",", ".")
  const valueNumber = Number(valueText)
  const valueValid =
    MONEY_PATTERN.test(valueText) &&
    valueNumber > 0 &&
    (discountType === "PERCENT" ? valueNumber <= 90 : valueNumber <= MAX_FIXED)

  const minText = minPurchase.trim().replace(",", ".")
  const minNumber = Number(minText)
  const minValid = MONEY_PATTERN.test(minText) && minNumber <= MAX_FIXED * 100

  const previewLabel = valueValid
    ? discountType === "PERCENT"
      ? `-${valueNumber}%`
      : `-S/ ${valueNumber.toFixed(2)}`
    : "--"

  const expiresIso = fromDateTimeLocal(expiresAt)
  const facts: string[] = []
  if (minValid && minNumber > 0) facts.push(`Compra mínima ${formatPrice(minNumber)}`)
  if (maxUses.trim() && /^\d+$/.test(maxUses.trim())) facts.push(`${maxUses.trim()} usos en total`)
  if (maxPerUser.trim() === "1") facts.push("1 uso por cliente")
  if (expiresIso) facts.push(`Vence ${formatDateTime(expiresIso)}`)

  // Valida en el navegador; el servidor vuelve a validar todo igualmente
  const validate = () => {
    const errors: Record<string, string> = {}
    const starts = fromDateTimeLocal(startsAt)
    const expires = fromDateTimeLocal(expiresAt)

    if (code.length < 3) errors.code = "El código debe tener al menos 3 caracteres."
    if (!valueValid) {
      errors.value =
        discountType === "PERCENT"
          ? "Ingresa un porcentaje mayor que 0 y hasta 90."
          : "Ingresa un monto en soles mayor que 0."
    }
    if (!minValid) errors.min_purchase = "Ingresa un monto válido (0 si no hay mínimo)."
    if (startsAt && !starts) errors.starts_at = "La fecha de inicio no es válida."
    if (expiresAt && !expires) errors.expires_at = "La fecha de vencimiento no es válida."
    else if (starts && expires && Date.parse(expires) <= Date.parse(starts)) {
      errors.expires_at = "El vencimiento debe ser posterior al inicio."
    }
    if (maxUses.trim() && !/^[1-9]\d{0,8}$/.test(maxUses.trim())) {
      errors.max_uses = "Escribe un entero de 1 o más, o déjalo vacío."
    }
    if (maxPerUser.trim() && !/^[1-9]\d{0,3}$/.test(maxPerUser.trim())) {
      errors.max_uses_per_user = "Escribe un entero de 1 o más, o déjalo vacío."
    }
    return { errors, starts, expires }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return

    const { errors, starts, expires } = validate()
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) {
      setError("Revisa los campos marcados.")
      scrollToError()
      return
    }

    const payload: AdminCouponPayload = {
      code,
      description: description.trim(),
      discount_type: discountType,
      value: valueNumber.toFixed(2),
      min_purchase: minNumber.toFixed(2),
      starts_at: starts,
      expires_at: expires,
      max_uses: maxUses.trim() ? Number(maxUses.trim()) : null,
      max_uses_per_user: maxPerUser.trim() ? Number(maxPerUser.trim()) : null,
      is_active: isActive,
    }

    setSaving(true)
    setError(null)
    try {
      if (coupon) await updateAdminCoupon(coupon.id, payload)
      else await createAdminCoupon(payload)
      onSaved(isEdit ? "Cupón actualizado." : "Cupón creado.")
    } catch (err) {
      const info = parseApiError(err, "No se pudo guardar el cupón. Inténtalo de nuevo.")
      setError(info.message)
      setFieldErrors(info.fields)
      scrollToError()
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      title={isEdit ? "Editar cupón" : "Nuevo cupón"}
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
            {saving ? "Guardando..." : isEdit ? "Guardar cambios" : "Crear cupón"}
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

        {/* Vista previa: así se verá el cupón, como un ticket */}
        <div>
          <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.25em] text-purple-400">
            Vista previa
          </p>
          <div
            className="relative flex overflow-hidden rounded-xl border border-purple-500/30 bg-black/30"
            style={{
              backgroundImage:
                "radial-gradient(120% 160% at 0% 0%, rgb(139 47 232 / 0.22), transparent 55%)",
            }}
          >
            <div className="min-w-0 flex-1 p-4">
              <p className="truncate font-mono text-2xl font-bold tracking-[0.2em] text-gray-100">
                {code || "TUCODIGO"}
              </p>
              <p className="mt-1 truncate text-sm text-zinc-400">
                {description.trim() || "Descripción del cupón"}
              </p>
              {facts.length > 0 && (
                <p className="mt-2 text-xs text-purple-200">{facts.join(" · ")}</p>
              )}
            </div>

            <div className="relative flex w-32 shrink-0 flex-col items-center justify-center border-l border-dashed border-purple-400/40 px-3 py-4 text-center sm:w-40">
              <span
                aria-hidden="true"
                className="absolute -left-2 -top-2 h-4 w-4 rounded-full border border-purple-500/30 bg-zinc-950"
              />
              <span
                aria-hidden="true"
                className="absolute -bottom-2 -left-2 h-4 w-4 rounded-full border border-purple-500/30 bg-zinc-950"
              />
              <span className="text-metal text-3xl font-black leading-none">{previewLabel}</span>
              <span className="mt-1.5 text-[10px] uppercase tracking-widest text-zinc-500">
                de descuento
              </span>
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Código"
            htmlFor={`${uid}-code`}
            error={fieldErrors.code}
            hint="Letras, números, guion y guion bajo. Se guarda en mayúsculas."
          >
            <div className="flex gap-2">
              <input
                id={`${uid}-code`}
                className={`${INPUT_CLASS} font-mono uppercase tracking-wider`}
                value={code}
                maxLength={30}
                placeholder="TECH10"
                autoComplete="off"
                spellCheck={false}
                onChange={(e) => {
                  setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""))
                  clearFieldError("code")
                }}
              />
              <button
                type="button"
                onClick={() => {
                  setCode(randomCode())
                  clearFieldError("code")
                }}
                aria-label="Generar un código al azar"
                title="Generar un código al azar"
                className={`${BTN_GHOST} shrink-0 px-3`}
              >
                <Dices className="h-4 w-4" />
              </button>
            </div>
          </Field>

          <Field
            label="Descripción (opcional)"
            htmlFor={`${uid}-description`}
            error={fieldErrors.description}
            hint="Se muestra al cliente cuando aplica el cupón."
          >
            <input
              id={`${uid}-description`}
              className={INPUT_CLASS}
              value={description}
              maxLength={255}
              onChange={(e) => setDescription(e.target.value)}
            />
          </Field>

          <div className="sm:col-span-2">
            <p className="mb-1.5 text-sm font-medium text-zinc-300">Tipo de descuento</p>
            <div role="group" aria-label="Tipo de descuento" className="grid grid-cols-2 gap-2">
              {DISCOUNT_TYPES.map((item) => {
                const active = discountType === item.value
                return (
                  <button
                    key={item.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setDiscountType(item.value)
                      clearFieldError("value")
                    }}
                    className={`rounded-xl border px-4 py-3 text-left transition-colors ${
                      active
                        ? "border-purple-400/60 bg-purple-500/20 text-purple-100"
                        : "border-white/10 bg-white/[0.04] text-zinc-400 hover:border-purple-500/40 hover:text-purple-200"
                    }`}
                  >
                    <span className="block text-sm font-semibold">{item.label}</span>
                    <span className="block text-xs opacity-70">{item.hint}</span>
                  </button>
                )
              })}
            </div>
          </div>

          <Field
            label={discountType === "PERCENT" ? "Valor (%)" : "Valor (S/)"}
            htmlFor={`${uid}-value`}
            error={fieldErrors.value}
            hint={
              discountType === "PERCENT"
                ? "Entre 1 y 90. Se calcula sobre el total ya con ofertas."
                : "Se resta del total ya con ofertas."
            }
          >
            <input
              id={`${uid}-value`}
              inputMode="decimal"
              className={INPUT_CLASS}
              value={value}
              onChange={(e) => {
                setValue(e.target.value)
                clearFieldError("value")
              }}
            />
          </Field>

          <Field
            label="Compra mínima (S/)"
            htmlFor={`${uid}-min`}
            error={fieldErrors.min_purchase}
            hint="Sobre el total ya con ofertas. 0 = sin mínimo."
          >
            <input
              id={`${uid}-min`}
              inputMode="decimal"
              className={INPUT_CLASS}
              value={minPurchase}
              onChange={(e) => {
                setMinPurchase(e.target.value)
                clearFieldError("min_purchase")
              }}
            />
          </Field>

          <Field
            label="Válido desde (opcional)"
            htmlFor={`${uid}-starts`}
            error={fieldErrors.starts_at}
            hint="Vacío = ya vigente. Hora de tu navegador."
          >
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
            label="Vence (opcional)"
            htmlFor={`${uid}-expires`}
            error={fieldErrors.expires_at}
            hint="Vacío = no vence."
          >
            <input
              id={`${uid}-expires`}
              type="datetime-local"
              className={INPUT_CLASS}
              value={expiresAt}
              onChange={(e) => {
                setExpiresAt(e.target.value)
                clearFieldError("expires_at")
              }}
            />
          </Field>

          <Field
            label="Límite de usos en total"
            htmlFor={`${uid}-max`}
            error={fieldErrors.max_uses}
            hint="Vacío = ilimitado. Solo cuentan los pedidos pagados."
          >
            <input
              id={`${uid}-max`}
              inputMode="numeric"
              className={INPUT_CLASS}
              value={maxUses}
              placeholder="Ilimitado"
              onChange={(e) => {
                setMaxUses(e.target.value.replace(/\D/g, ""))
                clearFieldError("max_uses")
              }}
            />
          </Field>

          <Field
            label="Límite por cliente"
            htmlFor={`${uid}-per-user`}
            error={fieldErrors.max_uses_per_user}
            hint="Vacío = cada cliente puede usarlo sin límite."
          >
            <input
              id={`${uid}-per-user`}
              inputMode="numeric"
              className={INPUT_CLASS}
              value={maxPerUser}
              placeholder="Ilimitado"
              onChange={(e) => {
                setMaxPerUser(e.target.value.replace(/\D/g, ""))
                clearFieldError("max_uses_per_user")
              }}
            />
          </Field>
        </div>

        {coupon && coupon.used_count > 0 && (
          <p className="rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-xs text-zinc-400">
            Este cupón ya se usó <strong className="text-gray-100">{coupon.used_count}</strong>{" "}
            {coupon.used_count === 1 ? "vez" : "veces"} en pedidos pagados (
            {formatPrice(coupon.discount_given)} descontados). Cambiar su valor no modifica los
            pedidos anteriores.
          </p>
        )}

        <label className="flex cursor-pointer items-center gap-3 text-sm text-zinc-300">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="h-4 w-4 accent-purple-500"
          />
          Activo (si lo desmarcas, queda pausado y los clientes no pueden usarlo)
        </label>
      </form>
    </Modal>
  )
}