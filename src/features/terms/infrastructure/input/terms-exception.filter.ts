import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';
import { TermsVersionNotFoundException } from '../../domain/terms-version-not-found.exception';

@Catch(TermsVersionNotFoundException)
export class TermsExceptionFilter implements ExceptionFilter {
  catch(exception: TermsVersionNotFoundException, host: ArgumentsHost): void {
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(HttpStatus.NOT_FOUND)
      .json({ statusCode: HttpStatus.NOT_FOUND, message: exception.message });
  }
}
