import {
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';

export class ConvertRecommendationToPoDto {
  @IsUUID('4', { message: 'supplierId must be a valid UUID' })
  @IsNotEmpty()
  supplierId!: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive({ message: 'Override quantity must be greater than 0' })
  overrideQtyKg?: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}
