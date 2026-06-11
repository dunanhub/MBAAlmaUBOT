import { IsOptional, IsString } from 'class-validator';
import { DEFAULT_EVENT_ID } from '../../../common/default-event';

export class CreateSpeakerDto {
  @IsOptional()
  @IsString()
  eventId: string = DEFAULT_EVENT_ID;

  @IsString()
  fullName!: string;

  @IsOptional()
  @IsString()
  bio?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  photoUrl?: string;
}
