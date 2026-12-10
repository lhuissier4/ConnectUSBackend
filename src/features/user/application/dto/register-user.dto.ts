import { IsNotEmpty, IsString, Matches } from 'class-validator';
import { AccountFieldsDto } from './account-fields.dto';

/**
 * Corps de `POST /auth/register` : inscription publique.
 * Pas de `isAdmin` : un visiteur ne peut pas se déclarer administrateur
 * (le champ est rejeté par forbidNonWhitelisted).
 */
export class RegisterUserDto extends AccountFieldsDto {
  @IsNotEmpty()
  @IsString()
  @Matches(/^v[1-9]\d*$/)
  acceptedTermsVersion!: string;
}
