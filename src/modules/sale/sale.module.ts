import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { UsersModule } from '../users/users.module';
import { SaleController } from './sale.controller';
import { SaleService } from './sale.service';

@Module({
  imports: [AuthModule, UsersModule],
  controllers: [SaleController],
  providers: [SaleService],
})
export class SaleModule {}
