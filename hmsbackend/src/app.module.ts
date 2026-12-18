import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { AppController } from './app.controller';
import { DatabaseModule } from './database/database.module';
import { AuthGuard } from './common/auth';
import { AuthController } from './auth/auth.controller';
import { RoomsController } from './rooms/rooms.controller';
import { MediaController } from './rooms/media.controller';
import { ApplicationsController } from './applications/applications.controller';
import { TenantsController } from './tenants/tenants.controller';
import { BillsController, BillsService } from './bills/bills.controller';
import { PaymentsController } from './payments/payments.controller';
import { MaintenanceController } from './maintenance/maintenance.controller';
import { ComplaintsController } from './complaints/complaints.controller';
import { NotificationsController } from './notifications/notifications.controller';
import { SettingsController } from './settings/settings.controller';
import { ProfileController } from './profile/profile.controller';
import { UsersController } from './users/users.controller';
import { DashboardController } from './dashboard/dashboard.controller';

@Module({
  imports: [
    DatabaseModule,
    JwtModule.register({
      global: true,
      secret: process.env.JWT_SECRET ?? 'dev-only-change-me',
      signOptions: { expiresIn: '7d' },
    }),
  ],
  controllers: [
    AppController,
    AuthController,
    RoomsController,
    MediaController,
    ApplicationsController,
    TenantsController,
    BillsController,
    PaymentsController,
    MaintenanceController,
    ComplaintsController,
    NotificationsController,
    SettingsController,
    ProfileController,
    DashboardController,
    UsersController,
  ],
  providers: [BillsService, { provide: APP_GUARD, useClass: AuthGuard }],
})
export class AppModule {}
