import {
  IsArray,
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class RunSimulationDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(7, { message: 'horizonDays must be at least 7 days' })
  @Max(90, { message: 'horizonDays cannot exceed 90 days' })
  horizonDays?: number = 14;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive({ message: 'dailyBudgetLkr must be greater than 0' })
  dailyBudgetLkr?: number = 20000;

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true, message: 'Each productId must be a valid UUID' })
  productIds?: string[];
}
