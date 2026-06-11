import { IsBoolean, IsIn, IsOptional, IsString } from 'class-validator';
import { DEFAULT_EVENT_ID } from '../../../common/default-event';

export class GenerateReportDto {
  @IsOptional()
  @IsString()
  eventId: string = DEFAULT_EVENT_ID;

  @IsIn(['QUESTION', 'SESSION', 'SESSION_OPTION', 'DAY', 'EVENT'])
  scope!: 'QUESTION' | 'SESSION' | 'SESSION_OPTION' | 'DAY' | 'EVENT';

  @IsOptional()
  @IsString()
  questionId?: string;

  @IsOptional()
  @IsString()
  sessionId?: string;

  @IsOptional()
  @IsString()
  sessionOptionId?: string;

  @IsOptional()
  @IsString()
  eventDayId?: string;

  @IsOptional()
  @IsBoolean()
  regenerate?: boolean;
}
