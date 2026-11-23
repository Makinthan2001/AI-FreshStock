import {
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  NotEquals,
} from 'class-validator';
import { Type } from 'class-transformer';

export class StockAdjustmentDto {
  @IsUUID('4', { message: 'productId must be a valid UUID' })
  @IsNotEmpty()
  productId!: string;

  @IsOptional()
  @IsUUID('4', { message: 'batchId must be a valid UUID' })
  batchId?: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 3 })
  @NotEquals(0, { message: 'quantityKg cannot be zero' })
  quantityKg!: number;

  @IsString()
  @IsNotEmpty({ message: 'A mandatory reason must be provided for stock adjustments' })
  @MinLength(3, { message: 'Reason must be at least 3 characters long' })
  @MaxLength(255)
  reason!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

