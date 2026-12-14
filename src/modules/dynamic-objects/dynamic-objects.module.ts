import { Module } from '@nestjs/common';
import { DynamicObjectsService } from './dynamic-objects.service';
import { DynamicObjectsController } from './dynamic-objects.controller';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [AuthModule],
  controllers: [DynamicObjectsController],
  providers: [DynamicObjectsService],
  exports: [DynamicObjectsService], // si otros módulos lo necesitan
})
export class DynamicObjectsModule {}
