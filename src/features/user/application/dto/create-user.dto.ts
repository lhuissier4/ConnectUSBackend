import { IsBoolean } from 'class-validator';
import { AccountFieldsDto } from './account-fields.dto';

/** Corps de `POST /users` : création d'un compte par un administrateur. */
export class CreateUserDto extends AccountFieldsDto {
  @IsBoolean()
  isAdmin!: boolean;
}
