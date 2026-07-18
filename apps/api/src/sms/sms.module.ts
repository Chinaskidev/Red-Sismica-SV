import { Module } from '@nestjs/common'
import { SmsController } from './sms.controller'
import { SmsParserService } from './sms-parser.service'
import { TwilioGuard } from './twilio.guard'
import { ReportesModule } from '../reportes/reportes.module'

@Module({
  imports: [ReportesModule],
  controllers: [SmsController],
  providers: [SmsParserService, TwilioGuard],
})
export class SmsModule { }
