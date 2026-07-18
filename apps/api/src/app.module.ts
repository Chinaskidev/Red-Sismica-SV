import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { PrismaModule } from './prisma/prisma.module'
import { ReportesModule } from './reportes/reportes.module'
import { SmsModule } from './sms/sms.module'

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: '.env' }),
    PrismaModule,
    ReportesModule,
    SmsModule,
  ],
})
export class AppModule { }


