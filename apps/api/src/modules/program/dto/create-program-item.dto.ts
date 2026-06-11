import { IsDateString, IsOptional, IsString } from 'class-validator';

export class CreateProgramItemDto {
  @IsString()
  eventDayId!: string;

  @IsOptional()
  @IsString()
  speakerId?: string;

  @IsOptional()
  @IsString()
  sessionId?: string;

  @IsDateString()
  startsAt!: string;

  @IsOptional()
  @IsDateString()
  endsAt?: string;

  @IsString()
  title!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  location?: string;
}
