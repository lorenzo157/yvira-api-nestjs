import { Controller, Get, Post, Body, Param, ParseIntPipe, Delete, Put, Query, Request } from '@nestjs/common';
import { TreeService } from './tree.service';
import { CreateTreeDto } from './dto/create-tree.dto';
import { FilteredTreesDto } from './dto/filtered-trees.dto';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/role/role.decorator';
import { AuthRequest } from '../auth/auth-request';
import { ProjectService } from '../project/project.service';

@ApiTags('Tree')
@Roles('administrador', 'gestor')
@Controller('project/:idProject/tree')
// findProject throws if the user has no access to the project
export class TreeController {
  constructor(
    private readonly treeService: TreeService,
    private readonly projectService: ProjectService,
  ) {}

  // The web and the app ask for a tree as /project/0/tree/:idTree, so the project is taken from the tree and not from the URL
  private async checkTreeAccess(idTree: number, req: AuthRequest) {
    const idProject = await this.treeService.findProjectIdByTree(idTree);
    await this.projectService.findProject(idProject, req.user.idUser, req.user.role);
  }

  // CREATE a new tree for a specific project
  @ApiOperation({ summary: '#M101: Crea un nuevo arbol para un proyecto específico' })
  @Roles('administrador', 'gestor', 'inspector')
  @Post()
  async createTree(@Body() createTreeDto: CreateTreeDto, @Request() req: AuthRequest) {
    await this.projectService.findProject(createTreeDto.projectId, req.user.idUser, req.user.role);
    return this.treeService.createTree(createTreeDto);
  }

  // READ, Fetch all trees associated with a specific project, but only general atributes not specific
  @ApiOperation({ summary: '#M102: Busca todos los árboles por ID de Proyecto' })
  @Roles('administrador', 'gestor', 'inspector')
  @Get()
  async findAllTreesByIdProject(
    @Param('idProject', ParseIntPipe) idProject: number,
    @Query('idUnitWork', new ParseIntPipe({ optional: true })) idUnitWork: number,
    @Request() req: AuthRequest,
  ) {
    return this.treeService.findAllTreesByIdProject(idProject, idUnitWork, req.user.idUser, req.user.role);
  }

  // READ, Fetch a specific tree with all the properties includes relationship by idTree
  @ApiOperation({ summary: '#M104: Obtiene un árbol por ID' })
  @Roles('administrador', 'gestor', 'inspector')
  @Get(':idTree')
  async getTreeById(@Param('idTree', ParseIntPipe) idTree: number, @Request() req: AuthRequest) {
    await this.checkTreeAccess(idTree, req);
    return this.treeService.findTreeById(idTree);
  }

  @ApiOperation({ summary: '#M105: Actualiza un  arbol por ID' })
  @Roles('administrador', 'gestor', 'inspector')
  @Put(':idTree')
  async updateTreeById(@Param('idTree', ParseIntPipe) idTree: number, @Body() updateTreeDto: CreateTreeDto, @Request() req: AuthRequest) {
    await this.checkTreeAccess(idTree, req);
    await this.projectService.findProject(updateTreeDto.projectId, req.user.idUser, req.user.role);
    return this.treeService.updateTreeById(idTree, updateTreeDto);
  }

  //DELETE tree by id
  @ApiOperation({ summary: '#M106: Borra un arbol por ID' })
  @Delete(':idTree')
  async removeTreeById(@Param('idTree', ParseIntPipe) idTree: number, @Request() req: AuthRequest) {
    await this.checkTreeAccess(idTree, req);
    return this.treeService.removeTreeById(idTree);
  }

  @ApiOperation({ summary: '#M107: Obtiene los datos para poblar los filtros por proyecto y UdT' })
  @Get(':idUnitWork/get-all-filters')
  async getAllFiltersByProjectAndNeighborhood(
    @Param('idUnitWork', ParseIntPipe) idUnitWork: number,
    @Param('idProject', ParseIntPipe) idProject: number,
    @Query('filterNames') filterNames: string,
    @Request() req: AuthRequest,
  ) {
    await this.projectService.findProject(idProject, req.user.idUser, req.user.role);
    const filterNamesArray = filterNames ? filterNames.split(',') : [];
    return this.treeService.getFiltersByProjectAndNeighborhood(idProject, idUnitWork, filterNamesArray);
  }

  @ApiOperation({ summary: '#M108: Obtiene todos los árboles filtrados' })
  @Post('filtered-trees')
  async getFilteredTrees(@Param('idProject', ParseIntPipe) idProject: number, @Body() body: FilteredTreesDto, @Request() req: AuthRequest) {
    await this.projectService.findProject(idProject, req.user.idUser, req.user.role);
    const result = await this.treeService.getFilteredTrees(idProject, body.filters ?? {}, body.neighborhoodIds);
    return result;
  }
}
