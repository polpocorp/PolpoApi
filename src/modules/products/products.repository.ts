import { Injectable } from '@nestjs/common';
import { Product } from '@prisma/client';
import { CompanyDbService } from '../../prisma/company-db.service';
import { CreateProductDto } from './dto/create-product.dto';
import { ListProductsDto } from './dto/list-products.dto';
import { UpdateProductDto } from './dto/update-product.dto';

export interface ProductKey {
  companyId: string;
  id: string;
}

// Every query filters by companyId too: Row Level Security is the second
// barrier, and it does nothing if the API connects as a role that bypasses it.
@Injectable()
export class ProductsRepository {
  constructor(private readonly companyDb: CompanyDbService) {}

  create(companyId: string, data: CreateProductDto): Promise<Product> {
    return this.companyDb.run(companyId, (tx) =>
      tx.product.create({ data: { ...data, companyId } }),
    );
  }

  // Ids are UUID v7, so ordering by id is ordering by creation.
  findPage(companyId: string, page: ListProductsDto): Promise<Product[]> {
    return this.companyDb.run(companyId, (tx) =>
      tx.product.findMany({
        where: { companyId, id: { lt: page.cursor } },
        orderBy: { id: 'desc' },
        take: page.limit,
      }),
    );
  }

  findOne({ companyId, id }: ProductKey): Promise<Product | null> {
    return this.companyDb.run(companyId, (tx) =>
      tx.product.findUnique({ where: { id, companyId } }),
    );
  }

  update(
    { companyId, id }: ProductKey,
    data: UpdateProductDto,
  ): Promise<Product> {
    return this.companyDb.run(companyId, (tx) =>
      tx.product.update({ where: { id, companyId }, data }),
    );
  }

  delete({ companyId, id }: ProductKey): Promise<Product> {
    return this.companyDb.run(companyId, (tx) =>
      tx.product.delete({ where: { id, companyId } }),
    );
  }
}
