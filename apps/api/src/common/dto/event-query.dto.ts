import { IsOptional, IsString } from 'class-validator';
import { DEFAULT_EVENT_ID } from '../default-event';

export class EventQueryDto {
  @IsOptional()
  @IsString()
  eventId: string = DEFAULT_EVENT_ID;
}
