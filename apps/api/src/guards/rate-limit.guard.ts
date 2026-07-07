import { CanActivate, ExecutionContext, HttpException, HttpStatus, Injectable, Logger, OnModuleDestroy } from '@nestjs/common'
import * as crypto from 'crypto'

@Injectable()
export class RateLimitGuard implements CanActivate, OnModuleDestroy {
  private readonly logger = new Logger(RateLimitGuard.name)
  private readonly store = new Map<string, number[]>()
  private readonly MAX_REQUESTS = 5
  private readonly VENTANA_MS = 10 * 60 * 1000
  private readonly limpiador = setInterval(() => this.limpiar(), this.VENTANA_MS)

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest()
    const clave = this.hashearIp(req.ip)
    const ahora = Date.now()

    const timestamps = (this.store.get(clave) ?? []).filter(t => ahora - t < this.VENTANA_MS)

    if (timestamps.length >= this.MAX_REQUESTS) {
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

  private limpiar() {
    const ahora = Date.now()
    for (const [clave, timestamps] of this.store) {
      const vigentes = timestamps.filter(t => ahora - t < this.VENTANA_MS)
      if (vigentes.length === 0) {
        this.store.delete(clave)
      } else {
        this.store.set(clave, vigentes)
      }
    }
  }
  onModuleDestroy() {
    clearInterval(this.limpiador)
  }
}

