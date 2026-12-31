import { IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';

export class CreateDefectTreeDto {
  @IsString()
  @IsNotEmpty()
  defectName: string;

  @IsNumber()
  defectValue: number;

  @IsString()
  textDefectValue: string;

  @IsOptional()
  @IsNumber()
  branches?: number | null;
}
