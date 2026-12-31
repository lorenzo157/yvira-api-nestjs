import { IsDateString, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateProjectDto {
  @IsOptional()
  @IsString()
  @MaxLength(60, { message: 'El nombre del proyecto puede tener hasta 60 caracteres' })
  projectName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255, { message: 'La descripción puede tener hasta 255 caracteres' })
  projectDescription?: string;

  @IsOptional()
  @IsDateString()
  startDate?: string;

  // null removes the end date
  @IsOptional()
  @IsDateString()
  endDate?: string | null;

  @IsOptional()
  @IsString()
  cityName?: string;

  @IsOptional()
  @IsString()
  provinceName?: string;
}
