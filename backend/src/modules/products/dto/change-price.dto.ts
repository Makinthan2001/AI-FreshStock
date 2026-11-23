import {
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Type } from 'class-transformer';

export class ChangePriceDto {
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive({ message: 'Selling price must be greater than 0' })
  sellingPrice?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive({ message: 'Purchase cost must be greater than 0' })
  purchaseCost?: number;

  @IsString()
  @IsNotEmpty({ message: 'Reason for price change is mandatory' })
  @MinLength(5, { message: 'Reason must be at least 5 characters long' })
  @MaxLength(255)
  reason!: string;
}

