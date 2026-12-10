import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsPositive,
  IsString,
  MaxLength,
} from 'class-validator';
import { MESSAGE_CONTENT_MAX_LENGTH } from '../../domain/entities/message.entity';

export class SendMessageDto {
  @IsNotEmpty()
  @IsString()
  @MaxLength(MESSAGE_CONTENT_MAX_LENGTH)
  content: string;

  @IsOptional()
  @IsInt()
  @IsPositive()
  responseToMessageId?: number;

  constructor(content: string, responseToMessageId?: number) {
    this.content = content;
    this.responseToMessageId = responseToMessageId;
  }
}
