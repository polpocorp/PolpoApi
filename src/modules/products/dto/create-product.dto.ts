import { ProductUnit } from '@prisma/client';
import { IsEnum } from 'class-validator';
import { IsProductName, IsProductSku } from './product-fields';

export class CreateProductDto {
  @IsProductName()
  name: string;

  @IsProductSku()
  sku: string;

  @IsEnum(ProductUnit)
  unit: ProductUnit;
}
