import { applyDecorators } from '@nestjs/common';
import { IsString, MinLength } from 'class-validator';

export const IsNewPassword = () => applyDecorators(IsString(), MinLength(6, { message: 'La contraseña necesita al menos 6 caracteres' }));
