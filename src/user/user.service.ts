import { BadRequestException, forwardRef, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Raw, Repository } from 'typeorm';
import { Users } from './entities/Users';
import { UpdateUserDto } from './dto/update-user.dto';
import { CreateUserDto } from './dto/create-user.dto';
import { Cities } from '../location/entities/Cities';
import { ReadUserDto } from './dto/read-user.dto';
import { Roles } from './entities/Roles';
import { AuthService } from '../auth/auth.service';

// Juan@x.com and juan@x.com are the same account
const sameEmail = (email: string) => Raw((column) => `LOWER(${column}) = LOWER(:email)`, { email: email.trim() });

@Injectable()
export class UserService {
  constructor(
    @InjectRepository(Users) private readonly userRepository: Repository<Users>,
    @InjectRepository(Cities) private readonly cityRepository: Repository<Cities>,
    @InjectRepository(Roles) private roleRepository: Repository<Roles>,
    @Inject(forwardRef(() => AuthService)) private readonly authService: AuthService,
  ) {}
  async createUser(createUserDto: CreateUserDto): Promise<boolean> {
    const { email, password, provinceName, cityName, roleName, ...userData } = createUserDto;

    // Check if the email is already in use
    const existingUser = await this.userRepository.findOne({ where: { email: sameEmail(email) } });
    if (existingUser) {
      throw new BadRequestException('Ya existe un usuario con ese email');
    }

    const city = await this.cityRepository.findOne({
      where: { cityName: cityName, province: { provinceName: provinceName } },
      relations: ['province'],
    });
    if (!city) {
      throw new BadRequestException('La ciudad no existe en esa provincia');
    }

    const role = await this.roleRepository.findOne({ where: { roleName: roleName } });
    if (!role) {
      throw new BadRequestException('El rol no existe');
    }

    // Hash the password
    const hashedPassword = await this.authService.hashPassword(password);

    // Create the new user entity
    const newUser = this.userRepository.create({
      ...userData,
      email: email,
      password: hashedPassword,
      city: city,
      role: role,
    });

    await this.userRepository.save(newUser);
    return true;
  }

  async findByEmail(email: string): Promise<Users | undefined> {
    return this.userRepository.findOne({ where: { email: sameEmail(email) }, relations: ['role'] });
  }

  async findWithRole(idUser: number): Promise<Users | null> {
    return this.userRepository.findOne({ where: { idUser }, relations: ['role'] });
  }

  async findUsers(search?: string): Promise<ReadUserDto[]> {
    const qb = this.userRepository
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.role', 'role')
      .leftJoinAndSelect('user.city', 'city')
      .leftJoinAndSelect('city.province', 'province')
      .select([
        'user.idUser AS "idUser"',
        'user.firstName AS "firstName"',
        'user.lastName AS "lastName"',
        'user.email AS "email"',
        'role.roleName AS "roleName"',
        'user.phoneNumber AS "phoneNumber"',
        'user.address AS "address"',
        'user.heightMeters AS "heightMeters"',
        'city.cityName AS "cityName"',
        'province.provinceName AS "provinceName"',
      ]);

    if (search) {
      const term = search.toLowerCase();
      const isNumeric = !isNaN(Number(search));
      qb.where(
        'LOWER(user.firstName) LIKE :term OR LOWER(user.lastName) LIKE :term OR LOWER(user.email) LIKE :term' +
          (isNumeric ? ' OR user.idUser = :id' : ''),
        { term: `%${term}%`, ...(isNumeric && { id: Number(search) }) },
      );
    }

    const users = await qb.getRawMany();

    return users.map((u) => ({
      idUser: u.idUser,
      firstName: u.firstName,
      lastName: u.lastName,
      email: u.email,
      roleName: u.roleName ?? 'N/A',
      phoneNumber: u.phoneNumber ?? null,
      address: u.address ?? null,
      heightMeters: u.heightMeters ?? null,
      cityName: u.cityName ?? 'N/A',
      provinceName: u.provinceName ?? 'N/A',
    }));
  }

  async findUserById(idUser: number): Promise<ReadUserDto> {
    const user = await this.userRepository
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.role', 'role')
      .leftJoinAndSelect('user.city', 'city')
      .leftJoinAndSelect('city.province', 'province')
      .where('user.idUser = :idUser', { idUser })
      .select([
        'user.idUser AS "idUser"',
        'user.firstName AS "firstName"',
        'user.lastName AS "lastName"',
        'user.email AS "email"',
        'role.roleName AS "roleName"',
        'user.phoneNumber AS "phoneNumber"',
        'user.address AS "address"',
        'user.heightMeters AS "heightMeters"',
        'city.cityName AS "cityName"',
        'province.provinceName AS "provinceName"',
      ])
      .getRawOne();

    if (!user) {
      return null;
    }

    return {
      idUser: user.idUser,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      roleName: user.roleName || 'N/A',
      phoneNumber: user.phoneNumber || null,
      address: user.address || null,
      heightMeters: user.heightMeters ?? null,
      cityName: user.cityName || 'N/A',
      provinceName: user.provinceName || 'N/A',
    };
  }

  async removeUserById(idUser: number) {
    const user = await this.userRepository.findOne({
      where: { idUser },
      relations: ['projects', 'projectUsers', 'role'],
    });

    if (!user) {
      throw new NotFoundException('El usuario no existe');
    }

    if (user.role?.roleName === 'administrador') {
      await this.checkOtherAdminExists(idUser);
    }

    if (user.projects?.length > 0) {
      throw new BadRequestException('No se puede eliminar: el usuario creó proyectos');
    }

    if (user.projectUsers?.length > 0) {
      throw new BadRequestException('No se puede eliminar: el usuario está asignado a proyectos');
    }

    await this.userRepository.delete({ idUser });
    return true;
  }

  async updateUserById(idUser: number, updateUserDto: UpdateUserDto) {
    const user = await this.findUserById(idUser);

    if (!user) {
      throw new NotFoundException('El usuario no existe');
    }

    const { firstName, lastName, email, phoneNumber, address, heightMeters, cityName, provinceName, roleName, password } = updateUserDto;

    // What is not sent stays as it was
    const changesCity = Boolean(cityName || provinceName);
    const city =
      changesCity &&
      (await this.cityRepository.findOne({
        where: { cityName: cityName || user.cityName, province: { provinceName: provinceName || user.provinceName } },
        relations: ['province'],
      }));

    if (changesCity && !city) {
      throw new BadRequestException('La ciudad no existe en esa provincia');
    }

    const role = roleName && (await this.roleRepository.findOne({ where: { roleName } }));
    if (roleName && !role) {
      throw new BadRequestException('El rol no existe');
    }

    if (role && user.roleName === 'administrador' && role.roleName !== 'administrador') {
      await this.checkOtherAdminExists(idUser);
    }

    if (email && (await this.userRepository.exists({ where: { email: sameEmail(email), idUser: Not(idUser) } }))) {
      throw new BadRequestException('Ya existe un usuario con ese email');
    }

    const hashedPassword = password ? await this.authService.hashPassword(password) : null;

    const partialUpdate = {
      ...(firstName && { firstName }),
      ...(lastName && { lastName }),
      ...(email && { email }),
      ...(hashedPassword && { password: hashedPassword }),
      // Optional data: sending it empty deletes it
      ...(address !== undefined && { address: address || null }),
      ...(heightMeters !== undefined && { heightMeters }),
      ...(city && { city }),
      ...(role && { role }),
      ...(phoneNumber !== undefined && { phoneNumber: phoneNumber || null }),
    };

    const result = await this.userRepository.update(idUser, partialUpdate);

    if (result.affected === 0) {
      throw new NotFoundException('El usuario no existe');
    }

    return result;
  }

  // Without an administrator nobody could manage the users again
  private async checkOtherAdminExists(idUser: number) {
    const exists = await this.userRepository.exists({ where: { idUser: Not(idUser), role: { roleName: 'administrador' } } });
    if (!exists) {
      throw new BadRequestException('Es el único administrador: primero hay que crear otro');
    }
  }

  async findAllRoles() {
    const roles = await this.roleRepository
      .createQueryBuilder('roles')
      .select(['roles.idRole AS "idRole"', 'roles.roleName AS "roleName"'])
      .orderBy('roles.roleName')
      .groupBy('roles.idRole')
      .getRawMany();

    return roles;
  }

  async findRoleByIdUser(idUser: number): Promise<string> {
    const user = await this.userRepository.findOne({
      where: { idUser: idUser },
      relations: ['role'],
    });
    return user.role.roleName;
  }
}
