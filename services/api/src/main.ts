import { APP_VERSION, createApp } from './bootstrap';

async function bootstrap() {
  const app = await createApp();
  const PORT = process.env.PORT ?? 3001;

  await app.listen(PORT);

  console.log(`🚀 Server running at: http://localhost:${PORT}/api/${APP_VERSION}`);
  console.log(`📚 Swagger docs at: http://localhost:${PORT}/api/${APP_VERSION}/docs`);
}
bootstrap();
