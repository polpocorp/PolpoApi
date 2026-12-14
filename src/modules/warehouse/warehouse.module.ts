import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { WarehouseController } from './warehouse.controller';
import { warehouseService } from './warehouse.service';

@Module({
  imports: [AuthModule],
  controllers: [WarehouseController],
  providers: [warehouseService],
})
export class WarehouseModule {}
