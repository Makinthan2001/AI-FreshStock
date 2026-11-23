import { IsOptional, IsString } from 'class-validator';

export class QueryShiftDto {
  @IsOptional()
  @IsString()
  cashierId?: string;

  @IsOptional()
  @IsString()
  date?: string;
}

