import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  ParseIntPipe,
  Post,
  Query,
  Res,
  UseFilters,
} from '@nestjs/common';
import type { Response } from 'express';
import type { AuthenticatedUser } from '../../../auth/domain/authenticated-user';
import { CurrentUser } from '../../../auth/infrastructure/decorators';
import { CreateConversationDto } from '../../application/dto/create-conversation.dto';
import { EditMessageDto } from '../../application/dto/edit-message.dto';
import { SendMessageDto } from '../../application/dto/send-message.dto';
import { ChatExceptionFilter } from './filters/chat-exception.filter';
import { ChatService } from './chat.service';

@UseFilters(new ChatExceptionFilter())
@Controller('conversations')
export class ConversationController {
  constructor(private readonly chatService: ChatService) {}

  @Post()
  async createConversation(
    @Body() dto: CreateConversationDto,
    @CurrentUser() user: AuthenticatedUser,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.chatService.createConversation(
      user.id,
      dto.targetUserId,
    );
    res.status(result.created ? 201 : 200);
    return result.conversation;
  }

  @Get()
  listConversations(@CurrentUser() user: AuthenticatedUser) {
    return this.chatService.listConversations(user.id);
  }

  @Get(':id/messages')
  getMessages(
    @Param('id', ParseIntPipe) conversationId: number,
    @CurrentUser() user: AuthenticatedUser,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
    @Query('before', new ParseIntPipe({ optional: true })) before?: number,
  ) {
    return this.chatService.getConversationMessages(
      user.id,
      conversationId,
      limit,
      before,
    );
  }

  @Post(':id/messages')
  sendMessage(
    @Param('id', ParseIntPipe) conversationId: number,
    @Body() dto: SendMessageDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.chatService.sendMessage(
      user.id,
      conversationId,
      dto.content,
      dto.responseToMessageId,
    );
  }

  @Delete(':id/messages/:messageId')
  @HttpCode(204)
  async deleteMessage(
    @Param('id', ParseIntPipe) conversationId: number,
    @Param('messageId', ParseIntPipe) messageId: number,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<void> {
    await this.chatService.deleteMessage(user.id, conversationId, messageId);
  }

  @Patch(':id/messages/:messageId')
  editMessage(
    @Param('id', ParseIntPipe) conversationId: number,
    @Param('messageId', ParseIntPipe) messageId: number,
    @Body() dto: EditMessageDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.chatService.editMessage(
      user.id,
      conversationId,
      messageId,
      dto.content,
    );
  }
}
