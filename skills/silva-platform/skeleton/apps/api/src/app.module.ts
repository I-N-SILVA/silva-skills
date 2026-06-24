/**
 * TEMPLATE, thin NestJS root module. This is ALL the backend app does:
 * initialize Core, then import domain modules from @yourorg/core/backend.
 * Controllers + services live in core, not here.
 */
// import { Module } from '@nestjs/common';
// import { CoreModule } from '@yourorg/core/nestjs';
// import { UsersModule, WebhooksModule } from '@yourorg/core/backend';
// import { buildCoreConfig } from './platform.backend';

// @Module({
//   imports: [
//     CoreModule.forRoot(buildCoreConfig()), // wires db/cache/storage/services
//     UsersModule,
//     WebhooksModule,
//   ],
//   controllers: [HealthController], // only health/root live in the app
// })
// export class AppModule {}

export const APP_MODULE_NOTE =
  'Replace with the commented NestJS module above once @nestjs/* is installed.';
