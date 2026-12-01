import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { validate } from './config/env.validation.js';
import { HealthModule } from './modules/health/health.module.js';
import { PrismaModule } from './lib/prisma/prisma.module.js';
import { AuditModule } from './modules/audit/audit.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { UsersModule } from './modules/users/users.module.js';
import { CategoriesModule } from './modules/categories/categories.module.js';
import { SuppliersModule } from './modules/suppliers/suppliers.module.js';
import { ProductsModule } from './modules/products/products.module.js';
import { PurchasesModule } from './modules/purchases/purchases.module.js';
import { InventoryModule } from './modules/inventory/inventory.module.js';
import { WeighingModule } from './modules/weighing/weighing.module.js';
import { PosModule } from './modules/pos/pos.module.js';
import { WastageModule } from './modules/wastage/wastage.module.js';
import { NotificationsModule } from './modules/notifications/notifications.module.js';
import { ReportsModule } from './modules/reports/reports.module.js';
import { MLClientModule } from './lib/ml-client/ml-client.module.js';
import { ForecastsModule } from './modules/forecasts/forecasts.module.js';
import { ReplenishmentModule } from './modules/replenishment/replenishment.module.js';
import { SimulationModule } from './modules/simulation/simulation.module.js';
import { OpenAiModule } from './lib/openai/openai.module.js';
import { AssistantModule } from './modules/assistant/assistant.module.js';
import { RefundsModule } from './modules/refunds/refunds.module.js';
import { ThrottlerBehindProxyGuard } from './common/guards/throttler-behind-proxy.guard.js';
import { CsrfGuard } from './common/guards/csrf.guard.js';
import { AuthGuard } from './common/guards/auth.guard.js';
import { RolesGuard } from './common/guards/roles.guard.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate,
      envFilePath: process.env.NODE_ENV === 'test' ? ['.env.test', '.env'] : ['.env', '.env.local'],
    }),
    ThrottlerModule.forRoot([
      {
        ttl: 60000,
        limit: 100,
      },
    ]),
    HealthModule,
    PrismaModule,
    AuditModule,
    AuthModule,
    UsersModule,
    CategoriesModule,
    SuppliersModule,
    ProductsModule,
    PurchasesModule,
    InventoryModule,
    WeighingModule,
    PosModule,
    WastageModule,
    NotificationsModule,
    ReportsModule,
    MLClientModule,
    ForecastsModule,
    ReplenishmentModule,
    SimulationModule,
    OpenAiModule,
    AssistantModule,
    RefundsModule,
  ],
  providers: [
    // 1. Rate limiting guard with proxy tracker support (ThrottlerBehindProxyGuard)
    {
      provide: APP_GUARD,
      useClass: ThrottlerBehindProxyGuard,
    },
    // 2. Anti-CSRF guard on state-changing requests (CsrfGuard)
    {
      provide: APP_GUARD,
      useClass: CsrfGuard,
    },
    // 3. Authentication guard (AuthGuard)
    {
      provide: APP_GUARD,
      useClass: AuthGuard,
    },
    // 4. Role-based access control guard (RolesGuard - Deny-by-Default)
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
  ],
})
export class AppModule {}
