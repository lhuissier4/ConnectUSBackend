import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { MESSAGE_CONTENT_MAX_LENGTH } from '../../domain/entities/message.entity';

export class EditMessageDto {
  @IsNotEmpty()
  @IsString()
  @MaxLength(MESSAGE_CONTENT_MAX_LENGTH)
  content: string;

  constructor(content: string) {
    this.content = content;
  }
}
