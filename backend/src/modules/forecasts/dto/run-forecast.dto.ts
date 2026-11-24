import { IsArray, IsDateString, IsOptional, IsString, IsUUID } from 'class-validator';

export class RunForecastDto {
  @IsOptional()
  @IsDateString()
  targetDate?: string;

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  productIds?: string[];
}
