import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';
import { EmailAlreadyUsedException } from '../../../domain/exceptions/email-already-used.exception';
import { InsufficientPermissionsException } from '../../../domain/exceptions/insufficient-permissions.exception';
import { InvalidUserException } from '../../../domain/exceptions/invalid-user.exception';
import { TermsVersionNotCurrentException } from '../../../domain/exceptions/terms-version-not-current.exception';
import { UserNotFoundException } from '../../../domain/exceptions/user-not-found.exception';

type HandledException =
  | UserNotFoundException
  | InsufficientPermissionsException
  | EmailAlreadyUsedException
  | InvalidUserException
  | TermsVersionNotCurrentException;

@Catch(
  UserNotFoundException,
  InsufficientPermissionsException,
  EmailAlreadyUsedException,
  InvalidUserException,
  TermsVersionNotCurrentException,
)
export class UserExceptionFilter implements ExceptionFilter {
  catch(exception: HandledException, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const statusCode = this.statusFor(exception);

    response.status(statusCode).json({
      statusCode,
      message: exception.message,
    });
  }

  private statusFor(exception: HandledException): HttpStatus {
    if (exception instanceof UserNotFoundException) {
      return HttpStatus.NOT_FOUND;
    }
    if (exception instanceof InsufficientPermissionsException) {
      return HttpStatus.FORBIDDEN;
    }
    if (exception instanceof EmailAlreadyUsedException) {
      return HttpStatus.CONFLICT;
    }
    // InvalidUserException, TermsVersionNotCurrentException : requête invalide.
    return HttpStatus.BAD_REQUEST;
  }
}
