import { ProductUnit } from '@prisma/client';
import { IsEnum, ValidateIf } from 'class-validator';
import { IsProductName, IsProductSku } from './product-fields';

// Unlike @IsOptional(), it still rejects null.
const IfSent = () =>
  ValidateIf((_dto: object, value: unknown) => value !== undefined);

export class UpdateProductDto {
  @IfSent()
  @IsProductName()
  name?: string;

  @IfSent()
  @IsProductSku()
  sku?: string;

  @IfSent()
  @IsEnum(ProductUnit)
  unit?: ProductUnit;
}
