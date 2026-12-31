import { ArgumentsHost, BadRequestException, Catch, Logger } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { QueryFailedError } from 'typeorm';

// PostgreSQL codes for errors caused by the received data, not by a failure of the server
const DATA_ERRORS: Record<string, string> = {
  '22001': 'Un texto es demasiado largo',
  '22003': 'Un número está fuera del rango permitido',
  '22007': 'Una fecha no es válida',
  '22008': 'Una fecha no es válida',
  '22P02': 'Un dato no tiene el formato esperado',
  '23502': 'Falta completar un dato obligatorio',
  '23503': 'El registro está relacionado con otro que no existe o que todavía lo usa',
  '23505': 'Ya existe un registro con esos datos',
};

// Answers 400 with an explanation instead of a generic 500 when the database rejects the received data
@Catch(QueryFailedError)
export class DatabaseExceptionFilter extends BaseExceptionFilter {
  private readonly dbLogger = new Logger(DatabaseExceptionFilter.name);

  catch(exception: QueryFailedError<Error & { code?: string }>, host: ArgumentsHost) {
    const message = DATA_ERRORS[exception.driverError?.code];
    if (message) this.dbLogger.warn(exception.message);
    super.catch(message ? new BadRequestException(message) : exception, host);
  }
}
