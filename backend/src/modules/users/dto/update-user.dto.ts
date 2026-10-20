import {
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Role } from '@prisma/client';

export class UpdateUserDto {
  @IsEnum(Role, {
    message: 'Role must be one of strictly ADMIN, WEIGHER, CASHIER',
  })
  @IsOptional()
  role?: Role;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  fullName?: string;

  @IsString()
  @IsOptional()
  @MinLength(12, { message: 'Password must be at least 12 characters long' })
  @MaxLength(128)
  password?: string;
}
