import { Type } from 'class-transformer';
import { IsArray, IsInt, IsObject, IsOptional } from 'class-validator';

export class FilteredTreesDto {
  @IsOptional()
  @IsObject()
  filters?: Record<string, string[]>;

  @IsOptional()
  @IsArray()
  @Type(() => Number)
  @IsInt({ each: true })
  neighborhoodIds?: number[];
}
