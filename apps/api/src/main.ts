import { NestFactory } from '@nestjs/core'
import { ValidationPipe } from '@nestjs/common'
import { NestExpressApplication } from '@nestjs/platform-express'
import { AppModule } from './app.module'

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule)

  // Detrás del reverse proxy del VPS: req.ip lee X-Forwarded-For del primer salto
  app.set('trust proxy', 1)

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    })
  )

  app.enableCors({
    origin: process.env.WEB_URL,
    methods: ['GET', 'POST'],
    allowedHeaders: ['Content-Type'],
  })

  app.enableShutdownHooks()

  await app.listen(process.env.PORT ?? 3000)
}
bootstrap()
