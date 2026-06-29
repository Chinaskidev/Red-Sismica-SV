---
name: mapa-tiempo-real
description: >
  Skill para trabajar en el mapa de emergencias en tiempo real de sismos-sv.
  Usá este skill cuando trabajes en el componente MapaReportes, la suscripción
  a Supabase Realtime, clustering de markers en Leaflet, el formulario de reporte
  web, la configuración PWA offline, o cualquier componente del frontend relacionado
  con visualización de reportes en el mapa. También se activa para discusiones sobre
  caché de tiles offline, filtros del mapa, o íconos por tipo de necesidad.
---

# Skill: Mapa en Tiempo Real

## Contexto

El mapa es la interfaz principal para coordinadores de emergencias. Muestra reportes
activos en tiempo real via Supabase Realtime. Leaflet con OpenStreetMap porque es
gratuito, open source, y los tiles se pueden cachear offline.

## Restricción crítica de Leaflet en Next.js

Leaflet no funciona en SSR. Todo componente que use Leaflet DEBE:

```typescript
// En el Server Component o layout que lo importa
const MapaReportes = dynamic(
  () => import('@/components/mapa/mapa-reportes'),
  {
    ssr: false,
    loading: () => (
      <div className="h-full w-full flex items-center justify-center bg-zinc-900">
        <p className="text-zinc-400">Cargando mapa...</p>
      </div>
    ),
  }
)
```

Sin `ssr: false` el build explota con `window is not defined`.

## Estructura de componentes

```
apps/web/src/
├── app/
│   ├── page.tsx                    # Server Component — layout principal
│   └── reportar/
│       └── page.tsx                # formulario de reporte
└── components/
    ├── mapa/
    │   ├── mapa-reportes.tsx       # Client Component — Leaflet
    │   ├── marcador-reporte.tsx    # ícono por tipo de necesidad
    │   └── panel-filtros.tsx       # filtros por tipo/estado
    └── formulario/
        ├── formulario-reporte.tsx  # Client Component — form de reporte
        └── selector-tipo.tsx       # botones grandes por tipo
```

## Suscripción Supabase Realtime

```typescript
'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import type { Reporte } from '@sismos-sv/types'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

export function useReportesEnVivo(filtro: FiltroReportes) {
  const [reportes, setReportes] = useState<Reporte[]>([])
  const [cargando, setCargando] = useState(true)

  useEffect(() => {
    // Carga inicial
    fetch(`${process.env.NEXT_PUBLIC_API_URL}/reportes?estado=ACTIVO`)
      .then(r => r.json())
      .then((datos: Reporte[]) => {
        setReportes(datos)
        setCargando(false)
      })

    // Suscripción realtime
    const canal = supabase
      .channel('reportes-en-vivo')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'reportes' },
        (payload) => {
          const nuevo = payload.new as Reporte
          setReportes(prev => [nuevo, ...prev])
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'reportes' },
        (payload) => {
          const actualizado = payload.new as Reporte
          setReportes(prev =>
            prev.map(r => r.id === actualizado.id ? actualizado : r)
          )
        }
      )
      .subscribe()

    return () => { supabase.removeChannel(canal) }
  }, [])

  return { reportes, cargando }
}
```

## Íconos por tipo de necesidad

```typescript
import { TipoNecesidad } from '@sismos-sv/types'
import L from 'leaflet'

const ICONOS: Record<TipoNecesidad, { emoji: string; color: string }> = {
  [TipoNecesidad.ATRAPADO]:     { emoji: '🆘', color: '#ef4444' }, // rojo — máxima urgencia
  [TipoNecesidad.MEDICO]:       { emoji: '🏥', color: '#f97316' }, // naranja
  [TipoNecesidad.AGUA]:         { emoji: '💧', color: '#3b82f6' }, // azul
  [TipoNecesidad.COMIDA]:       { emoji: '🍞', color: '#eab308' }, // amarillo
  [TipoNecesidad.REFUGIO]:      { emoji: '🏠', color: '#8b5cf6' }, // violeta
  [TipoNecesidad.DESAPARECIDO]: { emoji: '🔍', color: '#6b7280' }, // gris
  [TipoNecesidad.OTRO]:         { emoji: '📍', color: '#6b7280' }, // gris
}

export function crearIcono(tipo: TipoNecesidad): L.DivIcon {
  const { emoji, color } = ICONOS[tipo]
  return L.divIcon({
    html: `<div style="
      background: ${color};
      width: 36px; height: 36px;
      border-radius: 50% 50% 50% 0;
      transform: rotate(-45deg);
      display: flex; align-items: center; justify-content: center;
      border: 2px solid white;
      box-shadow: 0 2px 4px rgba(0,0,0,0.3);
    ">
      <span style="transform: rotate(45deg); font-size: 16px">${emoji}</span>
    </div>`,
    className: '',
    iconSize: [36, 36],
    iconAnchor: [18, 36],
    popupAnchor: [0, -36],
  })
}
```

## Formulario de reporte — mobile first

El formulario prioriza usabilidad en pánico con celular viejo:
- Botones grandes por tipo de necesidad (no dropdown)
- Geolocalización del browser con fallback a campo de texto
- Un solo tap para los tipos más comunes
- Sin campos obligatorios excepto `tipo`

```typescript
'use client'

export function FormularioReporte() {
  const [tipoSeleccionado, setTipoSeleccionado] = useState<TipoNecesidad | null>(null)
  const [ubicacionTexto, setUbicacionTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [coordenadas, setCoordenadas] = useState<{ lat: number; lng: number } | null>(null)

  const obtenerGps = () => {
    navigator.geolocation.getCurrentPosition(
      pos => setCoordenadas({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => {}, // fallo silencioso — el campo de texto es el fallback
      { timeout: 5000 }
    )
  }

  // Intentar GPS al cargar, no bloquear si falla
  useEffect(() => { obtenerGps() }, [])

  const enviar = async () => {
    if (!tipoSeleccionado) return
    setEnviando(true)

    try {
      await fetch(`${process.env.NEXT_PUBLIC_API_URL}/reportes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tipo: tipoSeleccionado,
          textoUbicacion: ubicacionTexto || undefined,
          ...coordenadas,
        }),
      })
      // redirigir a confirmación
    } catch {
      // mostrar error — no silencioso para el usuario
    } finally {
      setEnviando(false)
    }
  }
}
```

## PWA offline (fase 2)

Configurar en `next.config.ts` con `next-pwa`:

```typescript
import withPWA from 'next-pwa'

export default withPWA({
  dest: 'public',
  runtimeCaching: [
    {
      urlPattern: /^https:\/\/tile\.openstreetmap\.org\/.*/,
      handler: 'CacheFirst',
      options: {
        cacheName: 'osm-tiles',
        expiration: { maxEntries: 500, maxAgeSeconds: 7 * 24 * 60 * 60 },
      },
    },
  ],
})
```

Los tiles de OpenStreetMap se cachean con CacheFirst — el mapa funciona offline
con los tiles ya visitados.

## Centro del mapa por defecto

```typescript
// El Salvador centrado
const CENTRO_DEFAULT: [number, number] = [13.7942, -88.8965]
const ZOOM_DEFAULT = 9
```

## Variables de entorno requeridas

```bash
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
NEXT_PUBLIC_API_URL=http://localhost:3001
```
