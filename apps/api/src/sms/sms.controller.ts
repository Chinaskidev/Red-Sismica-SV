import { Body, Controller, Header, HttpCode, Post, UseGuards } from '@nestjs/common'
import { SmsParserService } from './sms-parser.service'
import { ReportesService } from '../reportes/reportes.service'
import { TwilioGuard } from './twilio.guard'

interface CuerpoWebhookTwilio {
  Body: string
  From: string
}

@Controller('sms')
export class SmsController {
  constructor(
    private readonly parser: SmsParserService,
    private readonly reportes: ReportesService,
  ) { }

  @Post('webhook')
  @UseGuards(TwilioGuard)
  @HttpCode(200)
  @Header('Content-Type', 'text/xml')
  async recibirSms(@Body() body: CuerpoWebhookTwilio): Promise<string> {
    const dto = this.parser.parsear(body.Body, body.From)
    await this.reportes.crearDesdeSms(dto)

    return '<?xml version="1.0" encoding="UTF-8"?><Response></Response>'
  }
}
