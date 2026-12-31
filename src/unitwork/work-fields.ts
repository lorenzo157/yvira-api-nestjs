import { ReadCampaignDto } from './dto/read-campaign.dto';

export type WorkField = keyof Omit<ReadCampaignDto, 'idUnitWork' | 'campaignDescription'>;

// Works counted in a unit work and in its campaigns, with the name shown to the user
export const WORK_FIELDS: Record<WorkField, string> = {
  pruningTraining: 'Poda (formación)',
  pruningSanitary: 'Poda (sanitaria)',
  pruningHeightReduction: 'Poda (reducción de altura)',
  pruningBranchThinning: 'Poda (raleo de ramas)',
  pruningSignClearing: 'Poda (despeje de señalética)',
  pruningPowerLineClearing: 'Poda (despeje de conductores eléctricos)',
  pruningRootDeflectors: 'Poda (radicular + uso de deflectores)',
  cabling: 'Cableado',
  fastening: 'Sujeción',
  propping: 'Apuntalamiento',
  permeableSurfaceIncreases: 'Aumentos de superficie permeable',
  restrictAccess: 'Restringir acceso',
  moveTarget: 'Mover el blanco',
  fertilizations: 'Fertilizaciones',
  descompression: 'Descompresión',
  drains: 'Drenajes',
  extractions: 'Extracciones',
  plantations: 'Plantaciones',
  openingsPot: 'Aperturas de cazuela',
  advancedInspections: 'Inspecciones avanzadas',
};
