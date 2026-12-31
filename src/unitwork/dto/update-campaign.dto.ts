import { applyDecorators } from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString } from 'class-validator';

// Amount to add to what the campaign already has (negative to correct it)
const IsWorkAmount = () =>
  applyDecorators(
    IsOptional(),
    Type(() => Number),
    IsInt(),
  );

export class UpdateCampaignDto {
  @IsOptional()
  @IsString()
  campaignDescription?: string;

  @IsWorkAmount()
  pruningTraining?: number;

  @IsWorkAmount()
  pruningSanitary?: number;

  @IsWorkAmount()
  pruningHeightReduction?: number;

  @IsWorkAmount()
  pruningBranchThinning?: number;

  @IsWorkAmount()
  pruningSignClearing?: number;

  @IsWorkAmount()
  pruningPowerLineClearing?: number;

  @IsWorkAmount()
  pruningRootDeflectors?: number;

  @IsWorkAmount()
  cabling?: number;

  @IsWorkAmount()
  fastening?: number;

  @IsWorkAmount()
  propping?: number;

  @IsWorkAmount()
  permeableSurfaceIncreases?: number;

  @IsWorkAmount()
  moveTarget?: number;

  @IsWorkAmount()
  restrictAccess?: number;

  @IsWorkAmount()
  fertilizations?: number;

  @IsWorkAmount()
  descompression?: number;

  @IsWorkAmount()
  drains?: number;

  @IsWorkAmount()
  extractions?: number;

  @IsWorkAmount()
  plantations?: number;

  @IsWorkAmount()
  openingsPot?: number;

  @IsWorkAmount()
  advancedInspections?: number;
}
