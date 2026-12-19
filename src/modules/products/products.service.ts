import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Product } from '@prisma/client';
import { CreateProductDto } from './dto/create-product.dto';
import { ListProductsDto } from './dto/list-products.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { ProductKey, ProductsRepository } from './products.repository';

function throwHttpError(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002')
      throw new ConflictException('SKU already exists');
    if (error.code === 'P2025')
      throw new NotFoundException('Product not found');
  }
  throw error;
}

@Injectable()
export class ProductsService {
  constructor(private readonly products: ProductsRepository) {}

  create(companyId: string, dto: CreateProductDto): Promise<Product> {
    return this.products.create(companyId, dto).catch(throwHttpError);
  }

  async list(companyId: string, { limit, cursor }: ListProductsDto) {
    // One extra row tells whether there is a next page.
    const page = { limit: limit + 1, cursor };
    const rows = await this.products.findPage(companyId, page);
    const items = rows.slice(0, limit);
    const nextCursor = rows.length > limit ? items[limit - 1].id : null;
    return { items, nextCursor };
  }

  async get(key: ProductKey): Promise<Product> {
    const product = await this.products.findOne(key);
    if (!product) throw new NotFoundException('Product not found');
    return product;
  }

  async update(key: ProductKey, dto: UpdateProductDto): Promise<Product> {
    if (Object.values(dto).every((value) => value === undefined)) {
      throw new BadRequestException('Send at least one field to update');
    }
    return this.products.update(key, dto).catch(throwHttpError);
  }

  async delete(key: ProductKey): Promise<void> {
    await this.products.delete(key).catch(throwHttpError);
  }
}
