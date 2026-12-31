import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsNotEmpty, IsOptional, IsString, MaxLength, IsNumber } from 'class-validator';

export class CreateProjectDto {
  @ApiProperty({ description: 'Name of the project', maxLength: 25 })
  @IsString()
  @IsNotEmpty({ message: 'Falta el nombre del proyecto' })
  @MaxLength(60, { message: 'El nombre del proyecto puede tener hasta 60 caracteres' })
  projectName: string;

  @ApiProperty({ description: 'Description of the project', maxLength: 25 })
  @IsString()
  @IsNotEmpty({ message: 'Falta la descripción del proyecto' })
  @MaxLength(255, { message: 'La descripción puede tener hasta 255 caracteres' })
  projectDescription: string;

  @ApiProperty({ description: 'Start date of the project' })
  @IsDateString({}, { message: 'Falta la fecha de inicio' })
  startDate: string;

  @ApiProperty({ description: 'End date of the project' })
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiProperty({ description: 'Project type', maxLength: 25 })
  @IsString()
  @IsNotEmpty({ message: 'Falta el tipo de proyecto' })
  @MaxLength(255)
  projectType: string;

  @IsString()
  @IsNotEmpty({ message: 'Falta la ciudad' })
  cityName: string;

  @IsString()
  @IsNotEmpty({ message: 'Falta la provincia' })
  provinceName: string;

  @IsNumber()
  @IsNotEmpty()
  userId: number;
}
