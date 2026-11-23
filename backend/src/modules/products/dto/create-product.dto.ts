import {
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateProductDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(100)
  name!: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/^[A-Z0-9_-]{2,50}$/i, {
    message: 'SKU must be 2-50 alphanumeric characters (or dashes/underscores)',
  })
  sku!: string;

  @IsUUID('4', { message: 'categoryId must be a valid UUID' })
  @IsNotEmpty()
  categoryId!: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive({ message: 'Selling price must be greater than 0' })
  sellingPrice!: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive({ message: 'Purchase cost must be greater than 0' })
  purchaseCost!: number;

  @Type(() => Number)
  @IsInt()
  @Min(1, { message: 'Shelf life must be at least 1 day' })
  @Max(365, { message: 'Shelf life cannot exceed 365 days' })
  shelfLifeDays!: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0, { message: 'Safety stock cannot be negative' })
  safetyStockKg?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0, { message: 'Minimum stock cannot be negative' })
  minStockKg?: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  imageUrl?: string;
}

