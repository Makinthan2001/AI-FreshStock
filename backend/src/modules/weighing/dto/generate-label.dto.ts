import { IsNotEmpty, IsNumber, IsPositive, IsUUID, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class GenerateLabelDto {
  @IsUUID('4', { message: 'productId must be a valid UUID' })
  @IsNotEmpty()
  productId!: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 3 }, { message: 'Weight must have at most 3 decimal places' })
  @IsPositive({ message: 'Weight must be greater than 0' })
  @Max(50.0, { message: 'Weight cannot exceed 50.000 kg' })
  weightKg!: number;
}

