import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
} from '@nestjs/common';
import type { Response } from 'express';
import { InvalidCredentialsException } from '../domain/exceptions/invalid-credentials.exception';
import { NotAuthenticatedException } from '../domain/exceptions/not-authenticated.exception';
import { TooManyLoginAttemptsException } from '../domain/exceptions/too-many-login-attempts.exception';

@Catch(
  InvalidCredentialsException,
  NotAuthenticatedException,
  TooManyLoginAttemptsException,
)
export class AuthExceptionFilter implements ExceptionFilter {
  catch(
    exception:
      | InvalidCredentialsException
      | NotAuthenticatedException
      | TooManyLoginAttemptsException,
    host: ArgumentsHost,
  ): void {
    const response = host.switchToHttp().getResponse<Response>();

    if (exception instanceof TooManyLoginAttemptsException) {
      response
        .status(HttpStatus.TOO_MANY_REQUESTS)
        .setHeader('Retry-After', String(exception.retryAfterSeconds))
        .json({
          statusCode: HttpStatus.TOO_MANY_REQUESTS,
          message: exception.message,
        });
      return;
    }

    response.status(HttpStatus.UNAUTHORIZED).json({
      statusCode: HttpStatus.UNAUTHORIZED,
      message: exception.message,
    });
  }
}
