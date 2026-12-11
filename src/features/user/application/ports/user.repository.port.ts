import { UserEntity } from '../../domain/entities/user.entity';
import { UserCardDto } from '../dto/user-card.dto';

/**
 * Port de sortie : contrat de persistance des utilisateurs.
 * Le domaine et les cas d'usage en dépendent ; l'infrastructure le réalise
 * (cf. PostgresUserRepository). Toutes les méthodes échangent des UserEntity,
 * jamais des entités ORM.
 */
export interface IUserRepository {
  findById(id: number): Promise<UserEntity | null>;
  /** Projection publique (id + nom), sans donnée sensible, pour login/affichage. */
  findCardById(id: number): Promise<UserCardDto | null>;
  findByName(firstName: string, lastName: string): Promise<UserEntity[]>;
  /** Recherche par email, insensible à la casse ; `null` si aucun compte. */
  findByEmail(email: string): Promise<UserEntity | null>;
  /** Persiste le compte ; l'entité renvoyée porte l'`id` généré. */
  create(user: UserEntity): Promise<UserEntity>;
  /**
   * Persiste le compte ET l'acceptation de la version des CGU dans une seule
   * transaction : si l'un échoue, rien n'est écrit.
   */
  createWithTermsAcceptance(
    user: UserEntity,
    termsVersion: string,
  ): Promise<UserEntity>;
  delete(id: number): Promise<void>;
  isAdmin(userId: number): Promise<boolean>;
}

export const USER_REPOSITORY_PORT = Symbol('IUserRepository');
