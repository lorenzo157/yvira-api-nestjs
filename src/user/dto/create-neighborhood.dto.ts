import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsInt, IsLatitude, IsLongitude, IsNotEmpty, IsString, Min, ValidateNested } from 'class-validator';

export class Coordinates {
  @IsLatitude()
  latitude: number;

  @IsLongitude()
  longitude: number;
}

export class CreateNeighborhoodDto {
  @IsString()
  @IsNotEmpty({ message: 'Falta la ciudad' })
  cityName: string;

  @IsString()
  @IsNotEmpty({ message: 'Falta la provincia' })
  provinceName: string;

  @IsString()
  @IsNotEmpty({ message: 'Falta el nombre del barrio' })
  neighborhoodName: string;

  @IsInt()
  @Min(1, { message: 'Falta la cantidad de manzanas' })
  numBlocksInNeighborhood: number;

  @IsArray()
  @ArrayMinSize(3, { message: 'El contorno del barrio necesita al menos 3 puntos' })
  @ValidateNested({ each: true })
  @Type(() => Coordinates)
  coordinates: Coordinates[];
}
