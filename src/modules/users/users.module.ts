import { Module } from '@nestjs/common';
import { UsersService } from './users.service';
import { PrismaService } from '../../prisma/prisma.service';
import { PrismaModule } from '../../prisma/prisma.module';
import { EmailModule } from '../email/email.module';
import { SecurityUtil } from '../../utils/security/security.util';

@Module({
  imports: [PrismaModule, EmailModule],
  providers: [UsersService, PrismaService, SecurityUtil],
  exports: [UsersService],
})
export class UsersModule {}
