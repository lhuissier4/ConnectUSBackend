import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { AccountStatus } from '../../domain/entities/account-status.enum';
import { StudentClass } from '../../domain/entities/student-class.enum';

/**
 * Champs communs à la création d'un compte, que ce soit par inscription
 * publique (RegisterUserDto) ou par un administrateur (CreateUserDto).
 * Les règles de validation sont ainsi identiques sur les deux chemins.
 *
 * `password` est le mot de passe EN CLAIR : il est haché côté serveur et
 * n'est jamais stocké ni renvoyé. Il n'existe volontairement pas de champ
 * `passwordHash` : `forbidNonWhitelisted` rejette toute requête qui en envoie.
 */
export abstract class AccountFieldsDto {
  @IsNotEmpty()
  @IsString()
  @MaxLength(100)
  firstName!: string;

  @IsNotEmpty()
  @IsString()
  @MaxLength(100)
  lastName!: string;

  @IsEmail()
  email!: string;

  @IsNotEmpty()
  @IsString()
  @MaxLength(128)
  password!: string;

  @IsEnum(AccountStatus)
  statusInSchool!: AccountStatus;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  phoneNumber?: string;

  @IsOptional()
  @IsString()
  photoUrl?: string;

  @IsOptional()
  @IsObject()
  rgpdPreferences?: Record<string, unknown>;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  currentCourse?: string;

  // Obligatoire pour un étudiant. Pour un non-étudiant, la présence d'une
  // classe est refusée par l'invariante de UserEntity (InvalidUserException → 400).
  @ValidateIf(
    (dto: AccountFieldsDto) => dto.statusInSchool === AccountStatus.STUDENT,
  )
  @IsEnum(StudentClass)
  @IsNotEmpty()
  studentClass?: StudentClass;
}
