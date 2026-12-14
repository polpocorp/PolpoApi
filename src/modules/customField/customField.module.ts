import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { CustomFieldController } from './customField.controller';
import { CustomFieldService } from './customField.service';

@Module({
  imports: [AuthModule],
  controllers: [CustomFieldController],
  providers: [CustomFieldService],
})
export class CustomFieldModule {}
