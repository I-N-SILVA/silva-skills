/**
 * TEMPLATE, NestJS bootstrap. Global prefix + URI versioning so routes are
 * `/api/v1/*` (matches the CMS webhook + upload-provider paths in the
 * headless-cms skill). Init Core before the app starts serving.
 */
// import { NestFactory } from '@nestjs/core';
// import { VersioningType } from '@nestjs/common';
// import { AppModule } from './app.module';

// async function bootstrap() {
//   const app = await NestFactory.create(AppModule, { rawBody: true });
//   app.setGlobalPrefix('api');
//   app.enableVersioning({ type: VersioningType.URI }); // → /api/v1/...
//   await app.listen(process.env.PORT ?? 3000);
// }
// void bootstrap();

export {};
