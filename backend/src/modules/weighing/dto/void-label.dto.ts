import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class VoidLabelDto {
  @IsString()
  @IsNotEmpty({ message: 'A mandatory reason must be provided to void a label' })
  @MinLength(3, { message: 'Reason must be at least 3 characters long' })
  @MaxLength(255)
  reason!: string;
}

