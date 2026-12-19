import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

const IsText = (maxLength: number, normalize: (text: string) => string) =>
  applyDecorators(
    Transform(({ value }: { value: unknown }) =>
      typeof value === 'string' ? normalize(value) : value,
    ),
    IsString(),
    IsNotEmpty(),
    MaxLength(maxLength),
  );

// Create and update share these, so both normalize and validate the same way.
export const IsProductName = () => IsText(120, (text) => text.trim());
// "abc " and "ABC" are the same SKU.
export const IsProductSku = () =>
  IsText(64, (text) => text.trim().toUpperCase());
