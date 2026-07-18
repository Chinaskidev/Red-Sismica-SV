import { CanActivate, ExecutionContext, Injectable, Logger, UnauthorizedException } from '@nestjs/common'
import * as twilio from 'twilio'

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
