import { useEffect } from "react"

const SITE_NAME = "TechForge"

// Pone el título de la pestaña como "Título | TechForge" mientras la página está abierta.
// Al salir devuelve el título que había antes (en el Home, el de index.html).
// Si el título aún no se conoce (por ejemplo, un producto que está cargando), no cambia nada.
export function usePageTitle(title: string | null | undefined): void {
  useEffect(() => {
    if (!title) return
    const previous = document.title
    document.title = `${title} | ${SITE_NAME}`
    return () => {
      document.title = previous
    }
  }, [title])
}