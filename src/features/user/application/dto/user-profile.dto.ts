import { AccountStatus } from '../../domain/entities/account-status.enum';
import { StudentClass } from '../../domain/entities/student-class.enum';

/** Projection de lecture d'un compte : tout SAUF le haché du mot de passe. */
export interface UserProfileDto {
  firstName: string;
  lastName: string;
  email: string;
  statusInSchool: AccountStatus;
  isAdmin: boolean;
  phoneNumber?: string;
  photoUrl?: string;
  rgpdPreferences?: Record<string, unknown>;
  currentCourse?: string;
  studentClass?: StudentClass;
}
