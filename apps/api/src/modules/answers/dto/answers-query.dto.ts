import { IsOptional, IsString } from 'class-validator';
import { DEFAULT_EVENT_ID } from '../../../common/default-event';

export class AnswersQueryDto {
  @IsOptional()
  @IsString()
  eventId: string = DEFAULT_EVENT_ID;

  @IsOptional()
  @IsString()
  questionId?: string;

  @IsOptional()
  @IsString()
  sessionId?: string;

  @IsOptional()
  @IsString()
  sessionOptionId?: string;
}
