import { Global, Module } from '@nestjs/common';
import { CompanyDbService } from './company-db.service';
import { PrismaService } from './prisma.service';

@Global()
@Module({
  providers: [PrismaService, CompanyDbService],
  exports: [PrismaService, CompanyDbService],
})
export class PrismaModule {}
