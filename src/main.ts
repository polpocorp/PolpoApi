/* import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

let app: any;

async function getApp() {
  if (!app) {
    app = await NestFactory.create(AppModule);
    await app.init();
  }
  return app;
}

// Para Vercel (serverless)
export default async (req: any, res: any) => {
  const server = await getApp();
  const httpAdapter = server.getHttpAdapter().getInstance();
  httpAdapter(req, res);
};

// Para desarrollo local
async function bootstrap() {
  const localApp = await NestFactory.create(AppModule);
  await localApp.listen(process.env.PORT ?? 3000);
}

bootstrap();
 */
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import morgan = require('morgan');

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // 1. Habilitar CORS
  app.enableCors({
    origin: '*', // En desarrollo, puedes usar '*' para probar. En producción, usa tu URL: ['https://tu-app.vercel.app']
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    credentials: true,
  });

  // 2. Loggear peticiones (ahora verás los OPTIONS de CORS en tu consola)
  app.use(morgan('dev'));

  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
