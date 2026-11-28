import { api } from "@/services/api"
import type {
  AdminCoupon,
  AdminCouponPayload,
  AdminCouponSummary,
  AdminCustomer,
  AdminDashboardData,
  AdminOrder,
  AdminProduct,
  AdminPromotion,
  AdminPromotionPayload,
  AdminPromotionSummary,
  PaginatedResponse,
} from "@/types"

// Quita los parámetros vacíos (si no, axios enviaría "search=" y similares)
function clean(params: Record<string, string | number | undefined>) {
  return Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== "")
  )
}

// ---------- Dashboard ----------
export async function getAdminDashboard(days = 30): Promise<AdminDashboardData> {
  const { data } = await api.get<AdminDashboardData>("admin/dashboard/", { params: { days } })
  return data
}

// ---------- Productos ----------
export type AdminProductQuery = {
  page?: number
  search?: string
  category?: string
  is_active?: string // "true" | "false"
  stock_lte?: string
  ordering?: string
}

export async function getAdminProducts(
  query: AdminProductQuery
): Promise<PaginatedResponse<AdminProduct>> {
  const { data } = await api.get<PaginatedResponse<AdminProduct>>("admin/products/", {
    params: clean(query),
  })
  return data
}

const MULTIPART = { headers: { "Content-Type": "multipart/form-data" }, timeout: 60000 }

// Se envía como FormData para poder subir la imagen junto con los demás datos
export async function createAdminProduct(form: FormData): Promise<AdminProduct> {
  const { data } = await api.post<AdminProduct>("admin/products/", form, MULTIPART)
  return data
}

export async function updateAdminProduct(id: number, form: FormData): Promise<AdminProduct> {
  const { data } = await api.patch<AdminProduct>(`admin/products/${id}/`, form, MULTIPART)
  return data
}

export interface DeleteProductResult {
  // true = el producto tenía pedidos, así que se desactivó en lugar de borrarse
  deactivated: boolean
  detail: string | null
}

export async function deleteAdminProduct(id: number): Promise<DeleteProductResult> {
  const { status, data } = await api.delete<unknown>(`admin/products/${id}/`)
  if (status === 204 || typeof data !== "object" || data === null) {
    return { deactivated: false, detail: null }
  }
  const body = data as { detail?: string; deactivated?: boolean }
  return { deactivated: body.deactivated === true, detail: body.detail ?? null }
}

// ---------- Pedidos ----------
export type AdminOrderQuery = {
  page?: number
  search?: string
  status?: string // "PAID" | "PENDING" | "FAILED"
  ordering?: string
}

export async function getAdminOrders(
  query: AdminOrderQuery
): Promise<PaginatedResponse<AdminOrder>> {
  const { data } = await api.get<PaginatedResponse<AdminOrder>>("admin/orders/", {
    params: clean(query),
  })
  return data
}

// ---------- Clientes ----------
export type AdminCustomerQuery = {
  page?: number
  search?: string
  is_active?: string // "true" | "false"
  ordering?: string
}

export async function getAdminCustomers(
  query: AdminCustomerQuery
): Promise<PaginatedResponse<AdminCustomer>> {
  const { data } = await api.get<PaginatedResponse<AdminCustomer>>("admin/customers/", {
    params: clean(query),
  })
  return data
}

// Un administrador solo puede activar o desactivar la cuenta (el backend ignora el resto)
export async function setCustomerActive(id: number, isActive: boolean): Promise<AdminCustomer> {
  const { data } = await api.patch<AdminCustomer>(`admin/customers/${id}/`, {
    is_active: isActive,
  })
  return data
}

// ---------- Marketing: promociones ----------
export type AdminPromotionQuery = {
  page?: number
  search?: string
  status?: string // "active" | "scheduled" | "expired" | "paused"
  ordering?: string
}

export async function getAdminPromotions(
  query: AdminPromotionQuery
): Promise<PaginatedResponse<AdminPromotion>> {
  const { data } = await api.get<PaginatedResponse<AdminPromotion>>("admin/promotions/", {
    params: clean(query),
  })
  return data
}

// Cuántas promociones hay en cada estado (para las tarjetas de resumen)
export async function getAdminPromotionSummary(): Promise<AdminPromotionSummary> {
  const { data } = await api.get<AdminPromotionSummary>("admin/promotions/summary/")
  return data
}

export async function createAdminPromotion(
  payload: AdminPromotionPayload
): Promise<AdminPromotion> {
  const { data } = await api.post<AdminPromotion>("admin/promotions/", payload)
  return data
}

// Edición parcial: sirve para guardar el formulario y para pausar o activar (solo is_active)
export async function updateAdminPromotion(
  id: number,
  payload: Partial<AdminPromotionPayload>
): Promise<AdminPromotion> {
  const { data } = await api.patch<AdminPromotion>(`admin/promotions/${id}/`, payload)
  return data
}

export async function deleteAdminPromotion(id: number): Promise<void> {
  await api.delete(`admin/promotions/${id}/`)
}

// ---------- Marketing: cupones ----------
export type AdminCouponQuery = {
  page?: number
  search?: string
  status?: string // "active" | "scheduled" | "expired" | "exhausted" | "paused"
  discount_type?: string // "PERCENT" | "FIXED"
  ordering?: string
}

export async function getAdminCoupons(
  query: AdminCouponQuery
): Promise<PaginatedResponse<AdminCoupon>> {
  const { data } = await api.get<PaginatedResponse<AdminCoupon>>("admin/coupons/", {
    params: clean(query),
  })
  return data
}

// Cupones por estado, canjes y soles descontados (para las tarjetas de resumen)
export async function getAdminCouponSummary(): Promise<AdminCouponSummary> {
  const { data } = await api.get<AdminCouponSummary>("admin/coupons/summary/")
  return data
}

export async function createAdminCoupon(payload: AdminCouponPayload): Promise<AdminCoupon> {
  const { data } = await api.post<AdminCoupon>("admin/coupons/", payload)
  return data
}

// Edición parcial: sirve para guardar el formulario y para pausar o activar (solo is_active)
export async function updateAdminCoupon(
  id: number,
  payload: Partial<AdminCouponPayload>
): Promise<AdminCoupon> {
  const { data } = await api.patch<AdminCoupon>(`admin/coupons/${id}/`, payload)
  return data
}

export async function deleteAdminCoupon(id: number): Promise<void> {
  await api.delete(`admin/coupons/${id}/`)
}