import { IsDateString, IsIn, IsOptional, IsString } from 'class-validator';
import { DEFAULT_EVENT_ID } from '../../../common/default-event';

export class CreateSessionDto {
  @IsOptional()
  @IsString()
  eventId: string = DEFAULT_EVENT_ID;

  @IsString()
  eventDayId!: string;

  @IsOptional()
  @IsString()
  speakerId?: string;

  @IsString()
  title!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  location?: string;

  @IsOptional()
  @IsIn(['REGULAR', 'MULTI_GROUP'])
  type: 'REGULAR' | 'MULTI_GROUP' = 'REGULAR';

  @IsOptional()
  @IsDateString()
  startsAt?: string;

  @IsOptional()
  @IsDateString()
  endsAt?: string;
}
