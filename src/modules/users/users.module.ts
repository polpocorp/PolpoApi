import { Module } from '@nestjs/common';
import { UsersService } from './users.service';
import { EmailModule } from '../email/email.module';
import { SecurityUtil } from '../../utils/security/security.util';

@Module({
  imports: [EmailModule],
  providers: [UsersService, SecurityUtil],
  exports: [UsersService],
})
export class UsersModule {}
