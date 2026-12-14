import { Module } from '@nestjs/common';
import { RawMaterialService } from './rawMaterial.service';
import { RawMaterialController } from './rawMaterial.controller';
import { AuthModule } from '../auth/auth.module';
import { UsersModule } from '../users/users.module';

@Module({
  imports: [AuthModule, UsersModule],
  controllers: [RawMaterialController],
  providers: [RawMaterialService],
})
export class RawMaterialModule {}
