import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { CreateTreeDto } from './dto/create-tree.dto';
import { DataSource, QueryRunner, Repository } from 'typeorm';
import { Filter } from './dto/filter';
import { Trees } from './entities/Trees';
import { InjectRepository } from '@nestjs/typeorm';
import { Pests } from './entities/Pests';
import { ProjectService } from '../project/project.service';
import { PestTree } from './entities/PestTree';
import { InterventionTree } from './entities/InterventionTree';
import { Interventions } from './entities/Interventions';
import { DefectTree } from './entities/DefectTree';
import { Defects } from './entities/Defects';
import { ConflictTree } from './entities/ConflictTree';
import { Conflicts } from './entities/Conflicts';
import { Diseases } from './entities/Diseases';
import { DiseaseTree } from './entities/DiseaseTree';
import { SimplyReadTreeDto } from './dto/simply-read-tree.dto';
import { ReadTreeDto } from './dto/read-tree.dto';
import { FileStorageFactory } from '../utils/file-storage.factory';
import { PATH_TREES_PHOTOS } from '../utils/constants';
import { UnitWork } from '../unitwork/entities/UnitWork';
import { Projects } from '../project/entities/Projects';
import { randomUUID } from 'crypto';
import { basename } from 'path';

// How the filter options show an empty value
const NOT_SPECIFIED = 'No especifica';

const BOOLEAN_FILTERS = ['isDead', 'isMissing', 'isMovable', 'isRestrictable', 'exposedRoots'];
// Filters by a column of the tree
const TREE_FILTERS = [
  ...BOOLEAN_FILTERS,
  'dch',
  'perimeter',
  'height',
  'incline',
  'potentialDamage',
  'frequencyUse',
  'risk',
  'species',
  'gender',
  'treeTypeName',
  'windExposure',
  'vigor',
  'canopyDensity',
  'growthSpace',
  'streetMateriality',
  'treeValue',
  'useUnderTheTree',
];

// Filters by something a tree can have several of
const RELATION_FILTERS = new Map([
  ['diseases', { entity: DiseaseTree, field: 'disease' }],
  ['pests', { entity: PestTree, field: 'pest' }],
  ['conflicts', { entity: ConflictTree, field: 'conflict' }],
  ['intervention', { entity: InterventionTree, field: 'intervention' }],
]);

// Diseases and pests are not here because an unknown one is added to its table
const UNKNOWN_NAME = { conflict: 'Conflicto desconocido', intervention: 'Intervención desconocida' };

@Injectable()
export class TreeService {
  private readonly logger = new Logger(TreeService.name);

  constructor(
    @InjectRepository(Trees) private readonly treeRepository: Repository<Trees>,
    @InjectRepository(Conflicts) private readonly conflictRepository: Repository<Conflicts>,
    @InjectRepository(ConflictTree) private readonly conflictTreeRepository: Repository<ConflictTree>,
    @InjectRepository(DefectTree) private readonly defectTreeRepository: Repository<DefectTree>,
    @InjectRepository(Diseases) private readonly diseaseRepository: Repository<Diseases>,
    @InjectRepository(DiseaseTree) private readonly diseaseTreeRepository: Repository<DiseaseTree>,
    @InjectRepository(Interventions) private readonly interventionRepository: Repository<Interventions>,
    @InjectRepository(InterventionTree) private readonly interventionTreeRepository: Repository<InterventionTree>,
    @InjectRepository(Pests) private readonly pestRepository: Repository<Pests>,
    @InjectRepository(PestTree) private readonly pestTreeRepository: Repository<PestTree>,
    private readonly projectService: ProjectService,
    private readonly fileStorageFactory: FileStorageFactory,
    private readonly dataSource: DataSource,
  ) {}

  async createTree(createTreeDto: CreateTreeDto): Promise<number> {
    const { idTree, isNew } = await this.insertTree(createTreeDto);
    // The first answer did not reach the app, and the inspector may have corrected something before trying again
    return isNew ? idTree : this.updateTreeById(idTree, createTreeDto);
  }

  // Every survey has its own start time, so the same one in the same project is a repeated attempt and not another tree
  private async findSameSurvey(projectId: number, startTime: Date, queryRunner: QueryRunner): Promise<Trees | null> {
    if (!startTime) return null;
    // Waits until the first attempt ends, in case it is still being saved
    await queryRunner.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`${projectId} ${startTime.toISOString()}`]);
    return queryRunner.manager.findOne(Trees, { where: { project: { idProject: projectId }, treeInfoCollectionStartTime: startTime } });
  }

  // Inside a transaction every query has to go through its queryRunner. Asking the pool for another connection while holding one
  // blocks the whole API when many trees are saved at once: each one waits for a connection that the others never release
  private async insertTree(createTreeDto: CreateTreeDto): Promise<{ idTree: number; isNew: boolean }> {
    const { conflictsNames, createDefectsDtos, diseasesNames, interventionsNames, pestsNames, projectId, photoFile, ...treeData } =
      createTreeDto;

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    let newPhoto: string;
    try {
      const savedBefore = await this.findSameSurvey(projectId, treeData.treeInfoCollectionStartTime, queryRunner);
      if (savedBefore) {
        await queryRunner.commitTransaction();
        return { idTree: savedBefore.idTree, isNew: false };
      }

      let newTree = this.treeRepository.create({
        ...treeData,
        // The neighborhood is not set here: a trigger of the database does it from the coordinates
        datetime: new Date(),
        project: { idProject: projectId },
      });

      newTree = await queryRunner.manager.save(Trees, newTree);

      await this.saveManyToManyRelations(
        conflictsNames,
        this.conflictRepository,
        this.conflictTreeRepository,
        newTree,
        'conflict',
        queryRunner,
      );
      await this.saveManyToManyRelations(
        diseasesNames,
        this.diseaseRepository,
        this.diseaseTreeRepository,
        newTree,
        'disease',
        queryRunner,
      );
      await this.saveManyToManyRelations(
        interventionsNames,
        this.interventionRepository,
        this.interventionTreeRepository,
        newTree,
        'intervention',
        queryRunner,
      );
      await this.saveManyToManyRelations(pestsNames, this.pestRepository, this.pestTreeRepository, newTree, 'pest', queryRunner);

      if (createDefectsDtos?.length > 0) {
        for (const defectDto of createDefectsDtos) {
          const entity = await queryRunner.manager.findOne(Defects, {
            where: { defectName: defectDto.defectName },
          });
          if (!entity) {
            throw new BadRequestException(`Defecto desconocido: ${defectDto.defectName}`);
          }

          const defectTree = this.defectTreeRepository.create({
            tree: newTree,
            defect: entity,
            defectValue: defectDto.defectValue,
            textDefectValue: defectDto.textDefectValue,
            branches: defectDto.branches,
          });
          await queryRunner.manager.save(DefectTree, defectTree);
        }
      }
      if (photoFile) {
        newPhoto = await this.uploadPhoto(newTree.idTree, photoFile);
        // Update only this column: saving the whole tree would erase the neighborhood set by the trigger
        await queryRunner.manager.update(Trees, { idTree: newTree.idTree }, { pathPhoto: newPhoto });
      }
      await queryRunner.commitTransaction();
      return { idTree: newTree.idTree, isNew: true };
    } catch (error) {
      await queryRunner.rollbackTransaction();
      await this.removePhotos([newPhoto]);
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  private async saveManyToManyRelations(
    names: string[], // Array of entity names (e.g., pestNames, diseaseNames)
    entityRepository: Repository<any>, // Repository for the main entity (e.g., pestRepository, diseaseRepository)
    relationRepository: Repository<any>, // Repository for the relation (e.g., pestTreeRepository)
    tree: Trees, // The tree entity being associated
    entityField: string, // The field name in the relation entity (e.g., 'pest' or 'disease')
    queryRunner: QueryRunner,
  ) {
    if (names?.length > 0) {
      for (const name of new Set(names)) {
        let entity = await queryRunner.manager.findOne(entityRepository.target, {
          where: { [entityField + 'Name']: name },
        });

        // If entityField is 'disease' or 'pest' and entity does not exist, create it
        if ((entityField === 'disease' || entityField === 'pest') && !entity) {
          entity = entityRepository.create({ [`${entityField}Name`]: name });
          entity = await queryRunner.manager.save(entityRepository.target, entity);
        }

        if (!entity) {
          throw new BadRequestException(`${UNKNOWN_NAME[entityField]}: ${name}`);
        }

        const relation = relationRepository.create({
          tree: tree,
          [entityField]: entity, // Dynamically set the field (e.g., 'pest', 'disease')
        });
        await queryRunner.manager.save(relationRepository.target, relation);
      }
    }
  }

  async findAllTreesByIdProject(idProject: number, idUnitWork?: number, idUser?: number, role?: string): Promise<SimplyReadTreeDto[]> {
    // Access check: throws ForbiddenException if role doesn't have access to this project
    await this.projectService.findProject(idProject, idUser, role);

    const qb = this.treeRepository
      .createQueryBuilder('tree')
      .innerJoin('tree.project', 'project')
      .leftJoin('tree.neighborhood', 'neighborhood')
      .where('project.idProject = :idProject', { idProject })
      .select([
        'tree.idTree AS "idTree"',
        'tree.address AS "address"',
        'tree.datetime AS "datetime"',
        'tree.treeValue AS "treeValue"',
        'tree.risk AS "risk"',
        'tree.height AS "height"',
        'tree.latitude AS "latitude"',
        'tree.longitude AS "longitude"',
        'neighborhood.idNeighborhood AS "idNeighborhood"',
        'neighborhood.neighborhoodName AS "neighborhoodName"',
        'tree.treeTypeName AS "treeTypeName"',
        'tree.dch AS "dch"',
      ]);

    if (idUnitWork) {
      qb.andWhere('neighborhood.idNeighborhood = (SELECT uw.neighborhood_id FROM unit_work uw WHERE uw.id_unit_work = :idUnitWork)', {
        idUnitWork,
      });
    }

    return qb.orderBy('tree.idTree', 'ASC').getRawMany();
  }

  async findProjectIdByTree(idTree: number): Promise<number> {
    const tree = await this.treeRepository.findOne({ where: { idTree }, relations: ['project'] });
    if (!tree) {
      throw new NotFoundException('El árbol no existe');
    }
    return tree.project.idProject;
  }

  async findTreeById(idTree: number): Promise<ReadTreeDto> {
    const tree = await this.treeRepository
      .createQueryBuilder('tree')
      .leftJoinAndSelect('tree.neighborhood', 'neighborhood')
      .leftJoinAndSelect('tree.conflictTrees', 'conflictTrees')
      .leftJoinAndSelect('conflictTrees.conflict', 'conflict')
      .leftJoinAndSelect('tree.defectTrees', 'defectTrees')
      .leftJoinAndSelect('defectTrees.defect', 'defect')
      .leftJoinAndSelect('tree.diseaseTrees', 'diseaseTrees')
      .leftJoinAndSelect('diseaseTrees.disease', 'disease')
      .leftJoinAndSelect('tree.interventionTrees', 'interventionTrees')
      .leftJoinAndSelect('interventionTrees.intervention', 'intervention')
      .leftJoinAndSelect('tree.pestTrees', 'pestTrees')
      .leftJoinAndSelect('pestTrees.pest', 'pest')
      .where('tree.idTree = :idTree', { idTree })
      .getOne();

    if (!tree) {
      return null;
    }
    let treeInfoCollectionTime: string | null = null;
    if (tree.treeInfoCollectionStartTime) {
      const diffMs = tree.datetime.getTime() - tree.treeInfoCollectionStartTime.getTime();
      const totalSeconds = Math.floor(diffMs / 1000);
      const hours = String(Math.floor(totalSeconds / 3600)).padStart(2, '0');
      const minutes = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, '0');
      const seconds = String(totalSeconds % 60).padStart(2, '0');
      treeInfoCollectionTime = `${hours}:${minutes}:${seconds}`;
    }

    const readTreeDto: ReadTreeDto = {
      idTree: tree.idTree,
      datetime: tree.datetime,
      pathPhoto: tree.pathPhoto,
      cityBlock: tree.cityBlock,
      perimeter: tree.perimeter,
      height: tree.height,
      incline: tree.incline,
      treesInTheBlock: tree.treesInTheBlock,
      useUnderTheTree: tree.useUnderTheTree,
      frequencyUse: tree.frequencyUse,
      potentialDamage: tree.potentialDamage,
      isMovable: tree.isMovable,
      isRestrictable: tree.isRestrictable,
      isMissing: tree.isMissing,
      isDead: tree.isDead,
      exposedRoots: tree.exposedRoots,
      dch: tree.dch,
      windExposure: tree.windExposure,
      vigor: tree.vigor,
      canopyDensity: tree.canopyDensity,
      growthSpace: tree.growthSpace,
      treeValue: tree.treeValue,
      streetMateriality: tree.streetMateriality,
      risk: tree.risk,
      address: tree.address,
      latitude: tree.latitude,
      longitude: tree.longitude,
      idNeighborhood: tree.neighborhood?.idNeighborhood ?? null,
      neighborhoodName: tree.neighborhood?.neighborhoodName,
      treeTypeName: tree.treeTypeName,
      gender: tree.gender,
      species: tree.species,
      scientificName: tree.scientificName,
      treeInfoCollectionTime: treeInfoCollectionTime,
      conflictsNames: tree.conflictTrees?.map((conflictTree) => conflictTree.conflict?.conflictName),
      diseasesNames: tree.diseaseTrees?.map((diseaseTree) => diseaseTree.disease?.diseaseName),
      interventionsNames: tree.interventionTrees?.map((interventionTree) => interventionTree.intervention?.interventionName),
      pestsNames: tree.pestTrees?.map((pestTree) => pestTree.pest?.pestName),
      readDefectDto: tree.defectTrees.map((defectTree) => ({
        defectName: defectTree.defect?.defectName,
        defectZone: defectTree.defect?.defectZone,
        defectValue: defectTree.defectValue,
        textDefectValue: defectTree.textDefectValue,
        branches: defectTree.branches,
      })),
    };

    return readTreeDto;
  }

  async updateTreeById(idTree: number, createTreeDto: CreateTreeDto) {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    const {
      conflictsNames,
      createDefectsDtos,
      diseasesNames,
      interventionsNames,
      pestsNames,
      latitude,
      longitude,
      projectId,
      photoFile,
      removePhoto,
      ...treeData
    } = createTreeDto;

    let newPhoto: string;
    let replacedPhoto: string;
    try {
      // Two requests editing the same tree take turns, so they don't write its defects, pests, etc. twice
      await queryRunner.query('SELECT 1 FROM trees WHERE id_tree = $1 FOR UPDATE', [idTree]);
      const existingTree = await queryRunner.manager.findOne(Trees, {
        where: { idTree },
        relations: ['project', 'conflictTrees', 'diseaseTrees', 'interventionTrees', 'pestTrees', 'defectTrees'],
      });

      if (!existingTree) {
        throw new NotFoundException('El árbol no existe');
      }

      // Update coordinates
      if (latitude && longitude) {
        existingTree.latitude = latitude;
        existingTree.longitude = longitude;
      }

      // Update project if changed
      if (projectId && projectId !== existingTree.project.idProject) {
        existingTree.project = { idProject: projectId } as Projects;
      }

      // Editing keeps the date and the duration of the original survey (the app sends a new start time every time the form is opened)
      delete treeData.treeInfoCollectionStartTime;

      // Update tree data
      Object.assign(existingTree, treeData);

      // Save updated tree
      const updatedTree = await queryRunner.manager.save(Trees, existingTree);

      // Update many-to-many relations
      // First, remove existing relations
      await queryRunner.manager.delete(ConflictTree, { tree: { idTree } });
      await queryRunner.manager.delete(DiseaseTree, { tree: { idTree } });
      await queryRunner.manager.delete(InterventionTree, { tree: { idTree } });
      await queryRunner.manager.delete(PestTree, { tree: { idTree } });
      await queryRunner.manager.delete(DefectTree, { tree: { idTree } });

      // Then create new relations
      await this.saveManyToManyRelations(
        conflictsNames,
        this.conflictRepository,
        this.conflictTreeRepository,
        updatedTree,
        'conflict',
        queryRunner,
      );

      await this.saveManyToManyRelations(
        diseasesNames,
        this.diseaseRepository,
        this.diseaseTreeRepository,
        updatedTree,
        'disease',
        queryRunner,
      );

      await this.saveManyToManyRelations(
        interventionsNames,
        this.interventionRepository,
        this.interventionTreeRepository,
        updatedTree,
        'intervention',
        queryRunner,
      );

      await this.saveManyToManyRelations(pestsNames, this.pestRepository, this.pestTreeRepository, updatedTree, 'pest', queryRunner);

      // Handle defects
      if (createDefectsDtos?.length > 0) {
        for (const defectDto of createDefectsDtos) {
          const entity = await queryRunner.manager.findOne(Defects, {
            where: { defectName: defectDto.defectName },
          });
          if (!entity) {
            throw new BadRequestException(`Defecto desconocido: ${defectDto.defectName}`);
          }

          const defectTree = this.defectTreeRepository.create({
            tree: updatedTree,
            defect: entity,
            defectValue: defectDto.defectValue,
            textDefectValue: defectDto.textDefectValue,
            branches: defectDto.branches,
          });
          await queryRunner.manager.save(DefectTree, defectTree);
        }
      }
      if (photoFile || removePhoto) {
        replacedPhoto = existingTree.pathPhoto;
        newPhoto = photoFile && (await this.uploadPhoto(idTree, photoFile));
        // Don't save the entire tree object again, just update the pathPhoto column directly
        await queryRunner.manager.update(Trees, { idTree }, { pathPhoto: newPhoto || null });
      }
      await queryRunner.commitTransaction();
    } catch (error) {
      await queryRunner.rollbackTransaction();
      await this.removePhotos([newPhoto]);
      throw error;
    } finally {
      await queryRunner.release();
    }

    await this.removePhotos([replacedPhoto]);
    return idTree;
  }

  async removeTreeById(idTree: number): Promise<void> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const tree = await queryRunner.manager.findOne(Trees, { where: { idTree } });
      if (!tree) {
        await queryRunner.rollbackTransaction();
        return;
      }
      await queryRunner.manager.delete(Trees, { idTree });

      if (tree.pathPhoto) {
        await this.deletePhoto(tree.pathPhoto);
      }

      await queryRunner.commitTransaction();
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async getNeighborhoodIdByUnitWork(idProject: number, idUnitWork: number) {
    const unitWork = await this.dataSource.getRepository(UnitWork).findOne({ where: { idUnitWork, projectId: idProject } });
    if (!unitWork) {
      throw new NotFoundException('La unidad de trabajo no existe en este proyecto');
    }

    return unitWork.neighborhoodId;
  }

  async getFilteredTrees(idProject: number, filters: Record<string, string[]>, neighborhoodIds?: number[]): Promise<ReadTreeDto[]> {
    const query = this.treeRepository
      .createQueryBuilder('tree')
      .innerJoin('tree.project', 'project')
      .leftJoinAndSelect('tree.neighborhood', 'neighborhood')
      .leftJoinAndSelect('tree.conflictTrees', 'conflictTrees')
      .leftJoinAndSelect('conflictTrees.conflict', 'conflict')
      .leftJoinAndSelect('tree.defectTrees', 'defectTrees')
      .leftJoinAndSelect('defectTrees.defect', 'defect')
      .leftJoinAndSelect('tree.diseaseTrees', 'diseaseTrees')
      .leftJoinAndSelect('diseaseTrees.disease', 'disease')
      .leftJoinAndSelect('tree.interventionTrees', 'interventionTrees')
      .leftJoinAndSelect('interventionTrees.intervention', 'intervention')
      .leftJoinAndSelect('tree.pestTrees', 'pestTrees')
      .leftJoinAndSelect('pestTrees.pest', 'pest')
      .where('project.idProject = :idProject', { idProject });

    if (neighborhoodIds && neighborhoodIds.length > 0) {
      query.andWhere('neighborhood.idNeighborhood IN (:...neighborhoodIds)', { neighborhoodIds });
    }

    for (const [name, value] of Object.entries(filters)) {
      const values: string[] = [].concat(value ?? []);
      if (values.length === 0) continue;

      const relation = RELATION_FILTERS.get(name);
      if (!relation && !TREE_FILTERS.includes(name)) {
        throw new BadRequestException(`Filtro desconocido: ${name}`);
      }

      const specified = values.filter((option) => option !== NOT_SPECIFIED);
      const conditions: string[] = [];
      if (relation) {
        // In a subquery, so that the tree keeps all its interventions (pests, etc.) and not only the ones that match
        const ofTheTree = () => query.subQuery().select('1').from(relation.entity, 'item').where('item.tree = tree.idTree');
        const matching = ofTheTree().innerJoin(`item.${relation.field}`, 'named').andWhere(`named.${relation.field}Name IN (:...${name})`);
        if (specified.length > 0) conditions.push(`EXISTS ${matching.getQuery()}`);
        if (specified.length < values.length) conditions.push(`NOT EXISTS ${ofTheTree().getQuery()}`);
      } else {
        if (specified.length > 0) conditions.push(`tree.${name} IN (:...${name})`);
        if (specified.length < values.length) conditions.push(`tree.${name} IS NULL`);
      }

      query.andWhere(`(${conditions.join(' OR ')})`, {
        // The options of yes/no filters are 'Sí' and 'No'
        [name]: BOOLEAN_FILTERS.includes(name) ? specified.map((option) => ['Sí', 'true'].includes(option)) : specified,
      });
    }

    const trees = await query.orderBy('tree.idTree', 'ASC').getMany();

    return trees.map((tree) => {
      let treeInfoCollectionTime: string | null = null;
      if (tree.treeInfoCollectionStartTime) {
        const diffMs = tree.datetime.getTime() - tree.treeInfoCollectionStartTime.getTime();
        const totalSeconds = Math.floor(diffMs / 1000);
        const hours = String(Math.floor(totalSeconds / 3600)).padStart(2, '0');
        const minutes = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, '0');
        const seconds = String(totalSeconds % 60).padStart(2, '0');
        treeInfoCollectionTime = `${hours}:${minutes}:${seconds}`;
      }
      return {
        idTree: tree.idTree,
        datetime: tree.datetime,
        pathPhoto: tree.pathPhoto,
        cityBlock: tree.cityBlock,
        perimeter: tree.perimeter,
        height: tree.height,
        incline: tree.incline,
        treesInTheBlock: tree.treesInTheBlock,
        useUnderTheTree: tree.useUnderTheTree,
        frequencyUse: tree.frequencyUse,
        potentialDamage: tree.potentialDamage,
        isMovable: tree.isMovable,
        isRestrictable: tree.isRestrictable,
        isMissing: tree.isMissing,
        isDead: tree.isDead,
        exposedRoots: tree.exposedRoots,
        dch: tree.dch,
        windExposure: tree.windExposure,
        vigor: tree.vigor,
        canopyDensity: tree.canopyDensity,
        growthSpace: tree.growthSpace,
        treeValue: tree.treeValue,
        streetMateriality: tree.streetMateriality,
        risk: tree.risk,
        address: tree.address,
        latitude: tree.latitude,
        longitude: tree.longitude,
        idNeighborhood: tree.neighborhood?.idNeighborhood,
        neighborhoodName: tree.neighborhood?.neighborhoodName,
        treeTypeName: tree.treeTypeName,
        gender: tree.gender,
        species: tree.species,
        scientificName: tree.scientificName,
        treeInfoCollectionTime,
        conflictsNames: tree.conflictTrees?.map((ct) => ct.conflict?.conflictName),
        diseasesNames: tree.diseaseTrees?.map((dt) => dt.disease?.diseaseName),
        interventionsNames: tree.interventionTrees?.map((it) => it.intervention?.interventionName),
        pestsNames: tree.pestTrees?.map((pt) => pt.pest?.pestName),
        readDefectDto: tree.defectTrees?.map((dt) => ({
          defectName: dt.defect?.defectName,
          defectZone: dt.defect?.defectZone,
          defectValue: dt.defectValue,
          textDefectValue: dt.textDefectValue,
          branches: dt.branches,
        })),
      };
    });
  }

  async getFiltersByProjectAndNeighborhood(idProject: number, idUnitWork: number, filterNames: string | string[]): Promise<Filter[]> {
    const filterNamesArray = typeof filterNames === 'string' ? [filterNames] : filterNames;
    let idNeighborhood = 0;

    if (idUnitWork != 0) {
      idNeighborhood = await this.getNeighborhoodIdByUnitWork(idProject, idUnitWork);
    }

    const results = await Promise.all(
      filterNamesArray.map(async (filter) => {
        let values: Record<string, any>[] = [];

        values = await this.getValuesFilter(filter, idProject, idNeighborhood);

        return { filterName: filter, values };
      }),
    );

    return results.filter((result) => result.values.length > 0);
  }

  private readonly filterConfigs: Record<
    string,
    {
      select: string;
      orderBy: string;
      resultKey: string;
      mapperType: 'boolean' | 'booleanTruthy' | 'truthy' | 'nullCheck';
      extraJoins?: Array<{ path: string; alias: string }>;
    }
  > = {
    isMissing: {
      select: 'DISTINCT (tree.isMissing) AS "isMissing"',
      orderBy: 'tree.isMissing',
      resultKey: 'isMissing',
      mapperType: 'boolean',
    },
    isMovable: {
      select: 'DISTINCT (tree.isMovable) AS "isMovable"',
      orderBy: 'tree.isMovable',
      resultKey: 'isMovable',
      mapperType: 'booleanTruthy',
    },
    potentialDamage: {
      select: 'DISTINCT (tree.potentialDamage) AS "potentialDamage"',
      orderBy: 'tree.potentialDamage',
      resultKey: 'potentialDamage',
      mapperType: 'truthy',
    },
    frequencyUse: {
      select: 'DISTINCT (tree.frequencyUse) AS "frequencyUse"',
      orderBy: 'tree.frequencyUse',
      resultKey: 'frequencyUse',
      mapperType: 'nullCheck',
    },
    perimeter: {
      select: 'DISTINCT (tree.perimeter) AS "perimeter"',
      orderBy: 'tree.perimeter',
      resultKey: 'perimeter',
      mapperType: 'nullCheck',
    },
    incline: { select: 'DISTINCT (tree.incline) AS "incline"', orderBy: 'tree.incline', resultKey: 'incline', mapperType: 'nullCheck' },
    height: { select: 'DISTINCT (tree.height) AS "height"', orderBy: 'tree.height', resultKey: 'height', mapperType: 'nullCheck' },
    isRestrictable: {
      select: 'DISTINCT (tree.isRestrictable) AS "isRestrictable"',
      orderBy: 'tree.isRestrictable',
      resultKey: 'isRestrictable',
      mapperType: 'boolean',
    },
    dch: { select: 'DISTINCT (tree.DCH) AS "DCH"', orderBy: 'tree.DCH', resultKey: 'DCH', mapperType: 'nullCheck' },
    isDead: { select: 'DISTINCT (tree.isDead) AS "isDead"', orderBy: 'tree.isDead', resultKey: 'isDead', mapperType: 'boolean' },
    streetMateriality: {
      select: 'DISTINCT (tree.streetMateriality) AS "streetMateriality"',
      orderBy: 'tree.streetMateriality',
      resultKey: 'streetMateriality',
      mapperType: 'nullCheck',
    },
    growthSpace: {
      select: 'DISTINCT (tree.growthSpace) AS "growthSpace"',
      orderBy: 'tree.growthSpace',
      resultKey: 'growthSpace',
      mapperType: 'nullCheck',
    },
    canopyDensity: {
      select: 'DISTINCT (tree.canopyDensity) AS "canopyDensity"',
      orderBy: 'tree.canopyDensity',
      resultKey: 'canopyDensity',
      mapperType: 'nullCheck',
    },
    windExposure: {
      select: 'DISTINCT (tree.windExposure) AS "windExposure"',
      orderBy: 'tree.windExposure',
      resultKey: 'windExposure',
      mapperType: 'nullCheck',
    },
    exposedRoots: {
      select: 'DISTINCT (tree.exposedRoots) AS "exposedRoots"',
      orderBy: 'tree.exposedRoots',
      resultKey: 'exposedRoots',
      mapperType: 'boolean',
    },
    treeValue: {
      select: 'DISTINCT (tree.treeValue) AS "treeValue"',
      orderBy: 'tree.treeValue',
      resultKey: 'treeValue',
      mapperType: 'nullCheck',
    },
    treeTypeName: {
      select: 'DISTINCT (tree.treeTypeName) AS "treeTypeName"',
      orderBy: 'tree.treeTypeName',
      resultKey: 'treeTypeName',
      mapperType: 'nullCheck',
    },
    risk: { select: 'DISTINCT (tree.risk) AS "risk"', orderBy: 'tree.risk', resultKey: 'risk', mapperType: 'nullCheck' },
    vigor: { select: 'DISTINCT (tree.vigor) AS "vigor"', orderBy: 'tree.vigor', resultKey: 'vigor', mapperType: 'nullCheck' },
    species: { select: 'DISTINCT (tree.species) AS "species"', orderBy: 'tree.species', resultKey: 'species', mapperType: 'nullCheck' },
    diseases: {
      select: 'DISTINCT (disease.diseaseName) AS "diseases"',
      orderBy: 'disease.diseaseName',
      resultKey: 'diseases',
      mapperType: 'nullCheck',
      extraJoins: [
        { path: 'tree.diseaseTrees', alias: 'diseaseTree' },
        { path: 'diseaseTree.disease', alias: 'disease' },
      ],
    },
    intervention: {
      select: 'DISTINCT (intervention.interventionName) AS "intervention"',
      orderBy: 'intervention.interventionName',
      resultKey: 'intervention',
      mapperType: 'nullCheck',
      extraJoins: [
        { path: 'tree.interventionTrees', alias: 'interventionTree' },
        { path: 'interventionTree.intervention', alias: 'intervention' },
      ],
    },
    pests: {
      select: 'DISTINCT (pest.pestName) AS "pests"',
      orderBy: 'pest.pestName',
      resultKey: 'pests',
      mapperType: 'truthy',
      extraJoins: [
        { path: 'tree.pestTrees', alias: 'pestTree' },
        { path: 'pestTree.pest', alias: 'pest' },
      ],
    },
    conflicts: {
      select: 'DISTINCT (conflict.conflictName) AS "conflicts"',
      orderBy: 'conflict.conflictName',
      resultKey: 'conflicts',
      mapperType: 'nullCheck',
      extraJoins: [
        { path: 'tree.conflictTrees', alias: 'conflictTree' },
        { path: 'conflictTree.conflict', alias: 'conflict' },
      ],
    },
  };

  private async queryDistinctField(
    idProject: number,
    idNeighborhood: number,
    select: string,
    orderBy: string,
    extraJoins: Array<{ path: string; alias: string }> = [],
  ): Promise<Record<string, any>[]> {
    const qb = this.treeRepository.createQueryBuilder('tree').leftJoinAndSelect('tree.project', 'project');

    for (const join of extraJoins) {
      qb.leftJoinAndSelect(join.path, join.alias);
    }

    qb.where('project.idProject = :idProject', { idProject });

    if (idNeighborhood !== 0) {
      qb.leftJoinAndSelect('tree.neighborhood', 'neighborhood').andWhere('neighborhood.idNeighborhood = :idNeighborhood', {
        idNeighborhood,
      });
    }

    return qb.select([select]).orderBy(orderBy, 'ASC').getRawMany();
  }

  private mapFilterValue(value: any, mapperType: string): string {
    if (mapperType === 'boolean') {
      return value === true ? 'Sí' : value === false ? 'No' : 'No especifica';
    }
    if (mapperType === 'booleanTruthy') {
      return value ? 'Sí' : value === false ? 'No' : 'No especifica';
    }
    if (mapperType === 'truthy') {
      return value ? value : 'No especifica';
    }
    return value !== null ? value : 'No especifica';
  }

  private async getValuesFilter(filterName: string, idProject: number, idNeighborhood: number): Promise<Record<string, any>[]> {
    const config = this.filterConfigs[filterName];
    if (!config) {
      console.warn(`Filtro desconocido: ${filterName}`);
      return [];
    }

    const results = await this.queryDistinctField(idProject, idNeighborhood, config.select, config.orderBy, config.extraJoins);

    return results.map((result) => ({
      [config.resultKey]: this.mapFilterValue(result[config.resultKey], config.mapperType),
    }));
  }

  async getNeighborhoodsByProject(idProject: number): Promise<
    {
      idNeighborhood: number;
      neighborhoodName: string;
      numBlocksInNeighborhood: number;
      treesInNeighborhood: number;
      averageTreesInBlock: number;
    }[]
  > {
    return this.treeRepository
      .createQueryBuilder('trees')
      .innerJoin('trees.project', 'project')
      .innerJoin('trees.neighborhood', 'neighborhood')
      .leftJoin('neighborhood.unitWorks', 'uw', 'uw.projectId = :idProject', { idProject })
      .where('project.idProject = :idProject', { idProject })
      .andWhere('uw.idUnitWork IS NULL')
      .select([
        'neighborhood.idNeighborhood AS "idNeighborhood"',
        'neighborhood.neighborhoodName AS "neighborhoodName"',
        'neighborhood.numBlocksInNeighborhood AS "numBlocksInNeighborhood"',
        'COUNT(DISTINCT trees.idTree) AS "treesInNeighborhood"',
        'AVG(trees.treesInTheBlock) AS "averageTreesInBlock"',
      ])
      .groupBy('neighborhood.idNeighborhood')
      .getRawMany();
  }

  async countAllInterventionsByNeighborhood(
    idProject: number,
    idNeighborhood: number,
    treesInNeighborhood: number,
    estimatedTotal: number,
  ): Promise<Record<string, number>> {
    const result = await this.treeRepository
      .createQueryBuilder('tree')
      .innerJoin('tree.project', 'project')
      .innerJoin('tree.neighborhood', 'neighborhood')
      .innerJoin('tree.interventionTrees', 'interventionTree')
      .innerJoin('interventionTree.intervention', 'intervention')
      .where('project.idProject = :idProject', { idProject })
      .andWhere('neighborhood.idNeighborhood = :idNeighborhood', { idNeighborhood })
      .select('intervention.interventionName', 'interventionName')
      .addSelect('COUNT(*)', 'count')
      .groupBy('intervention.interventionName')
      .getRawMany();

    return Object.fromEntries(result.map((r) => [r.interventionName, Math.round((r.count / treesInNeighborhood) * estimatedTotal)]));
  }

  async getNumBlocksInNeighborhood(idProject: number, idNeighborhood: number): Promise<number | null> {
    const result = await this.treeRepository
      .createQueryBuilder('trees')
      .innerJoin('trees.neighborhood', 'neighborhood')
      .innerJoin('trees.project', 'project')
      .where('project.idProject = :idProject', { idProject })
      .andWhere('neighborhood.idNeighborhood = :idNeighborhood', { idNeighborhood })
      .select('neighborhood.numBlocksInNeighborhood AS "numBlocksInNeighborhood"')
      .getRawOne();
    return result?.numBlocksInNeighborhood ?? null;
  }

  async getTreesInTheBlockList(idProject: number, idNeighborhood: number): Promise<{ treesInTheBlock: number }[]> {
    return this.treeRepository
      .createQueryBuilder('trees')
      .innerJoin('trees.project', 'project')
      .innerJoin('trees.neighborhood', 'neighborhood')
      .where('project.idProject = :idProject', { idProject })
      .andWhere('neighborhood.idNeighborhood = :idNeighborhood', { idNeighborhood })
      .andWhere('trees.treesInTheBlock is not null')
      .select(['trees.treesInTheBlock AS "treesInTheBlock"'])
      .getRawMany();
  }

  async getMeanTreesInBlock(idProject: number, idNeighborhood: number): Promise<number | null> {
    const result = await this.treeRepository
      .createQueryBuilder('trees')
      .innerJoin('trees.project', 'project')
      .innerJoin('trees.neighborhood', 'neighborhood')
      .where('project.idProject = :idProject', { idProject })
      .andWhere('neighborhood.idNeighborhood = :idNeighborhood', { idNeighborhood })
      .select(['AVG(trees.treesInTheBlock) AS "meanOfTreesInTheBlock"'])
      .getRawOne();
    return result?.meanOfTreesInTheBlock ?? null;
  }

  async countTreesInNeighborhood(idProject: number, idNeighborhood: number): Promise<number> {
    const result = await this.treeRepository
      .createQueryBuilder('tree')
      .innerJoin('tree.project', 'project')
      .innerJoin('tree.neighborhood', 'neighborhood')
      .where('project.idProject = :idProject', { idProject })
      .andWhere('neighborhood.idNeighborhood = :idNeighborhood', { idNeighborhood })
      .select(['COUNT(*) AS "treesQty"'])
      .groupBy('tree.neighborhood')
      .getRawOne();
    return Math.round(result?.treesQty ?? 0);
  }

  // Includes the trees without a species (missing or dead ones), with species null
  async getSpeciesCountsPerNeighborhood(idProject: number): Promise<{ neighborhoodId: number; species: string | null; count: number }[]> {
    const rows = await this.treeRepository
      .createQueryBuilder('tree')
      .innerJoin('tree.project', 'project')
      .innerJoin('tree.neighborhood', 'neighborhood')
      .where('project.idProject = :idProject', { idProject })
      .select(['neighborhood.idNeighborhood AS "neighborhoodId"', 'tree.treeTypeName AS "species"', 'COUNT(*) AS "count"'])
      .groupBy('neighborhood.idNeighborhood')
      .addGroupBy('tree.treeTypeName')
      .orderBy('"count"', 'DESC')
      .addOrderBy('tree.treeTypeName', 'ASC')
      .getRawMany();
    return rows.map((r) => ({ neighborhoodId: r.neighborhoodId, species: r.species, count: parseInt(r.count, 10) }));
  }

  async getRiskCountsPerNeighborhood(idProject: number): Promise<{ neighborhoodId: number; risk: number; count: number }[]> {
    const rows = await this.treeRepository
      .createQueryBuilder('tree')
      .innerJoin('tree.project', 'project')
      .innerJoin('tree.neighborhood', 'neighborhood')
      .where('project.idProject = :idProject', { idProject })
      .andWhere('tree.risk IS NOT NULL')
      .select(['neighborhood.idNeighborhood AS "neighborhoodId"', 'tree.risk AS "risk"', 'COUNT(*) AS "count"'])
      .groupBy('neighborhood.idNeighborhood')
      .addGroupBy('tree.risk')
      .orderBy('"count"', 'DESC')
      .addOrderBy('tree.risk', 'DESC')
      .getRawMany();
    return rows.map((r) => ({ neighborhoodId: r.neighborhoodId, risk: r.risk, count: parseInt(r.count, 10) }));
  }

  // The name cannot be guessed, and it is a new one every time so that browsers do not go on showing the previous photo
  private async uploadPhoto(idTree: number, photoFile: string): Promise<string> {
    const fileStorageService = this.fileStorageFactory.getFileStorageService();
    const { url } = await fileStorageService.uploadFile(photoFile, `${PATH_TREES_PHOTOS}tree_${idTree}_${randomUUID()}.jpg`);
    return url;
  }

  // S3 returns the URL of a big file with the / of the folder encoded
  private async deletePhoto(pathPhoto: string): Promise<void> {
    const fileName = basename(decodeURIComponent(pathPhoto));
    await this.fileStorageFactory.getFileStorageService().deleteFile(`${PATH_TREES_PHOTOS}${fileName}`);
  }

  // The database is already saved at this point, so a photo that cannot be deleted is only reported
  async removePhotos(pathPhotos: string[]): Promise<void> {
    const photos = pathPhotos.filter(Boolean);
    const results = await Promise.allSettled(photos.map((pathPhoto) => this.deletePhoto(pathPhoto)));

    results.forEach((result, i) => {
      if (result.status === 'rejected') {
        this.logger.error(`No se pudo borrar la foto ${photos[i]}: ${result.reason?.message}`);
      }
    });
  }
}
