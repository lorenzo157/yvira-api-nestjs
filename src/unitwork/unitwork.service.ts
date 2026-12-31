import { BadRequestException, Inject, Injectable, NotFoundException, forwardRef } from '@nestjs/common';
import { CreateCampaignDto } from './dto/create-campaign.dto';
import { UpdateCampaignDto } from './dto/update-campaign.dto';
import { UnitWork } from './entities/UnitWork';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { ReadUnitWorkDto } from './dto/read-unitwork.dto';
import { ReadCampaignDto } from './dto/read-campaign.dto';

import { SampleDataDto } from './dto/sample-data.dto';
import { ReadFilterDto } from '../project/dto/read-filter.dto';
import { TreeService } from '../tree/tree.service';
import { WORK_FIELDS, WorkField } from './work-fields';

@Injectable()
export class UnitWorkService {
  private sampleDataDto: SampleDataDto;
  constructor(
    @InjectRepository(UnitWork) private readonly unitWorkRepository: Repository<UnitWork>,
    @Inject(forwardRef(() => TreeService)) private readonly treeService: TreeService,
    private readonly dataSource: DataSource,
  ) {
    this.sampleDataDto = {
      treeMeanByNeighborhood: 0,
      treeQty: 0,
      pruningTrainingPercentage: 0,
      pruningSanitaryPercentage: 0,
      pruningHeightReductionPercentage: 0,
      pruningBranchThinningPercentage: 0,
      pruningSignClearingPercentage: 0,
      pruningPowerLineClearingPercentage: 0,
      pruningRootDeflectorsPercentage: 0,
      cablingPercentage: 0,
      fasteningPercentage: 0,
      proppingPercentage: 0,
      permeableSurfaceIncreasesPercentage: 0,
      moveTargetPercentage: 0,
      restrictAccessPercentage: 0,
      fertilizationsPercentage: 0,
      descompressionPercentage: 0,
      drainsPercentage: 0,
      extractionsPercentage: 0,
      plantationsPercentage: 0,
      openingsPotPercentage: 0,
      advancedInspectionsPercentage: 0,
    };
  }

  // A campaign has no project of its own: it is the project of its unit work
  async findProjectIdByUnitWork(idUnitWork: number): Promise<number> {
    const unitWork = await this.unitWorkRepository.findOne({ where: { idUnitWork }, relations: ['unitWork_2'] });
    const idProject = unitWork?.projectId ?? unitWork?.unitWork_2?.projectId;
    if (!idProject) {
      throw new NotFoundException('La unidad de trabajo o la campaña no existe');
    }
    return idProject;
  }

  private async findNeighborhoodId(idUnitWork: number): Promise<number> {
    const unitWork = await this.unitWorkRepository.findOne({ where: { idUnitWork } });
    if (!unitWork?.neighborhoodId) {
      throw new NotFoundException('La unidad de trabajo no existe');
    }
    return unitWork.neighborhoodId;
  }

  async findAllUnitWorksByIdProject(idProject: number): Promise<ReadUnitWorkDto[]> {
    const unitWorks = await this.unitWorkRepository
      .createQueryBuilder('unit_work')
      .innerJoinAndSelect('unit_work.neighborhood', 'neighborhood')
      .innerJoinAndSelect('neighborhood.city', 'city')
      .innerJoinAndSelect('city.province', 'province')
      .where('unit_work.project.idProject = :idProject', { idProject })
      .andWhere('unit_work.unitWork_2 is null')
      .select([
        'unit_work.idUnitWork AS "idUnitWork"',
        'unit_work.projectId AS "projectId"',
        'unit_work.neighborhoodId AS "neighborhoodId"',
        'neighborhood.neighborhoodName AS "neighborhoodName"',
        'neighborhood.numBlocksInNeighborhood AS "numBlocksInNeighborhood"',
        'city.cityName AS "cityName"',
        'province.provinceName AS "provinceName"',
        'unit_work.pruningTraining AS "pruningTraining"',
        'unit_work.pruningSanitary AS "pruningSanitary"',
        'unit_work.pruningHeightReduction AS "pruningHeightReduction"',
        'unit_work.pruningBranchThinning AS "pruningBranchThinning"',
        'unit_work.pruningSignClearing AS "pruningSignClearing"',
        'unit_work.pruningPowerLineClearing AS "pruningPowerLineClearing"',
        'unit_work.pruningRootDeflectors AS "pruningRootDeflectors"',
        'unit_work.cabling AS "cabling"',
        'unit_work.fastening AS "fastening"',
        'unit_work.propping AS "propping"',
        'unit_work.permeableSurfaceIncreases AS "permeableSurfaceIncreases"',
        'unit_work.restrictAccess AS "restrictAccess"',
        'unit_work.moveTarget AS "moveTarget"',
        'unit_work.fertilizations AS "fertilizations"',
        'unit_work.descompression AS "descompression"',
        'unit_work.drains AS "drains"',
        'unit_work.extractions AS "extractions"',
        'unit_work.plantations AS "plantations"',
        'unit_work.openingsPot AS "openingsPot"',
        'unit_work.advancedInspections AS "advancedInspections"',
        'unit_work.campaignDescription AS "campaignDescription"',
      ])
      .getRawMany();

    return unitWorks.map((unitWork) => ({
      idUnitWork: unitWork.idUnitWork,
      projectId: unitWork.projectId,
      neighborhoodId: unitWork.neighborhoodId,
      neighborhoodName: unitWork.neighborhoodName,
      numBlocksInNeighborhood: unitWork.numBlocksInNeighborhood,
      cityName: unitWork.cityName,
      provinceName: unitWork.provinceName,
      pruningTraining: unitWork.pruningTraining,
      pruningSanitary: unitWork.pruningSanitary,
      pruningHeightReduction: unitWork.pruningHeightReduction,
      pruningBranchThinning: unitWork.pruningBranchThinning,
      pruningSignClearing: unitWork.pruningSignClearing,
      pruningPowerLineClearing: unitWork.pruningPowerLineClearing,
      pruningRootDeflectors: unitWork.pruningRootDeflectors,
      cabling: unitWork.cabling,
      fastening: unitWork.fastening,
      propping: unitWork.propping,
      permeableSurfaceIncreases: unitWork.permeableSurfaceIncreases,
      moveTarget: unitWork.moveTarget,
      restrictAccess: unitWork.restrictAccess,
      fertilizations: unitWork.fertilizations,
      descompression: unitWork.descompression,
      drains: unitWork.drains,
      extractions: unitWork.extractions,
      plantations: unitWork.plantations,
      openingsPot: unitWork.openingsPot,
      advancedInspections: unitWork.advancedInspections,
      campaignDescription: unitWork.campaignDescription,
    }));
  }

  async findUnitWorkById(idUnitWork: number): Promise<ReadUnitWorkDto> {
    const unitWork = await this.unitWorkRepository
      .createQueryBuilder('unit_work')
      .innerJoinAndSelect('unit_work.neighborhood', 'neighborhood')
      .innerJoinAndSelect('neighborhood.city', 'city')
      .innerJoinAndSelect('city.province', 'province')
      .where('unit_work.idUnitWork = :idUnitWork', { idUnitWork })
      .andWhere('unit_work.unitWork_2 is null')
      .select([
        'unit_work.idUnitWork AS "idUnitWork"',
        'unit_work.projectId AS "projectId"',
        'unit_work.neighborhoodId AS "neighborhoodId"',
        'neighborhood.neighborhoodName AS "neighborhoodName"',
        'neighborhood.numBlocksInNeighborhood AS "numBlocksInNeighborhood"',
        'city.cityName AS "cityName"',
        'province.provinceName AS "provinceName"',
        'unit_work.pruningTraining AS "pruningTraining"',
        'unit_work.pruningSanitary AS "pruningSanitary"',
        'unit_work.pruningHeightReduction AS "pruningHeightReduction"',
        'unit_work.pruningBranchThinning AS "pruningBranchThinning"',
        'unit_work.pruningSignClearing AS "pruningSignClearing"',
        'unit_work.pruningPowerLineClearing AS "pruningPowerLineClearing"',
        'unit_work.pruningRootDeflectors AS "pruningRootDeflectors"',
        'unit_work.cabling AS "cabling"',
        'unit_work.fastening AS "fastening"',
        'unit_work.propping AS "propping"',
        'unit_work.permeableSurfaceIncreases AS "permeableSurfaceIncreases"',
        'unit_work.restrictAccess AS "restrictAccess"',
        'unit_work.moveTarget AS "moveTarget"',
        'unit_work.fertilizations AS "fertilizations"',
        'unit_work.descompression AS "descompression"',
        'unit_work.drains AS "drains"',
        'unit_work.extractions AS "extractions"',
        'unit_work.plantations AS "plantations"',
        'unit_work.openingsPot AS "openingsPot"',
        'unit_work.advancedInspections AS "advancedInspections"',
        'unit_work.campaignDescription AS "campaignDescription"',
      ])
      .getRawOne();

    if (!unitWork) {
      throw new NotFoundException('La unidad de trabajo no existe');
    }

    return {
      idUnitWork: unitWork.idUnitWork,
      projectId: unitWork.projectId,
      neighborhoodId: unitWork.neighborhoodId,
      neighborhoodName: unitWork.neighborhoodName,
      numBlocksInNeighborhood: unitWork.numBlocksInNeighborhood,
      cityName: unitWork.cityName,
      provinceName: unitWork.provinceName,
      pruningTraining: unitWork.pruningTraining,
      pruningSanitary: unitWork.pruningSanitary,
      pruningHeightReduction: unitWork.pruningHeightReduction,
      pruningBranchThinning: unitWork.pruningBranchThinning,
      pruningSignClearing: unitWork.pruningSignClearing,
      pruningPowerLineClearing: unitWork.pruningPowerLineClearing,
      pruningRootDeflectors: unitWork.pruningRootDeflectors,
      cabling: unitWork.cabling,
      fastening: unitWork.fastening,
      propping: unitWork.propping,
      permeableSurfaceIncreases: unitWork.permeableSurfaceIncreases,
      moveTarget: unitWork.moveTarget,
      restrictAccess: unitWork.restrictAccess,
      fertilizations: unitWork.fertilizations,
      descompression: unitWork.descompression,
      drains: unitWork.drains,
      extractions: unitWork.extractions,
      plantations: unitWork.plantations,
      openingsPot: unitWork.openingsPot,
      advancedInspections: unitWork.advancedInspections,
      campaignDescription: unitWork.campaignDescription,
    };
  }

  async generateUnitWorksToProject(idProject: number) {
    const neighborhoods = await this.treeService.getNeighborhoodsByProject(idProject);

    // The estimate multiplies by this average: without it every work would be 0
    const withoutAverage = neighborhoods.filter((neighborhood) => !Number(neighborhood.averageTreesInBlock));
    if (withoutAverage.length > 0) {
      const names = withoutAverage.map((neighborhood) => neighborhood.neighborhoodName).join(', ');
      throw new BadRequestException(
        `Falta cargar "árboles en la manzana" en al menos un árbol de cada barrio. Barrios sin ese dato: ${names}`,
      );
    }

    // Counted before the transaction, which must not ask for another connection while it holds one
    const interventionCounts = await Promise.all(
      neighborhoods.map(({ idNeighborhood, numBlocksInNeighborhood, treesInNeighborhood, averageTreesInBlock }) =>
        this.treeService.countAllInterventionsByNeighborhood(
          idProject,
          idNeighborhood,
          treesInNeighborhood,
          // avg(treesInTheBlock) * numBlocksInNeighborhood = estimated total trees in neighborhood
          averageTreesInBlock * numBlocksInNeighborhood,
        ),
      ),
    );

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      for (const [i, { idNeighborhood }] of neighborhoods.entries()) {
        const ic = interventionCounts[i];

        const newUnitWork = queryRunner.manager.create(UnitWork, {
          projectId: idProject,
          neighborhoodId: idNeighborhood,
          pruningTraining: ic['poda (formacion)'],
          pruningSanitary: ic['poda (sanitaria)'],
          pruningHeightReduction: ic['poda (reduccion de altura)'],
          pruningBranchThinning: ic['poda (raleo de ramas)'],
          pruningSignClearing: ic['poda (despeje de señaletica)'],
          pruningPowerLineClearing: ic['poda (despeje de conductores electricos)'],
          pruningRootDeflectors: ic['poda (radicular + uso de deflectores)'],
          restrictAccess: ic['restringir acceso'],
          moveTarget: ic['mover el blanco'],
          cabling: ic['cableado'],
          fastening: ic['sujecion'],
          propping: ic['apuntalamiento'],
          permeableSurfaceIncreases: ic['aumentar superficie permeable'],
          fertilizations: ic['fertilizacion'],
          descompression: ic['descompactado'],
          drains: ic['drenaje'],
          extractions: ic['extraccion del arbol'],
          plantations: ic['plantacion de arbol faltante'],
          openingsPot: ic['abertura de cazuela en vereda'],
          advancedInspections: ic['requiere inspeccion avanzada'],
          campaignDescription: null,
        });

        await queryRunner.manager.save(newUnitWork);
      }

      await queryRunner.commitTransaction();
      return true;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async createCampaign(idUnitWork: number, campaignDescription: CreateCampaignDto) {
    const unitwork = await this.unitWorkRepository.findOne({
      // find u_k father
      where: { idUnitWork: idUnitWork },
    });

    if (!unitwork) {
      throw new NotFoundException('La unidad de trabajo no existe');
    }

    const newCampaign = this.unitWorkRepository.create({
      campaignDescription: campaignDescription.campaignDescription,
      unitWork_2: unitwork,
    });
    return this.unitWorkRepository.save(newCampaign);
  }

  // The received amounts are added to what the campaign already has
  async updateCampaignById(idCampaign: number, updateCampaignDto: UpdateCampaignDto) {
    const campaign = await this.unitWorkRepository.findOne({
      where: { idUnitWork: idCampaign },
      relations: ['unitWork_2'],
    });

    if (!campaign?.unitWork_2) {
      throw new NotFoundException('La campaña no existe');
    }

    const remaining = await this.calculateDataOfUnitWorkThroughCampaigns(campaign.unitWork_2.idUnitWork);

    const changes: Partial<UnitWork> = {};
    if (updateCampaignDto.campaignDescription !== undefined) {
      changes.campaignDescription = updateCampaignDto.campaignDescription;
    }

    for (const [field, label] of Object.entries(WORK_FIELDS) as [WorkField, string][]) {
      const amount = updateCampaignDto[field];
      if (!amount) continue;

      if (amount > 0 && amount > remaining[field]) {
        throw new BadRequestException(`${label}: se quisieron agregar ${amount} y faltan ${Math.max(remaining[field], 0)}`);
      }
      if (campaign[field] + amount < 0) {
        throw new BadRequestException(`${label}: se quisieron restar ${-amount} y la campaña tiene ${campaign[field]}`);
      }
      changes[field] = campaign[field] + amount;
    }

    if (Object.keys(changes).length > 0) {
      await this.unitWorkRepository.update(idCampaign, changes);
    }

    return this.unitWorkRepository.findOne({ where: { idUnitWork: idCampaign } });
  }

  async findAllCampaignsByUnitWork(idUnitWork: number): Promise<ReadCampaignDto[]> {
    const unitWorks = await this.unitWorkRepository
      .createQueryBuilder('unit_work')
      .where('unit_work.unitWork_2 = :idUnitWork', { idUnitWork })
      .select([
        'unit_work.idUnitWork AS "idUnitWork"',
        'unit_work.pruningTraining AS "pruningTraining"',
        'unit_work.pruningSanitary AS "pruningSanitary"',
        'unit_work.pruningHeightReduction AS "pruningHeightReduction"',
        'unit_work.pruningBranchThinning AS "pruningBranchThinning"',
        'unit_work.pruningSignClearing AS "pruningSignClearing"',
        'unit_work.pruningPowerLineClearing AS "pruningPowerLineClearing"',
        'unit_work.pruningRootDeflectors AS "pruningRootDeflectors"',
        'unit_work.cabling AS "cabling"',
        'unit_work.propping AS "propping"',
        'unit_work.fastening AS "fastening"',
        'unit_work.permeableSurfaceIncreases AS "permeableSurfaceIncreases"',
        'unit_work.moveTarget AS "moveTarget"',
        'unit_work.restrictAccess AS "restrictAccess"',
        'unit_work.fertilizations AS "fertilizations"',
        'unit_work.descompression AS "descompression"',
        'unit_work.drains AS "drains"',
        'unit_work.extractions AS "extractions"',
        'unit_work.plantations AS "plantations"',
        'unit_work.openingsPot AS "openingsPot"',
        'unit_work.advancedInspections AS "advancedInspections"',
        'unit_work.campaignDescription AS "campaignDescription"',
      ])
      .orderBy('unit_work.idUnitWork', 'ASC')
      .getRawMany();

    return unitWorks.map((unitWork) => ({
      idUnitWork: unitWork.idUnitWork,
      pruningTraining: unitWork.pruningTraining,
      pruningSanitary: unitWork.pruningSanitary,
      pruningHeightReduction: unitWork.pruningHeightReduction,
      pruningBranchThinning: unitWork.pruningBranchThinning,
      pruningSignClearing: unitWork.pruningSignClearing,
      pruningPowerLineClearing: unitWork.pruningPowerLineClearing,
      pruningRootDeflectors: unitWork.pruningRootDeflectors,
      cabling: unitWork.cabling,
      fastening: unitWork.fastening,
      propping: unitWork.propping,
      permeableSurfaceIncreases: unitWork.permeableSurfaceIncreases,
      moveTarget: unitWork.moveTarget,
      restrictAccess: unitWork.restrictAccess,
      fertilizations: unitWork.fertilizations,
      descompression: unitWork.descompression,
      drains: unitWork.drains,
      extractions: unitWork.extractions,
      plantations: unitWork.plantations,
      openingsPot: unitWork.openingsPot,
      advancedInspections: unitWork.advancedInspections,
      campaignDescription: unitWork.campaignDescription,
    }));
  }

  async calculateDataOfUnitWorkThroughCampaigns(idUnitWork: number): Promise<ReadUnitWorkDto> {
    const unitWork = await this.unitWorkRepository.findOne({
      where: { idUnitWork },
      relations: ['neighborhood'],
    });

    if (!unitWork?.neighborhood) {
      throw new NotFoundException('La unidad de trabajo no existe');
    }

    const campaigns = await this.findAllCampaignsByUnitWork(idUnitWork);

    const remaining = (field: WorkField) => unitWork[field] - campaigns.reduce((sum, c) => sum + c[field], 0);

    return {
      idUnitWork: unitWork.idUnitWork,
      projectId: unitWork.projectId,
      neighborhoodId: unitWork.neighborhoodId,
      neighborhoodName: unitWork.neighborhood.neighborhoodName,
      campaignDescription: unitWork.campaignDescription,
      ...Object.fromEntries((Object.keys(WORK_FIELDS) as WorkField[]).map((f) => [f, remaining(f)])),
    } as ReadUnitWorkDto;
  }

  async savePercentages(treeQty: number, updateDto: ReadUnitWorkDto) {
    this.sampleDataDto.treeQty = treeQty;
    this.sampleDataDto.pruningTrainingPercentage = updateDto.pruningTraining / treeQty;
    this.sampleDataDto.pruningSanitaryPercentage = updateDto.pruningSanitary / treeQty;
    this.sampleDataDto.pruningHeightReductionPercentage = updateDto.pruningHeightReduction / treeQty;
    this.sampleDataDto.pruningBranchThinningPercentage = updateDto.pruningBranchThinning / treeQty;
    this.sampleDataDto.pruningSignClearingPercentage = updateDto.pruningSignClearing / treeQty;
    this.sampleDataDto.pruningPowerLineClearingPercentage = updateDto.pruningPowerLineClearing / treeQty;
    this.sampleDataDto.pruningRootDeflectorsPercentage = updateDto.pruningRootDeflectors / treeQty;
    this.sampleDataDto.cablingPercentage = updateDto.cabling / treeQty;
    this.sampleDataDto.fasteningPercentage = updateDto.fastening / treeQty;
    this.sampleDataDto.proppingPercentage = updateDto.propping / treeQty;
    this.sampleDataDto.permeableSurfaceIncreasesPercentage = updateDto.permeableSurfaceIncreases / treeQty;
    this.sampleDataDto.fertilizationsPercentage = updateDto.fertilizations / treeQty;
    this.sampleDataDto.descompressionPercentage = updateDto.descompression / treeQty;
    this.sampleDataDto.drainsPercentage = updateDto.drains / treeQty;
    this.sampleDataDto.extractionsPercentage = updateDto.extractions / treeQty;
    this.sampleDataDto.plantationsPercentage = updateDto.plantations / treeQty;
    this.sampleDataDto.openingsPotPercentage = updateDto.openingsPot / treeQty;
    this.sampleDataDto.advancedInspectionsPercentage = updateDto.advancedInspections / treeQty;

    return this.sampleDataDto;
  }

  async getCampaignById(idCampaign: number): Promise<ReadCampaignDto> {
    const campaign = await this.unitWorkRepository
      .createQueryBuilder('unit_work')
      .where('unit_work.idUnitWork = :idCampaign', { idCampaign })
      .select([
        'unit_work.idUnitWork AS "idUnitWork"',
        'unit_work.pruningTraining AS "pruningTraining"',
        'unit_work.pruningSanitary AS "pruningSanitary"',
        'unit_work.pruningHeightReduction AS "pruningHeightReduction"',
        'unit_work.pruningBranchThinning AS "pruningBranchThinning"',
        'unit_work.pruningSignClearing AS "pruningSignClearing"',
        'unit_work.pruningPowerLineClearing AS "pruningPowerLineClearing"',
        'unit_work.pruningRootDeflectors AS "pruningRootDeflectors"',
        'unit_work.cabling AS "cabling"',
        'unit_work.propping AS "propping"',
        'unit_work.fastening AS "fastening"',
        'unit_work.permeableSurfaceIncreases AS "permeableSurfaceIncreases"',
        'unit_work.moveTarget AS "moveTarget"',
        'unit_work.restrictAccess AS "restrictAccess"',
        'unit_work.fertilizations AS "fertilizations"',
        'unit_work.descompression AS "descompression"',
        'unit_work.drains AS "drains"',
        'unit_work.extractions AS "extractions"',
        'unit_work.plantations AS "plantations"',
        'unit_work.openingsPot AS "openingsPot"',
        'unit_work.advancedInspections AS "advancedInspections"',
        'unit_work.campaignDescription AS "campaignDescription"',
      ])
      .getRawOne();

    if (!campaign) {
      throw new NotFoundException('La campaña no existe');
    }

    const campaignDto: ReadCampaignDto = {
      idUnitWork: campaign.idUnitWork,
      cabling: campaign.cabling,
      fastening: campaign.fastening,
      propping: campaign.propping,
      permeableSurfaceIncreases: campaign.permeableSurfaceIncreases,
      moveTarget: campaign.moveTarget,
      restrictAccess: campaign.restrictAccess,
      fertilizations: campaign.fertilizations,
      descompression: campaign.descompression,
      drains: campaign.drains,
      extractions: campaign.extractions,
      plantations: campaign.plantations,
      openingsPot: campaign.openingsPot,
      advancedInspections: campaign.advancedInspections,
      campaignDescription: campaign.campaignDescription,
      pruningTraining: campaign.pruningTraining,
      pruningSanitary: campaign.pruningSanitary,
      pruningHeightReduction: campaign.pruningHeightReduction,
      pruningBranchThinning: campaign.pruningBranchThinning,
      pruningSignClearing: campaign.pruningSignClearing,
      pruningPowerLineClearing: campaign.pruningPowerLineClearing,
      pruningRootDeflectors: campaign.pruningRootDeflectors,
    };
    return campaignDto;
  }

  async removeCampaignById(idCampaign: number) {
    return this.unitWorkRepository.delete(idCampaign);
  }

  async getTreesQtyPopulationInNeighborhoodUW(idUnitWork: number, idProject: number) {
    return this.getTreesQtyPopulationInNeighborhood(await this.findNeighborhoodId(idUnitWork), idProject);
  }

  // Obtain the total quantity of trees in the neighborhood (or unit_work)
  async getTreesQtyPopulationInNeighborhood(idNeighborhood: number, idProject: number) {
    const meanOfTreesInBlockByNeighborhood = await this.treeService.getMeanTreesInBlock(idProject, idNeighborhood);

    const numBlocksInNeighborhood = await this.treeService.getNumBlocksInNeighborhood(idProject, idNeighborhood);
    if (!numBlocksInNeighborhood || !Number(meanOfTreesInBlockByNeighborhood)) {
      throw new BadRequestException('El barrio no tiene cargada la cantidad de manzanas o los "árboles en la manzana" de sus árboles');
    }

    const neighborhoodPopulation = numBlocksInNeighborhood * meanOfTreesInBlockByNeighborhood;

    return Math.round(neighborhoodPopulation);
  }

  async calculateStandardDeviation(idProject: number, idUnitWork: number) {
    const neighborhoodId = await this.findNeighborhoodId(idUnitWork);

    const stDevOfSample = await this.calculateStandardDeviationOfSample(idProject, neighborhoodId);
    const treeQtyOfSample = await this.treeService.countTreesInNeighborhood(idProject, neighborhoodId);
    const treeQtyOfPopulation = await this.getTreesQtyPopulationInNeighborhood(neighborhoodId, idProject);

    return (stDevOfSample * Math.sqrt(treeQtyOfSample / treeQtyOfPopulation)).toFixed(2);
  }

  async getMeanOfTreesInBlock(idProject: number, idUnitWork: number) {
    const neighborhoodId = await this.findNeighborhoodId(idUnitWork);

    const mean = await this.treeService.getMeanTreesInBlock(idProject, neighborhoodId);
    const meanOfTreesInBlocks = mean ? Number(mean).toFixed(2) : '0.00';

    return meanOfTreesInBlocks;
  }

  async calculateStandardDeviationOfSample(idProject: number, idNeighborhood: number) {
    const obtainMeanOfTreesInTheBlock = await this.treeService.getMeanTreesInBlock(idProject, idNeighborhood);

    if (!obtainMeanOfTreesInTheBlock) {
      return 0;
    }
    const TreeListInTheBlock = await this.treeService.getTreesInTheBlockList(idProject, idNeighborhood);

    if (TreeListInTheBlock.length === 0) {
      throw new Error('No hay datos suficientes para calcular la desviación estándar');
    }

    let sum = 0;
    TreeListInTheBlock.forEach((tree) => {
      let aux = tree.treesInTheBlock - obtainMeanOfTreesInTheBlock;
      aux = aux * aux;
      sum += aux;
    });

    let variance = sum / TreeListInTheBlock.length;
    return Math.sqrt(variance);
  }

  async applyFilters(idProject: number, idUnitWork: number, readFilterDto: ReadFilterDto) {
    return readFilterDto;
  }

  async findAllTreesByUnitWork(idProject: number, idUnitWork: number) {
    const trees = await this.unitWorkRepository
      .createQueryBuilder('unit_work')
      .innerJoinAndSelect('unit_work.project', 'project')
      .innerJoinAndSelect('project.trees', 'tree')
      .innerJoinAndSelect('tree.neighborhood', 'neighborhood')
      .where('unit_work.idUnitWork = :idUnitWork', { idUnitWork })
      .andWhere('project.idProject = :idProject', { idProject })
      .andWhere('neighborhood.id_neighborhood = unit_work.neighborhoodId')
      .andWhere('unit_work.unitWork_2 is null')
      .select([
        'tree.idTree AS "idTree"',
        'tree.address AS "address"',
        'tree.datetime AS "datetime"',
        'tree.treeValue AS "treeValue"',
        'tree.treeTypeName AS "treeTypeName"',
        'tree.risk AS "risk"',
      ])
      .getRawMany();

    return trees;
  }

  async getCoordinatesOfNeighborhood(idUnitWork: number) {
    const idNeighborhood = await this.findNeighborhoodId(idUnitWork);
    const result = await this.unitWorkRepository.query(
      `SELECT ST_AsGeoJSON(boundary) AS "boundaryGeoJson" FROM neighborhoods WHERE id_neighborhood = $1`,
      [idNeighborhood],
    );

    if (!result[0]?.boundaryGeoJson) return [];

    return (JSON.parse(result[0].boundaryGeoJson).coordinates[0] as [number, number][])
      .slice(0, -1)
      .map(([lng, lat]) => ({ latitude: lat, longitude: lng }));
  }

  async removeUnitWorksByProjectId(idProject: number): Promise<void> {
    await this.unitWorkRepository.delete({ projectId: idProject });
  }

  async getNeighborhoodDataByProject(idProject: number) {
    const [rows, speciesCounts, riskCounts] = await Promise.all([
      this.unitWorkRepository
        .createQueryBuilder('uw')
        .innerJoin('uw.neighborhood', 'neighborhood')
        .where('uw.projectId = :idProject', { idProject })
        .andWhere('uw.unitWork_2 is null')
        .select([
          'uw.idUnitWork AS "idUnitWork"',
          'neighborhood.idNeighborhood AS "idNeighborhood"',
          'neighborhood.neighborhoodName AS "neighborhoodName"',
          'ST_AsGeoJSON(neighborhood.boundary) AS "boundaryGeoJson"',
        ])
        .orderBy('neighborhood.idNeighborhood', 'ASC')
        .getRawMany(),
      this.treeService.getSpeciesCountsPerNeighborhood(idProject),
      this.treeService.getRiskCountsPerNeighborhood(idProject),
    ]);

    const neighborhoodMap = new Map<
      number,
      {
        idUnitWork: number;
        idNeighborhood: number;
        neighborhoodName: string;
        coordinates: { latitude: number; longitude: number }[];
        additionalInfo: {
          totalTreesCount: number;
          predominantSpecies: string | null;
          predominantRisk: number | null;
          simpsonIndex: number;
        };
      }
    >();

    for (const row of rows) {
      const coordinates = row.boundaryGeoJson
        ? (JSON.parse(row.boundaryGeoJson).coordinates[0] as [number, number][])
            .slice(0, -1)
            .map(([lng, lat]) => ({ latitude: lat, longitude: lng }))
        : [];

      neighborhoodMap.set(row.idNeighborhood, {
        idUnitWork: row.idUnitWork,
        idNeighborhood: row.idNeighborhood,
        neighborhoodName: row.neighborhoodName,
        coordinates,
        additionalInfo: { totalTreesCount: 0, predominantSpecies: null, predominantRisk: null, simpsonIndex: 0 },
      });
    }

    for (const [idNeighborhood, entry] of neighborhoodMap) {
      const countsForNeighborhood = speciesCounts.filter((s) => s.neighborhoodId == idNeighborhood);
      const speciesForNeighborhood = countsForNeighborhood.filter((s) => s.species !== null);
      const riskForNeighborhood = riskCounts.filter((r) => r.neighborhoodId == idNeighborhood);

      const totalTreesCount = countsForNeighborhood.reduce((sum, s) => sum + s.count, 0);
      const treesWithSpecies = speciesForNeighborhood.reduce((sum, s) => sum + s.count, 0);
      const predominantSpecies = speciesForNeighborhood.length > 0 ? speciesForNeighborhood[0].species : null;
      const predominantRisk = riskForNeighborhood.length > 0 ? riskForNeighborhood[0].risk : null;

      let simpsonIndex = 0;
      if (treesWithSpecies > 1) {
        const sumNiNi1 = speciesForNeighborhood.reduce((sum, s) => sum + s.count * (s.count - 1), 0);
        simpsonIndex = parseFloat((1 - sumNiNi1 / (treesWithSpecies * (treesWithSpecies - 1))).toFixed(4));
      }

      entry.additionalInfo = { totalTreesCount, predominantSpecies, predominantRisk, simpsonIndex };
    }

    return Array.from(neighborhoodMap.values());
  }
}
