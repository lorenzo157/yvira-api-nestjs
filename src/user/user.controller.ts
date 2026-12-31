import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  ParseIntPipe,
  Delete,
  Query,
  Request,
  Res,
  BadRequestException,
  ForbiddenException,
  forwardRef,
  Inject,
  NotFoundException,
} from '@nestjs/common';
import { Response } from 'express';
import { UserService } from './user.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ReadUserDto } from './dto/read-user.dto';
import { Roles } from '../auth/role/role.decorator';
import { AuthRequest } from '../auth/auth-request';
import { AuthService } from '../auth/auth.service';
import { JWT_COOKIE_OPTIONS } from '../utils/constants';

@ApiTags('User')
@Roles('administrador')
@Controller('user')
export class UserController {
  constructor(
    private readonly userService: UserService,
    @Inject(forwardRef(() => AuthService)) private readonly authService: AuthService,
  ) {}

  // A new password closes the open sessions: whoever changed their own goes on working in this one
  private async updateUser(idUser: number, updateUserDto: UpdateUserDto, req: AuthRequest, res: Response) {
    const result = await this.userService.updateUserById(idUser, updateUserDto);
    if (updateUserDto.password && idUser === req.user.idUser) {
      res.cookie('access_token', await this.authService.reopenSession(idUser), JWT_COOKIE_OPTIONS);
    }
    return result;
  }

  @ApiOperation({ summary: '#M301: Crea un nuevo usuario' })
  @Post()
  async createUser(@Body() createUserDto: CreateUserDto) {
    return this.userService.createUser(createUserDto);
  }

  @ApiOperation({ summary: '#M302: Obtiene usuarios, opcionalmente filtrando por nombre, apellido, email o ID' })
  @Roles('administrador', 'gestor')
  @Get()
  async findUsers(@Request() req: AuthRequest, @Query('q') q?: string): Promise<Partial<ReadUserDto>[]> {
    if (req.user.role === 'administrador') {
      return this.userService.findUsers(q);
    }
    // A manager only looks for people to assign to a project
    if (!q?.trim()) {
      throw new BadRequestException('Hay que escribir un nombre, un email o un ID para buscar');
    }
    const users = await this.userService.findUsers(q);
    return users.map(({ idUser, firstName, lastName, email, roleName }) => ({ idUser, firstName, lastName, email, roleName }));
  }

  @ApiOperation({ summary: '#M309: Busca todos los roles' })
  @Roles('administrador', 'gestor')
  @Get('roles')
  async getAllRoles() {
    return this.userService.findAllRoles();
  }

  @ApiOperation({ summary: '#M304: Busca usuario por ID' })
  @Roles('administrador', 'gestor')
  @Get(':idUser')
  async findUserById(@Param('idUser', ParseIntPipe) idUser: number, @Request() req: AuthRequest): Promise<ReadUserDto> {
    if (req.user.role !== 'administrador' && idUser !== req.user.idUser) {
      throw new ForbiddenException('Solo puedes ver tu propio perfil');
    }
    const user = await this.userService.findUserById(idUser);
    if (!user) {
      throw new NotFoundException('El usuario no existe');
    }
    return user;
  }

  @ApiOperation({ summary: '#M305: Actualiza usuario por ID' })
  @Patch(':idUser')
  async updateUserById(
    @Param('idUser', ParseIntPipe) idUser: number,
    @Body() updateUserDto: UpdateUserDto,
    @Request() req: AuthRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.updateUser(idUser, updateUserDto, req, res);
  }

  @ApiOperation({ summary: '#M307: Edita el perfil propio (no permite cambiar el rol)' })
  @Roles('administrador', 'gestor', 'inspector')
  @Patch(':idUser/profile')
  async editProfile(
    @Param('idUser', ParseIntPipe) idUser: number,
    @Body() updateUserDto: UpdateUserDto,
    @Request() req: AuthRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (idUser !== req.user.idUser) {
      throw new ForbiddenException('Solo puedes editar tu propio perfil');
    }
    // Keep the current role: only an administrator can change it, through PATCH /user/:idUser
    return this.updateUser(idUser, { ...updateUserDto, roleName: req.user.role }, req, res);
  }

  @ApiOperation({ summary: '#M306: Eliminar usuario por ID' })
  @Delete(':idUser')
  async removeUserById(@Param('idUser', ParseIntPipe) idUser: number) {
    return this.userService.removeUserById(idUser);
  }
}
