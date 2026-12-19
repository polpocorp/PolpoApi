import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { isUUID } from 'class-validator';
import { PrismaService } from './prisma.service';

// The only way to reach tables with company data. Row Level Security reads
// app.company_id; without it, those tables look empty.
@Injectable()
export class CompanyDbService {
  constructor(private readonly prisma: PrismaService) {}

  // Keep slow work (email, AI) out of `work`: it holds a database connection.
  async run<T>(
    companyId: string,
    work: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    if (!isUUID(companyId)) throw new Error('companyId must be a UUID');
    return this.prisma.$transaction(async (tx) => {
      // `true` limits the value to this transaction: the Neon pooler hands the
      // same connection to other requests.
      await tx.$executeRaw`SELECT set_config('app.company_id', ${companyId}, true)`;
      return work(tx);
    });
  }
}
