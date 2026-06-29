---
name: sms-parser
description: >
  Skill para trabajar en la integración Twilio y el parser de SMS de sismos-sv.
  Usá este skill cuando trabajes en SmsModule, TwilioGuard, SmsParserService,
  el webhook POST /sms/webhook, o cualquier lógica de parsing de texto libre
  a reportes de emergencia. También se activa para discusiones sobre el formato
  del SMS, manejo de texto malformado, o validación de firma Twilio.
---

# Skill: Parser de SMS

## Contexto

El canal SMS es el más resiliente en un desastre — funciona con señal mínima cuando
los datos móviles ya cayeron. El parser convierte texto libre en un `CrearReporteDto`
válido. Si no puede parsear, guarda el texto raw como `tipo: OTRO`. Nunca descarta un SMS.

## Estructura del módulo

```
apps/api/src/sms/
├── sms.module.ts
├── sms.controller.ts
├── sms-parser.service.ts
├── twilio.guard.ts
└── twiml.helper.ts
```

## Formato SMS difundido al público

```
AYUDA [tipo] [ubicación]
AYUDA [tipo] [N] personas [ubicación]

Ejemplos válidos:
AYUDA ATRAPADO En la Zacamil
AYUDA HERIDOS Edificio 419 3 personas
AYUDA AGUA cerca de las canchas de futbol
AYUDA DESAPARECIDO Juan Pérez visto cerca del redondel zacamil
```

## Guard de validación Twilio

Este guard es obligatorio. Sin él el endpoint es un vector abierto.

```typescript
@Injectable()
export class TwilioGuard implements CanActivate {
  private readonly logger = new Logger(TwilioGuard.name)

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest()
    const firma = req.headers['x-twilio-signature'] as string
    const url = `${process.env.API_URL}/sms/webhook`

    const esValida = twilio.validateRequest(
      process.env.TWILIO_AUTH_TOKEN!,
      firma,
      url,
      req.body as Record<string, string>
    )

    if (!esValida) {
      this.logger.warn('Firma Twilio inválida — posible intento de spoofing', {
        ip: req.ip,
        url,
      })
      throw new UnauthorizedException('Firma Twilio inválida')
    }

    return true
  }
}
```

## SmsParserService

```typescript
@Injectable()
export class SmsParserService {
  private readonly KEYWORDS: Record<string, TipoNecesidad> = {
    atrapado: TipoNecesidad.ATRAPADO,
    herido: TipoNecesidad.MEDICO,
    heridos: TipoNecesidad.MEDICO,
    medico: TipoNecesidad.MEDICO,
    medicos: TipoNecesidad.MEDICO,
    agua: TipoNecesidad.AGUA,
    comida: TipoNecesidad.COMIDA,
    alimento: TipoNecesidad.COMIDA,
    alimentos: TipoNecesidad.COMIDA,
    refugio: TipoNecesidad.REFUGIO,
    albergue: TipoNecesidad.REFUGIO,
    desaparecido: TipoNecesidad.DESAPARECIDO,
    desaparecida: TipoNecesidad.DESAPARECIDO,
  }

  parsear(cuerpo: string, telefono: string): CrearReporteDto {
    const normalizado = cuerpo
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '') // quitar tildes para matching
      .replace(/^ayuda\s*/i, '')
      .trim()

    const tipo = this.detectarTipo(normalizado)
    const cantidadPersonas = this.detectarCantidad(normalizado)
    const textoUbicacion = this.extraerUbicacion(normalizado)

    return {
      tipo,
      textoUbicacion: textoUbicacion || cuerpo.trim(), // fallback al texto original
      cantidadPersonas,
      telefono,
      // descripcion guarda el SMS original para auditoría
      descripcion: cuerpo.trim(),
    }
  }

  private detectarTipo(texto: string): TipoNecesidad {
    for (const [keyword, tipo] of Object.entries(this.KEYWORDS)) {
      if (texto.includes(keyword)) return tipo
    }
    return TipoNecesidad.OTRO
  }

  private detectarCantidad(texto: string): number | undefined {
    const match = texto.match(/(\d+)\s*personas?/)
    return match ? parseInt(match[1], 10) : undefined
  }

  private extraerUbicacion(texto: string): string {
    let resultado = texto
    // Remover keywords de tipo
    for (const keyword of Object.keys(this.KEYWORDS)) {
      resultado = resultado.replace(new RegExp(`\\b${keyword}\\b`, 'gi'), '')
    }
    // Remover cantidad de personas
    resultado = resultado.replace(/\d+\s*personas?/gi, '')
    return resultado.trim()
  }
}
```

## Controller y respuesta TwiML

```typescript
@Controller('sms')
export class SmsController {
  constructor(
    private readonly parser: SmsParserService,
    private readonly reportes: ReportesService,
  ) {}

  @Post('webhook')
  @UseGuards(TwilioGuard)
  @HttpCode(200)
  async recibirSms(@Body() body: TwilioWebhookBody): Promise<string> {
    const dto = this.parser.parsear(body.Body, body.From)
    await this.reportes.crearDesdeSms(dto)

    // TwiML vacío — no respondemos al remitente para no generar costos
    return '<?xml version="1.0" encoding="UTF-8"?><Response></Response>'
  }
}
```

## Reglas de parsing

1. Si el SMS no tiene la palabra "AYUDA", procesarlo igual — en un desastre la gente
   no recuerda formatos
2. Nunca rechazar un SMS — si no se puede parsear, `tipo: OTRO` con texto raw en descripción
3. Las tildes no deben romper el matching — normalizar con NFD antes de comparar
4. El número de teléfono (`From` de Twilio) se guarda como `telefono` para seguimiento
5. El SMS original siempre va en `descripcion` para auditoría

## Variables de entorno requeridas

```bash
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_PHONE_NUMBER=
API_URL=https://api.sismos-sv.com  # usado para construir la URL del webhook
```

## Configuración en Twilio

El webhook debe apuntar a:
```
POST https://api.sismos-sv.com/sms/webhook
```

El vps en Hetzner provee HTTPS automático. El URL debe ser HTTPS — Twilio rechaza HTTP.
