import {
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateSupplierDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(100)
  name!: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/^[A-Z0-9_-]{2,20}$/i, {
    message: 'Supplier code must be 2-20 alphanumeric characters (or dashes/underscores)',
  })
  code!: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  contactPerson?: string;

  @IsOptional()
  @IsEmail({}, { message: 'Must provide a valid email address' })
  @MaxLength(100)
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;

  @Type(() => Number)
  @IsInt()
  @Min(0, { message: 'Lead time must be at least 0 days' })
  @Max(90, { message: 'Lead time cannot exceed 90 days' })
  leadTimeDays!: number;
}

