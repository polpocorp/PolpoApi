import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { UsersModule } from '../users/users.module';
import { SupplierController } from './supplier.controller';
import { SupplierService } from './supplier.service';

@Module({
  imports: [AuthModule, UsersModule],
  controllers: [SupplierController],
  providers: [SupplierService],
})
export class SupplierModule {}
