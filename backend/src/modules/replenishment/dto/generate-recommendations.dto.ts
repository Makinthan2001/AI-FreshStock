import {
  IsArray,
  IsNumber,
  IsOptional,
  IsPositive,
  IsUUID,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class GenerateRecommendationsDto {
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true, message: 'Each productId must be a valid UUID' })
  productIds?: string[];

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive({ message: 'budgetCapLkr must be greater than 0' })
  budgetCapLkr?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive({ message: 'minOrderQtyKg must be greater than 0' })
  minOrderQtyKg?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1, { message: 'reviewPeriodDays must be at least 1 day' })
  reviewPeriodDays?: number;
}
