import { IsEmail, IsOptional, IsString, ValidateIf } from 'class-validator';
import { IsHeightMeters } from './height-meters.decorator';
import { IsNewPassword } from './new-password.decorator';

export class UpdateUserDto {
  @IsOptional()
  @IsString()
  firstName?: string;

  @IsOptional()
  @IsString()
  lastName?: string;

  @IsOptional()
  @IsEmail({}, { message: 'El email no es válido' })
  email?: string;

  // The web sends it empty when it does not change
  @ValidateIf((dto: UpdateUserDto) => Boolean(dto.password))
  @IsNewPassword()
  password?: string;

  @IsOptional()
  @IsString()
  phoneNumber?: string | null;

  @IsOptional()
  @IsString()
  address?: string | null;

  @IsOptional()
  @IsHeightMeters()
  heightMeters?: number;

  @IsOptional()
  @IsString()
  cityName?: string;

  @IsOptional()
  @IsString()
  provinceName?: string;

  @IsOptional()
  @IsString()
  roleName?: string;
}
