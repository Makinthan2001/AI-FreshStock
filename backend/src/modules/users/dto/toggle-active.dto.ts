import { IsBoolean, IsNotEmpty } from 'class-validator';

export class ToggleActiveDto {
  @IsBoolean()
  @IsNotEmpty({ message: 'isActive status is required' })
  isActive!: boolean;
}
