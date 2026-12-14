import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { StockMovementController } from './stockMovement.controller';
import { StockMovementService } from './stockMovement.service';

@Module({
  imports: [AuthModule],
  controllers: [StockMovementController],
  providers: [StockMovementService],
})
export class StockMovementModule {}
