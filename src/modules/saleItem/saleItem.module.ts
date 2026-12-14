import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { SaleItemController } from './saleItem.controller';
import { SaleItemService } from './saleItem.service';

@Module({
  imports: [AuthModule],
  controllers: [SaleItemController],
  providers: [SaleItemService],
})
export class SaleItemModule {}
