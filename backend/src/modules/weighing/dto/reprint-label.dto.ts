import { IsOptional, IsString, MaxLength } from 'class-validator';

export class ReprintLabelDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  reason?: string;
}

