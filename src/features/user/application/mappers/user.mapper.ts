import { UserEntity } from '../../domain/entities/user.entity';
import { AccountFieldsDto } from '../dto/account-fields.dto';
import { UserProfileDto } from '../dto/user-profile.dto';

/**
 * Mapper de la couche application : traduit entre les DTO d'entrée/sortie et
 * l'entité de domaine (UserEntity).
 *
 * Il appartient à la couche application — et non au domaine — car il dépend des
 * DTO : la règle de dépendance hexagonale interdit au domaine de connaître
 * les contrats des couches externes.
 */
export class UserMapper {
  /**
   * Projection de lecture « profil » : tous les champs SAUF passwordHash.
   * Évite d'exposer le hash de mot de passe sur le chemin de lecture client.
   */
  static user_entity_to_profile(user_entity: UserEntity): UserProfileDto {
    return {
      firstName: user_entity.firstName,
      lastName: user_entity.lastName,
      email: user_entity.email,
      statusInSchool: user_entity.statusInSchool,
      isAdmin: user_entity.isAdmin,
      phoneNumber: user_entity.phoneNumber,
      photoUrl: user_entity.photoUrl,
      rgpdPreferences: user_entity.rgpdPreferences,
      currentCourse: user_entity.currentCourse,
      studentClass: user_entity.studentClass,
    };
  }

  /**
   * Construit l'entité depuis un DTO de création. Le mot de passe en clair du
   * DTO n'est jamais copié : seul le haché calculé par le cas d'usage l'est.
   */
  static account_dto_to_user_entity(
    dto: AccountFieldsDto,
    passwordHash: string,
    isAdmin: boolean,
  ): UserEntity {
    return new UserEntity(
      dto.firstName,
      dto.lastName,
      dto.email,
      passwordHash,
      dto.statusInSchool,
      isAdmin,
      dto.phoneNumber,
      dto.photoUrl,
      dto.rgpdPreferences,
      dto.currentCourse,
      dto.studentClass,
    );
  }
}
