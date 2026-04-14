import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.enableCors();

  const port = Number(process.env.APP_PORT || 3001);
  await app.listen(port);

  console.log(`Backend iniciado en http://localhost:${port}`);
}
bootstrap();
