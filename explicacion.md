# Explicación del Frontend — sismos-sv MVP

## Infraestructura

### `next.config.ts` — headers de seguridad

```typescript
headers: async () => [{
  source: "/(.*)",
  headers: [
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Content-Security-Policy", value: "..." },
  ],
}]
```

**Por qué así:** Estos son los 4 headers mínimos que pide el AGENT-SEGURIDAD. Van aplicados a todas las rutas con `/(.*)`.

- **X-Frame-Options: DENY** — evita clickjacking. Nadie puede embeber tu sitio en un iframe, lo cual en contexto de emergencia importa: alguien podría crear un sitio falso que incruste tu mapa y engañar usuarios.
- **X-Content-Type-Options: nosniff** — el navegador no adivina el MIME type de los archivos. Si alguien sube un archivo malicioso, el browser no lo ejecuta como script.
- **Referrer-Policy** — solo envía el referrer cuando navegas dentro del mismo origen. No filtra URLs internas a terceros.
- **CSP** — es el más importante. Define qué fuentes de contenido puede cargar el browser.

El CSP que armé:

```
default-src 'self';
script-src 'self' 'unsafe-inline' 'unsafe-eval';
style-src 'self' 'unsafe-inline';
img-src 'self' data: https://*.tile.openstreetmap.org;
connect-src 'self' https://*.supabase.co;
ws-src 'self' wss://*.supabase.co;
```

- `img-src` permite tiles de OpenStreetMap — sin esto el mapa se ve gris
- `connect-src` permite fetch a Supabase
- `ws-src` permite WebSockets para Realtime
- `'unsafe-inline'` y `'unsafe-eval'` en scripts — esto es lo que más me gustaría sacar. Next.js con Turbopack inyecta estilos y scripts inline en desarrollo. En producción se podría afinar más con nonces, pero eso requiere configuración adicional de Next que no vale la pena para el MVP.

**¿Hay forma mejor?** Sí — CSP con nonces por request. Next.js lo soporta nativamente con `headers()` + `generateNonce`, pero agrega complejidad. Para el MVP esto está bien, lo dejaría así y lo mejoraría en Fase 3 cuando haya auth.

### `layout.tsx` — lang es, dark theme

```typescript
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#dc2626",
};
```

**Por qué así:**

- `lang="es"` — accesibilidad y SEO. Los screen readers leen en español, Google indexa correctamente.
- `maximumScale: 1` — previene zoom accidental en mobile cuando alguien presiona botones de emergencia con los dedos temblando. Es un tradeoff: sacrificás accesibilidad (usuarios con baja visión no pueden hacer pinch-zoom) pero ganás usabilidad en pánico. Para un app de emergencia lo priorizo.
- `themeColor: "#dc2626"` (rojo) — la barra del browser en mobile se ve roja, refuerza que es una app de emergencia.
- Dark theme por defecto — en un desastre real puede que no haya luz, pantalla oscura consume menos batería en OLED y menos fatiga visual.

**¿Mejor forma?** El `maximumScale: 1` es discutible. Si te importa accesibilidad WCAG, sacalo. Pero para este contexto específico lo dejaría.

Quité las fuentes Geist de Google Fonts que venían por defecto — cada fuente externa es un request adicional y una dependencia de terceros. En emergencia, menos requests = mejor. Usé Arial/Helvetica del sistema.

### `globals.css`

```css
@import "tailwindcss";
@import "leaflet/dist/leaflet.css";
```

**Por qué así:** El CSS de Leaflet tiene que cargarse sí o sí para que el mapa se vea bien (controles, popups, markers). La alternativa es importarlo dinámicamente en el componente, pero eso causa un flash donde el mapa se ve mal por un instante. En `globals.css` se carga una sola vez al inicio.

**¿Mejor forma?** Algunos prefieren importar `leaflet/dist/leaflet.css` dentro del componente del mapa con `import 'leaflet/dist/leaflet.css'` para que solo se cargue cuando se usa el mapa. Pero como el mapa es la página principal, no hay ganancia real. Lo dejaría así.

### `.env.local` y `.env.example`

**Por qué así:**

- `.env.local` en `apps/web/` — Next.js lo lee automáticamente, no necesita configuración extra. Solo tiene las 3 vars `NEXT_PUBLIC_*`.
- `.env.example` en la raíz del monorepo — documenta TODAS las vars del proyecto (API + web + Twilio). Así alguien que clona el repo ve de un vistazo todo lo que necesita configurar.
- `.env.local` está en `.gitignore` (verifiqué las líneas 9-11), así que no se commitea.
- Las `NEXT_PUBLIC_*` van separadas de las del backend. **Crítico:** `SUPABASE_SERVICE_KEY` nunca tiene prefijo `NEXT_PUBLIC_` — si lo tuviera, sería visible en el browser y cualquiera podría bypassear el backend.

**¿Mejor forma?** Se podría agregar validación de vars en startup (ej: `if (!process.env.NEXT_PUBLIC_API_URL) throw new Error(...)`) pero Next.js maneja esto mal porque evalúa las vars en build time. Para el MVP, que falle silenciosamente con el fallback a `localhost:3001` está bien.

## Mapa en tiempo real

### `src/lib/supabase.ts` — cliente lazy

```typescript
export function getSupabase(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;
  if (!cliente) {
    cliente = createClient(url, anonKey);
  }
  return cliente;
}
```

**Por qué así:** Como no tenés las keys todavía, hice que el cliente se inicialice lazy. Si las vars no existen, retorna `null` y el hook sabe que no hay Realtime — solo hace fetch inicial. Cuando agregues las keys, Realtime empieza a funcionar sin cambiar nada del código.

El patrón singleton (`if (!cliente)`) evita crear múltiples instancias del cliente Supabase, que sería innecesario y abriría múltiples conexiones WebSocket.

**¿Mejor forma?** Se podría usar el `@supabase/ssr` package en lugar de `@supabase/supabase-js` directo, que maneja cookies y sesiones. Pero como por ahora no hay auth en el frontend y solo usamos Realtime (anon key pública), `supabase-js` es suficiente. Cuando agregués auth en Fase 3, migrar a `@supabase/ssr` sería lo correcto.

### `use-reportes-en-vivo.ts` — hook

```typescript
fetch(`${API_URL}/reportes`)
  .then(...)  // carga inicial

const supabase = getSupabase();
if (supabase) {
  canal = supabase.channel("reportes-en-vivo")
    .on("postgres_changes", { event: "INSERT", ... }, ...)
    .on("postgres_changes", { event: "UPDATE", ... }, ...)
    .subscribe();
}
```

**Por qué así:**

- **Fetch inicial + Realtime:** El Realtime solo recibe cambios NUEVOS (inserts/updates después de que te suscribiste). Si solo usás Realtime, al abrir el mapa no ves los reportes que ya existían. Por eso primero hacés `GET /reportes` para cargar el estado actual, y después te suscribís para recibir actualizaciones.
- **`cancelado` flag:** Evita hacer `setState` después de que el componente se desmontó. Si el usuario navega a `/reportar` y vuelve rápido, sin esto React tiraría un warning de "memory leak" (aunque en React 18+ ya no es error, sigue siendo mala práctica).
- **`event: "DELETE"` no se maneja** — porque la regla del proyecto dice "nunca borrar reportes, solo cambiar estado a RESUELTO". Los deletes no deberían existir.

**¿Mejor forma?** Sí, hay un par de cosas:

1. **Polling como fallback:** Si Supabase no está configurado, el mapa muestra los reportes del fetch inicial pero nunca se actualiza. Se podría agregar polling cada 30s como fallback. Pero agrega complejidad y para el MVP no vale la pena — cuando tengas las keys de Supabase, Realtime cubre eso.
2. **Re-fetch on reconnect:** Si el WebSocket se cae y se reconecta, podrías perder updates del medio. Supabase maneja reconexión automática, pero no garantiza que no te perdiste eventos. Una mejora sería re-hacer el fetch cuando el canal pasa a `SUBSCRIBED` después de estar `CHANNEL_ERROR`. Lo dejaría para una iteración futura.
3. **El hook re-fetchea en cada mount:** Si el usuario va y viene entre `/` y `/reportar`, hace un fetch cada vez. Se podría cachear con SWR o React Query, pero agrega una dependencia. Para el MVP, innecesario.

### `marcador-reporte.tsx` — íconos

```typescript
const ICONOS: Record<TipoNecesidad, { emoji: string; color: string }> = {
  [TipoNecesidad.ATRAPADO]: { emoji: "🆘", color: "#ef4444" }, // rojo
  ...
}
```

**Por qué así:**

- **Emojis en lugar de íconos SVG:** Los emojis son universales, no requieren assets adicionales, y funcionan en cualquier dispositivo. En una emergencia, un 🆘 rojo se entiende al instante sin importar el idioma.
- **Colores con semántica:** Rojo = máxima urgencia (atrapado), naranja = urgencia alta (médico), amarillo = moderada (comida), gris = informativo (desaparecido, otro).
- **`L.divIcon` en lugar de `L.icon`:** `divIcon` usa HTML/CSS en lugar de imágenes. Más liviano, más flexible, y los emojis se renderizan nativamente.
- **Forma de pin:** `border-radius: 50% 50% 50% 0` con `rotate(-45deg)` crea la forma clásica de marcador de mapa. El `iconAnchor: [18, 36]` posiciona la punta del pin en las coordenadas exactas.

**¿Mejor forma?** Los emojis pueden renderizarse diferente en distintos OS (Apple vs Google vs Windows). Si querés consistencia visual total, usar SVGs propios. Pero para un MVP de emergencia donde la velocidad de implementación importa, los emojis están bien.

### `panel-filtros.tsx`

**Por qué así:**

- **Toggle, no multi-select:** Un solo tipo activo a la vez. Si alguien quiere ver solo "ATRAPADO", lo selecciona; si lo vuelve a tocar, se limpia el filtro. Es más simple mentalmente que checkboxes.
- **Estados visibles por separado** abajo, con border-top que los separa visualmente de los tipos.
- **`z-[1000]`:** Leaflet usa z-indexes hasta ~700. El panel necesita estar por encima.

**¿Mejor forma?** Se podría hacer multi-select (ver varios tipos a la vez). Pero para un mapa de emergencia donde lo común es "quiero ver solo los atrapados" o "ver todo", el toggle simple es más rápido. Lo dejaría así.

### `mapa-reportes.tsx` — componente Leaflet

```typescript
useEffect(() => {
  if (!contenedorRef.current || mapaRef.current) return;
  const mapa = L.map(contenedorRef.current, {...});
  // ...
  return () => { mapa.remove(); };
}, []);
```

**Por qué así:**

- **Refs para Leaflet:** Leaflet manipula el DOM directamente. React no sabe que existe. Por eso uso `useRef` para el contenedor (`contenedorRef`) y para la instancia del mapa (`mapaRef`). Esto evita que React y Leaflet peleen por el control del DOM.
- **`if (!contenedorRef.current || mapaRef.current) return`** — la guarda doble: si no hay contenedor, no hace nada; si ya existe el mapa, no lo recrea. Sin esto, en desarrollo con React StrictMode (que monta dos veces), se crearían dos mapas superpuestos.
- **`mapa.remove()` en cleanup:** destruye el mapa y limpia event listeners cuando el componente se desmonta. Sin esto, quedan zombies en memoria.
- **`capaMarcadoresRef`:** En lugar de agregar/eliminar marcadores uno por uno, uso un `LayerGroup`. Cuando cambian los filtros, `clearLayers()` borra todo y lo reconstruye. Es más simple que trackear marcadores individuales.
- **`useMemo` para filtrados:** Recalcula la lista filtrada solo cuando cambian `reportes` o `filtro`. Sin memo, se filtraría en cada render.
- **Centro en El Salvador:** `[13.7942, -88.8965]` con zoom 9 cubre todo el país.

**¿Mejor forma:**

1. **Clustering:** Cuando haya cientos de reportes, los marcadores se van a superponer y no se va a poder ver nada. `leaflet.markercluster` agrupa marcadores cercanos. Pero es una dependencia extra y el MVP no tiene suficientes reportes para justificarla todavía.
2. **El segundo `useEffect` depende de `reportesFiltrados`:** Cada vez que llega un reporte nuevo via Realtime, se borran y recrean TODOS los marcadores. Con 50 reportes es imperceptible, con 500 podría notarse. Una optimización sería diffing (solo agregar/eliminar los que cambiaron), pero es significativamente más complejo. Para el MVP, `clearLayers()` + rebuild está bien.

### `mapa-reportes-client.tsx` — wrapper

```typescript
"use client";
const MapaReportes = dynamic(() => import("./mapa-reportes"), { ssr: false, ... });
```

**Por qué así:** Next.js 16 cambió la regla — `ssr: false` en `next/dynamic` ya no se permite dentro de Server Components. Antes podías hacer el dynamic import directo en `page.tsx` (Server Component). Ahora necesitás un Client Component intermedio que haga el dynamic import.

El wrapper es un patrón común: el Server Component (`page.tsx`) importa el wrapper (Client), y el wrapper importa el mapa con `ssr: false`.

**¿Mejor forma?** No realmente — es la forma correcta en Next 16. La alternativa sería hacer todo `page.tsx` un Client Component con `"use client"`, pero eso pierde los beneficios de Server Components (metadata, streaming). El wrapper es la solución idiomática.

## Formulario

### `selector-tipo.tsx`

```typescript
<button className="grid grid-cols-2 gap-3">
```

**Por qué así:**

- **Grid 2 columnas:** En mobile, botones grandes que se tocan fácil con el pulgar. 7 opciones en 2 columnas = 4 filas, entra en pantalla sin scroll en la mayoría de dispositivos.
- **No dropdown:** Un `<select>` requiere precisión. Botones grandes con emoji se identifican al instante. En pánico, alguien presiona 🆘 sin leer texto.
- **Border + bg change on select:** feedback visual claro de qué está seleccionado.

**¿Mejor forma?** Los 7 tipos caben bien en grid de 2. Si hubiera más, convendría un grid de 3 o un scroll horizontal. Pero con 7 está bien.

### `formulario-reporte.tsx`

```typescript
useEffect(() => {
  navigator.geolocation.getCurrentPosition(
    (pos) => { setCoordenadas({...}); setGpsEstado("ok"); },
    () => setGpsEstado("falla"),
    { timeout: 5000 }
  );
}, []);
```

**Por qué así:**

- **GPS automático al cargar:** El usuario no debería tener que pensar en activar GPS. Si falla, el campo de texto es el fallback. El `timeout: 5000` evita que quede esperando indefinidamente.
- **`gpsEstado` con 3 estados:** "esperando" (cargando), "ok" (coordenadas obtenidas), "falla" (usar texto). Feedback claro de qué está pasando.
- **`puedeEnviar`:** Solo habilita el botón si hay tipo + ubicación (GPS o texto). Previene envíos incompletos.
- **Pantalla de éxito:** después de enviar, muestra confirmación y botón para volver al mapa. En emergencia, saber que el reporte se envió es crítico — el peor UX sería silencio.
- **`maxLength` en todos los campos:** coincide con las validaciones del backend (200 texto, 500 descripción). No tiene sentido dejar escribir más de lo que el backend acepta.
- **`cantidadPersonas` como string, convertido a Number al enviar:** Si lo guardo como number, el input vacío se convierte en `0` o `NaN`. Como string, el campo vacío significa "no especificado" y se envía como `undefined`.

**¿Mejor forma:**

1. **No hay validación de teléfono en el cliente:** El backend valida con `@IsPhoneNumber()`, pero el frontend no valida antes de enviar. Se podría agregar, pero la validación de números de teléfono es compleja (formatos internacionales) y el backend ya la hace. Mejor mostrar el error del backend.
2. **No hay debounce en el botón de enviar:** Si alguien hace doble tap rápido, podría enviar dos reportes. El `disabled` durante `enviando` lo previene, pero el rate limit del backend (5 requests/10min) es la verdadera protección.
3. **El formulario no se resetea:** después del éxito, si el usuario vuelve atrás, los campos siguen llenos. Se podría limpiar en el `enviar` exitoso. Menor prioridad.

## Páginas

### `page.tsx` (home)

```typescript
export default function Home() {
  return (
    <main>
      <header>...</header>
      <div className="flex-1"><MapaReportesClient /></div>
    </main>
  );
}
```

**Por qué así:** Server Component — no necesita `"use client"`. El header con el botón "+ Reportar" es un `<a>` simple (link estático, no necesita `next/link` porque no hay state que preservar). El mapa va en un wrapper que sí es Client Component.

### `reportar/page.tsx`

**Por qué así:** Server Component con `metadata` separada (buen para SEO). El `FormularioReporte` es el único Client Component. El link "← Volver al mapa" usa `next/link` (el linter lo exige para navegación interna).

**¿Mejor forma?** El header del formulario podría ser un componente compartido con el home. Pero por ahora son dos headers diferentes (uno tiene "Volver", otro tiene "Reportar") y no vale la pena abstraer.

---

En resumen: para un MVP de emergencia, las decisiones priorizan **simplicidad, velocidad de implementación y resiliencia**. Las áreas con más margen de mejora son clustering de marcadores (cuando haya volumen), polling fallback (si Supabase no está), y afinar el CSP con nonces. Pero ninguna de esas es bloqueante para validar el MVP.
