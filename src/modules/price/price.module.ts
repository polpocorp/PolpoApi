import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PriceController } from './price.controller';
import { PriceService } from './price.service';

@Module({
  imports: [AuthModule],
  controllers: [PriceController],
  providers: [PriceService],
})
export class PriceModule {}
