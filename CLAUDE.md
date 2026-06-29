# CLAUDE.md — sismos-sv

## Contexto del proyecto

Sistema de reporte de emergencias en tiempo real para El Salvador. Permite a ciudadanos reportar necesidades durante desastres naturales (terremotos, huracanes) via web o SMS. Los coordinadores de emergencias ven los reportes en un mapa en vivo.

Proyecto bajo Yultic. Stack monorepo con Turborepo + pnpm.

## Estructura
sismos-sv/

├── apps/

│   ├── api/          # NestJS — REST API + webhook SMS

│   └── web/          # Next.js 14 App Router — PWA

├── packages/

│   ├── types/        # Tipos y enums compartidos (@sismos-sv/types)

│   └── utils/        # Validaciones y parsers compartidos

├── turbo.json

├── pnpm-workspace.yaml

└── docker-compose.yml

## Stack

| Capa | Tecnología |
|---|---|
| Backend | NestJS + Prisma |
| Frontend | Next.js 16.2.9 App Router + Tailwind CSS |
| Base de datos | PostgreSQL via Supabase |
| Realtime | Supabase Realtime (WebSockets) |
| SMS | Twilio |
| Mapas | Leaflet + OpenStreetMap |
| Deploy API | Hetzner |
| Deploy Web | Vercel | (quizas o si no usare el vps para que despegue todo junto)
| Package manager | pnpm con workspaces |

## Lenguaje

Todo el código se escribe en español: nombres de variables, funciones, clases, modelos, enums, DTOs y comentarios. Las palabras reservadas del lenguaje (class, interface, return, etc.) permanecen en inglés. Los valores que van a la base de datos usan @map en Prisma para mantener snake_case estándar en PostgreSQL.

Ejemplos:
- `Reporte`, `TipoNecesidad`, `EstadoReporte` — correcto
- `Report`, `NeedType`, `ReportStatus` — incorrecto en este proyecto

## Modelo de dominio

El modelo central es `Reporte`. Un reporte tiene:
- Ubicación: coordenadas GPS (lat/lng) o texto libre si no hay GPS
- Tipo de necesidad: ATRAPADO | MEDICO | AGUA | COMIDA | REFUGIO | DESAPARECIDO | OTRO
- Estado: ACTIVO | EN_ATENCION | RESUELTO
- Fuente: WEB | SMS
- Campos opcionales: descripción, cantidad de personas, teléfono de contacto

## Convenciones de código

### General
- TypeScript strict mode en todos los paquetes
- Sin `any` salvo justificación explícita en comentario
- Async/await, nunca callbacks o .then() encadenados
- No se agregan comentarios que repiten lo que el código ya dice

### NestJS (apps/api)
- Un módulo por dominio: `ReportesModule`, `SmsModule`, `SaludModule`
- Services contienen la lógica de negocio, Controllers solo reciben y delegan
- DTOs con class-validator para toda entrada externa
- PrismaService es global, no se instancia fuera de su módulo

### Next.js (apps/web)
- App Router únicamente, sin Pages Router
- Server Components por defecto, Client Components solo cuando se necesita interactividad
- Tailwind para estilos, sin CSS modules ni styled-components
- El mapa Leaflet va en un Client Component con dynamic import y ssr: false

### Paquetes compartidos
- `@sismos-sv/types` exporta todos los tipos, interfaces y enums del dominio
- `@sismos-sv/utils` exporta funciones puras sin dependencias de framework
- Se importan con `workspace:*` en package.json

## Variables de entorno

El archivo `.env.example` en el root tiene todas las variables necesarias. Nunca se commitea `.env`. Las variables del frontend van prefijadas con `NEXT_PUBLIC_`.

Variables críticas:
- `DATABASE_URL` — conexión Prisma a Supabase (pooled)
- `DIRECT_URL` — conexión directa para migraciones
- `SUPABASE_URL` y `SUPABASE_SERVICE_KEY` — para realtime desde el backend
- `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` — para el cliente web
- `TWILIO_*` — credenciales SMS (fase 2)

## Comandos

```bash
# Desde el root
pnpm dev              # levanta api y web en paralelo
pnpm build            # build de todos los apps
pnpm typecheck        # verifica tipos en todo el monorepo
pnpm lint             # lint en todo el monorepo

# Desde apps/api
pnpm prisma migrate dev --name <nombre>   # nueva migración
pnpm prisma studio                        # explorar la DB
pnpm prisma generate                      # regenerar cliente después de cambios al schema
```

## Fases del proyecto

**Fase 1 — MVP (completo cuando este archivo existe)**
- [ ] Setup monorepo
- [ ] Schema Prisma + migración inicial
- [ ] POST /reportes — crear reporte desde web
- [ ] GET /reportes — listar con filtros
- [ ] Formulario web mobile-first
- [ ] Mapa Leaflet con reportes en tiempo real via Supabase Realtime

**Fase 2 — Resiliencia**
- [ ] PWA offline (service worker + cache de tiles del mapa)
- [ ] Webhook Twilio para reportes por SMS
- [ ] Parser de SMS en lenguaje natural
- [ ] Rate limiting con Redis

**Fase 3 — Operacional**
- [ ] Panel de coordinadores con autenticación
- [ ] Cambio de estado de reportes (ACTIVO → EN_ATENCION → RESUELTO)
- [ ] Notificaciones cuando un reporte cambia de estado
- [ ] Integración o documentación para DGPC / Cruz Roja SV

## Agentes especializados

Antes de trabajar en cualquier área del proyecto, leé el agente correspondiente
desde `.agents/`:

| Archivo | Cuándo leerlo |
|---|---|
| `.agents/AGENT.md` | Siempre — es el agente principal |
| `.agents/AGENT-SEGURIDAD.md` | Cualquier endpoint, guard, validación, o dato sensible |
| `.agents/AGENT-REVISION.md` | Antes de hacer un PR o revisar código existente |

## Skills disponibles

Leé el skill correspondiente antes de trabajar en cada módulo:

| Skill | Cuándo leerlo |
|---|---|
| `.claude/skills/reportes/SKILL.md` | ReportesModule, DTOs, queries Prisma sobre reportes |
| `.claude/skills/sms-parser/SKILL.md` | SmsModule, TwilioGuard, parser de texto |
| `.claude/skills/mapa-tiempo-real/SKILL.md` | Componentes Leaflet, Supabase Realtime, formulario web |
| `.claude/skills/seguridad/SKILL.md` | Rate limiting, RLS, CORS, hardening general |

**Regla:** no escribas código en un módulo sin haber leído su skill primero.

## Decisiones de arquitectura

**¿Por qué Supabase?** PostgreSQL real con Realtime WebSockets out of the box. Evita implementar pub/sub manualmente para el mapa en vivo.

**¿Por qué monorepo?** El tipo `CrearReporteDto` lo necesitan tanto el frontend como el backend. Sin monorepo se duplica o se pierde el tipado end-to-end.

**¿Por qué SMS como canal?** En un desastre real los datos móviles caen primero. SMS sobrevive con señal mínima. Es el canal más resiliente disponible en El Salvador.

**¿Por qué Leaflet y no Google Maps?** Gratuito, open source, funciona con OpenStreetMap, los tiles se pueden cachear offline. Google Maps tiene límites de requests y costo.
