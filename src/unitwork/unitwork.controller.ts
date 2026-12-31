import { Controller, Get, Post, Body, Patch, Param, ParseIntPipe, Delete, Request } from '@nestjs/common';
import { UnitWorkService } from './unitwork.service';
import { CreateCampaignDto } from './dto/create-campaign.dto';
import { UpdateCampaignDto } from './dto/update-campaign.dto';
import { ReadUnitWorkDto } from './dto/read-unitwork.dto';
import { ReadCampaignDto } from './dto/read-campaign.dto';
import { ReadFilterDto } from '../project/dto/read-filter.dto';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/role/role.decorator';
import { ProjectService } from '../project/project.service';
import { AuthRequest } from '../auth/auth-request';

@ApiTags('UnitWork')
@Roles('administrador', 'gestor')
@Controller('project/:idProject/unitwork/:idUnitWork')
// findProject throws if the user has no access to the project
export class UnitWorkController {
  constructor(
    private readonly unitworkService: UnitWorkService,
    private readonly projectService: ProjectService,
  ) {}

  // The web asks for campaigns as /project/0/unitwork/0/campaign/:id, so the project is taken from the record and not from the URL
  private async checkUnitWorkAccess(idUnitWork: number, req: AuthRequest): Promise<number> {
    const idProject = await this.unitworkService.findProjectIdByUnitWork(idUnitWork);
    await this.projectService.findProject(idProject, req.user.idUser, req.user.role);
    return idProject;
  }

  // Endpoint to fetch unit work assigned with the idProject
  @ApiOperation({ summary: '#M401: Busca todas las Unidades de Trabajo por ID de proyecto' })
  @Get()
  async findAllUnitWorksByIdProject(
    @Param('idProject', ParseIntPipe) idProject: number,
    @Request() req: AuthRequest,
  ): Promise<ReadUnitWorkDto[]> {
    await this.projectService.findProject(idProject, req.user.idUser, req.user.role);
    return this.unitworkService.findAllUnitWorksByIdProject(idProject);
  }

  // Generate unitwork for current project
  @ApiOperation({ summary: '#M402: Genera las Unidades de Trabajo por ID de proyecto' })
  @Post()
  async generateUnitWorksToProject(@Param('idProject', ParseIntPipe) idProject: number, @Request() req: AuthRequest) {
    await this.projectService.findProject(idProject, req.user.idUser, req.user.role);
    const generateUnitWorks = await this.unitworkService.generateUnitWorksToProject(idProject);
    if (!generateUnitWorks) {
      return false;
    } else {
      return true;
    }
  }

  // Create campaign
  @ApiOperation({ summary: '#M403: Crea una nueva campaña' })
  @Post('campaign')
  async createCampaign(
    @Param('idUnitWork', ParseIntPipe) idUnitWork: number,
    @Body() campaignDescription: CreateCampaignDto,
    @Request() req: AuthRequest,
  ) {
    await this.checkUnitWorkAccess(idUnitWork, req);
    return this.unitworkService.createCampaign(idUnitWork, campaignDescription);
  }

  // Endpoint to fetch all the campaigns associated with the idUnitWork
  @ApiOperation({ summary: '#M404: Busca todas las campañas por ID de Unidad de Trabajo' })
  @Get('campaign')
  async findAllCampaignsByIdUnitWork(
    @Param('idUnitWork', ParseIntPipe) idUnitWork: number,
    @Request() req: AuthRequest,
  ): Promise<ReadCampaignDto[]> {
    await this.checkUnitWorkAccess(idUnitWork, req);
    return this.unitworkService.findAllCampaignsByUnitWork(idUnitWork);
  }

  @ApiOperation({ summary: '#M405B: Busca una Unidad de Trabajo por ID' })
  @Get('details')
  async findUnitWorkById(@Param('idUnitWork', ParseIntPipe) idUnitWork: number, @Request() req: AuthRequest): Promise<ReadUnitWorkDto> {
    await this.checkUnitWorkAccess(idUnitWork, req);
    return this.unitworkService.findUnitWorkById(idUnitWork);
  }

  @ApiOperation({ summary: '#M405: Busca la desviacion estandar de la Unidad de Trabajo (barrio)' })
  @Get('stdev-trees-in-blocks')
  async calculateStandardDeviation(@Param('idUnitWork', ParseIntPipe) idUnitWork: number, @Request() req: AuthRequest) {
    const idProject = await this.checkUnitWorkAccess(idUnitWork, req);
    return this.unitworkService.calculateStandardDeviation(idProject, idUnitWork);
  }

  @ApiOperation({ summary: '#M406: Obtiene la media de arboles por ID de Proyecto (individual o unidad de trabajo)' })
  @Get('mean-trees-in-block')
  async getMeanOfTreesInBlock(@Param('idUnitWork', ParseIntPipe) idUnitWork: number, @Request() req: AuthRequest) {
    const idProject = await this.checkUnitWorkAccess(idUnitWork, req);
    return this.unitworkService.getMeanOfTreesInBlock(idProject, idUnitWork);
  }

  @ApiOperation({ summary: '#M407: Calcula la cantidad de arboles de Proyecto y Unidad de Trabajo' })
  @Get('qty-trees-in-population')
  async getMeanOfNeighborhood(@Param('idUnitWork', ParseIntPipe) idUnitWork: number, @Request() req: AuthRequest) {
    const idProject = await this.checkUnitWorkAccess(idUnitWork, req);
    return this.unitworkService.getTreesQtyPopulationInNeighborhoodUW(idUnitWork, idProject);
  }

  @ApiOperation({ summary: '#M409: Actualiza Campaña por ID' })
  @Patch('campaign/:idCampaign')
  async updateCampaignById(
    @Param('idCampaign', ParseIntPipe) idCampaign: number,
    @Body() updateCampaignDto: UpdateCampaignDto,
    @Request() req: AuthRequest,
  ) {
    await this.checkUnitWorkAccess(idCampaign, req);
    return this.unitworkService.updateCampaignById(idCampaign, updateCampaignDto);
  }

  @ApiOperation({ summary: '#M410: Elimina Campaña por ID' })
  @Delete('campaign/:idCampaign')
  async removeCampaignById(@Param('idCampaign', ParseIntPipe) idCampaign: number, @Request() req: AuthRequest) {
    await this.checkUnitWorkAccess(idCampaign, req);
    return this.unitworkService.removeCampaignById(idCampaign);
  }

  @ApiOperation({ summary: '#M411: Busca campaña por ID de Campaña' })
  @Get('campaign/:idCampaign')
  async getCampaignById(@Param('idCampaign', ParseIntPipe) idCampaign: number, @Request() req: AuthRequest): Promise<ReadCampaignDto> {
    await this.checkUnitWorkAccess(idCampaign, req);
    return this.unitworkService.getCampaignById(idCampaign);
  }

  @ApiOperation({ summary: '#M412: Calcula los valores del trabajo restante de la Unidad de Trabajo' })
  @Get('calculate')
  async calculateUnitWorkThroughCampaigns(
    @Param('idUnitWork', ParseIntPipe) idUnitWork: number,
    @Request() req: AuthRequest,
  ): Promise<ReadUnitWorkDto> {
    await this.checkUnitWorkAccess(idUnitWork, req);
    return this.unitworkService.calculateDataOfUnitWorkThroughCampaigns(idUnitWork);
  }

  @ApiOperation({ summary: '#M413: Calcula los valores del trabajo restante de la Unidad de Trabajo' })
  @Get('apply-filters')
  async applyFilters(
    @Param('idProject', ParseIntPipe) idProject: number,
    @Param('idUnitWork', ParseIntPipe) idUnitWork: number,
    @Body() readFilterDto: ReadFilterDto,
  ) {
    return this.unitworkService.applyFilters(idProject, idUnitWork, readFilterDto);
  }

  @ApiOperation({ summary: '#M414: Busca los arboles por ID de Unidad de Trabajo' })
  @Get('trees')
  async findAllTreesByUnitWork(@Param('idUnitWork', ParseIntPipe) idUnitWork: number, @Request() req: AuthRequest) {
    const idProject = await this.checkUnitWorkAccess(idUnitWork, req);
    return this.unitworkService.findAllTreesByUnitWork(idProject, idUnitWork);
  }

  @ApiOperation({ summary: '#M415: Obtiene las coordenadas del barrio para graficar el contorno' })
  @Get('neighborhood-coordinates')
  async getCoordinatesOfNeighborhood(@Param('idUnitWork', ParseIntPipe) idUnitWork: number, @Request() req: AuthRequest) {
    await this.checkUnitWorkAccess(idUnitWork, req);
    return this.unitworkService.getCoordinatesOfNeighborhood(idUnitWork);
  }

  @ApiOperation({ summary: '#M416: Elimina todas las Unidades de Trabajo de un proyecto' })
  @Delete('delete-unitworks')
  async removeUnitWorksByProjectId(@Param('idProject', ParseIntPipe) idProject: number, @Request() req: AuthRequest) {
    await this.projectService.findProject(idProject, req.user.idUser, req.user.role);
    await this.unitworkService.removeUnitWorksByProjectId(idProject);
    return true;
  }
}
