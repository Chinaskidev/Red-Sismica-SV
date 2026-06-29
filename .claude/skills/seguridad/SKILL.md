---
name: seguridad-sismos-sv
description: >
  Skill de seguridad para sismos-sv. Usá este skill cuando trabajes en rate limiting,
  validación de firma Twilio, Row Level Security en Supabase, CORS, headers de seguridad,
  manejo de IPs, sanitización de inputs, o cualquier aspecto de hardening del sistema.
  También se activa para auditorías de código, revisión de endpoints públicos, o discusiones
  sobre amenazas específicas al sistema de emergencias. Un ataque exitoso durante un desastre
  real tiene consecuencias humanas — este skill aplica criterio de seguridad sin excepciones.
---

# Skill: Seguridad sismos-sv

## Superficie de ataque

```
Internet
    │
    ├── POST /reportes          # sin auth — vector principal de abuso
    ├── GET /reportes           # público — no exponer datos sensibles
    ├── POST /sms/webhook       # debe validarse con firma Twilio
    ├── Supabase Realtime       # anon key pública — protegida por RLS
    └── Panel coordinadores     # único con auth real (fase 2)
```

## Rate Limiting

### En memoria (fase 1 —MVP)

```typescript
@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly store = new Map<string, number[]>()
  private readonly MAX = 5
  private readonly VENTANA_MS = 10 * 60 * 1000

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest()
    const clave = this.hashearIp(req.ip)
    const ahora = Date.now()

    const timestamps = (this.store.get(clave) ?? [])
      .filter(t => ahora - t < this.VENTANA_MS)

    if (timestamps.length >= this.MAX) {
      throw new HttpException(
        'Límite de reportes alcanzado. Intentá en 10 minutos.',
        HttpStatus.TOO_MANY_REQUESTS
      )
    }

    this.store.set(clave, [...timestamps, ahora])
    return true
  }

  private hashearIp(ip: string): string {
    return crypto.createHash('sha256').update(ip).digest('hex')
  }
}
```

### En Redis (fase 2 — producción)

```typescript
// Usar @nestjs/throttler con Redis store para sobrevivir reinicios
import { ThrottlerModule } from '@nestjs/throttler'
import { ThrottlerStorageRedisService } from 'nestjs-throttler-storage-redis'

ThrottlerModule.forRoot({
  throttlers: [{ ttl: 600, limit: 5 }],
  storage: new ThrottlerStorageRedisService(redisClient),
})
```

El webhook de Twilio NO tiene rate limiting agresivo — los SMS legítimos
pueden llegar en ráfagas durante el desastre.

## Validación de inputs

Todo campo externo tiene límites. Sin excepción.

| Campo | Validación |
|---|---|
| `lat` | `@Min(-90) @Max(90)` |
| `lng` | `@Min(-180) @Max(180)` |
| `textoUbicacion` | `@MaxLength(200)` |
| `descripcion` | `@MaxLength(500)` |
| `cantidadPersonas` | `@Min(1) @Max(1000)` |
| `telefono` | `@IsPhoneNumber()` |

`@MaxLength` en strings evita DoS por payloads masivos.

## Datos sensibles

`telefono` y `hashIp` nunca van en respuestas públicas.

```typescript
// Selección pública explícita — campos sensibles omitidos intencionalmente
private seleccionPublica() {
  return {
    id: true, creadoEn: true, lat: true, lng: true,
    textoUbicacion: true, tipo: true, descripcion: true,
    cantidadPersonas: true, estado: true, fuente: true,
    // telefono: false  ← omitido intencionalmente
    // hashIp: false    ← omitido intencionalmente
  }
}
```

## Row Level Security en Supabase

Estas políticas deben existir antes del primer deploy a producción.

```sql
-- Habilitar RLS en la tabla
ALTER TABLE reportes ENABLE ROW LEVEL SECURITY;

-- Lectura pública solo de reportes no resueltos
CREATE POLICY "lectura_publica"
ON reportes FOR SELECT
USING (estado != 'RESUELTO' OR auth.role() = 'service_role');

-- Solo el backend (service_role) puede insertar
CREATE POLICY "insercion_solo_backend"
ON reportes FOR INSERT
WITH CHECK (auth.role() = 'service_role');

-- Solo coordinadores autenticados pueden actualizar estado
CREATE POLICY "actualizacion_coordinadores"
ON reportes FOR UPDATE
USING (auth.role() = 'service_role');
```

Sin estas políticas, cualquier cliente puede insertar directamente
en Supabase bypasseando el backend y todo su rate limiting.

## CORS

```typescript
// main.ts
app.enableCors({
  origin: process.env.WEB_URL,
  methods: ['GET', 'POST'],
  allowedHeaders: ['Content-Type'],
  credentials: false,
})
```

Nunca `origin: '*'` en producción.

## Headers de seguridad (Next.js)

```typescript
// next.config.ts
headers: async () => [{
  source: '/(.*)',
  headers: [
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    {
      key: 'Content-Security-Policy',
      value: [
        "default-src 'self'",
        "script-src 'self' 'unsafe-inline'",
        "img-src 'self' data: https://*.tile.openstreetmap.org",
        "connect-src 'self' https://*.supabase.co wss://*.supabase.co",
      ].join('; ')
    },
  ],
}]
```

## Checklist pre-deploy

```bash
# Buscar credenciales hardcodeadas
git grep -iE "(secret|password|token|apikey|api_key)\s*=\s*['\"][^'\"]{8,}" -- '*.ts'

# Verificar .gitignore
grep -q "^\.env$" .gitignore || echo "ALERTA: .env no está en .gitignore"
```

- [ ] Sin credenciales en código
- [ ] `.env` en `.gitignore`
- [ ] RLS habilitado en Supabase
- [ ] `SUPABASE_SERVICE_KEY` solo en backend (sin `NEXT_PUBLIC_`)
- [ ] Rate limiting activo en `POST /reportes`
- [ ] TwilioGuard activo en `POST /sms/webhook`
- [ ] CORS con origin específico
- [ ] Headers de seguridad en Next.js
- [ ] `telefono` y `hashIp` excluidos de respuestas públicas
- [ ] SSL en `DATABASE_URL` (no `?sslmode=disable`)

## Amenazas específicas al dominio

**Sabotaje de reportes durante desastre:** inundar el mapa con reportes falsos
para confundir coordinadores. Mitigación: rate limiting + panel de moderación accesible.

**Exfiltración de teléfonos:** los números son datos personales. Mitigación: nunca
en respuestas públicas, solo visible para coordinadores autenticados.

**Inyección via SMS:** texto libre que llega al parser. Mitigación: se almacena
como texto plano, nunca se renderiza como HTML sin sanitizar.

**DoS en momento crítico:** el sistema cae cuando más se necesita. Mitigación:
Hetzner auto-scaling + Supabase maneja carga de DB + frontend estático en Vercel.
