import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';
import { TermsAccountNotFoundException } from '../../domain/terms-account-not-found.exception';
import { TermsStatusAccessDeniedException } from '../../domain/terms-status-access-denied.exception';
import { TermsVersionNotCurrentException } from '../../domain/terms-version-not-current.exception';
import { TermsVersionNotFoundException } from '../../domain/terms-version-not-found.exception';

type HandledException =
  | TermsVersionNotFoundException
  | TermsVersionNotCurrentException
  | TermsStatusAccessDeniedException
  | TermsAccountNotFoundException;

@Catch(
  TermsVersionNotFoundException,
  TermsVersionNotCurrentException,
  TermsStatusAccessDeniedException,
  TermsAccountNotFoundException,
)
export class TermsExceptionFilter implements ExceptionFilter {
  catch(exception: HandledException, host: ArgumentsHost): void {
    const statusCode = this.statusFor(exception);
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(statusCode)
      .json({ statusCode, message: exception.message });
  }

  private statusFor(exception: HandledException): HttpStatus {
    if (exception instanceof TermsVersionNotCurrentException) {
      return HttpStatus.BAD_REQUEST;
    }
    if (exception instanceof TermsStatusAccessDeniedException) {
      return HttpStatus.FORBIDDEN;
    }
    return HttpStatus.NOT_FOUND;
  }
}
