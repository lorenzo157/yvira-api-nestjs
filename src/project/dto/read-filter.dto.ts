import { Allow } from 'class-validator';

export class ReadFilterDto {
  @Allow()
  species: string;

  @Allow()
  isDead: boolean;

  @Allow()
  isMissing: boolean;

  @Allow()
  disease: string;

  @Allow()
  exposedRoots: boolean;

  @Allow()
  canopyForm: string;

  @Allow()
  pest: string;

  @Allow()
  treeValue: string;

  @Allow()
  conflict: string;

  @Allow()
  windExposure: string;

  @Allow()
  vigor: string;

  @Allow()
  canopyDensity: string;

  @Allow()
  growthSpace: string;

  @Allow()
  risk: number;

  @Allow()
  intervention: string;
}
