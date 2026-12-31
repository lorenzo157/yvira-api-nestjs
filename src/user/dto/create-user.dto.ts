import { IsEmail, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { IsHeightMeters } from './height-meters.decorator';
import { IsNewPassword } from './new-password.decorator';

export class CreateUserDto {
  @IsNotEmpty({ message: 'Falta el nombre' })
  @IsString()
  firstName: string;

  @IsNotEmpty({ message: 'Falta el apellido' })
  @IsString()
  lastName: string;

  @IsEmail({}, { message: 'El email no es válido' })
  @IsString()
  email: string;

  @IsNewPassword()
  password: string;

  @IsOptional()
  @IsString()
  phoneNumber?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsHeightMeters()
  heightMeters: number;

  @IsNotEmpty({ message: 'Falta la ciudad' })
  @IsString()
  cityName: string;

  @IsNotEmpty({ message: 'Falta la provincia' })
  @IsString()
  provinceName: string;

  @IsNotEmpty({ message: 'Falta el rol' })
  @IsString()
  roleName: string;
}
