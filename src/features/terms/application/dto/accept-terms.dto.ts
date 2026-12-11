import { IsString, Matches } from 'class-validator';
import { TERMS_VERSION_PATTERN } from '../../domain/current-terms-version';

export class AcceptTermsDto {
  @IsString()
  @Matches(TERMS_VERSION_PATTERN, {
    message: 'version doit respecter le format v<entier> (ex. v1).',
  })
  version: string;
}
