import { Type } from 'class-transformer';
import { IsArray, IsIn, IsOptional, IsString, ValidateNested } from 'class-validator';
import { DEFAULT_EVENT_ID } from '../../../common/default-event';

export class ManageSessionOptionDto {
  @IsOptional()
  @IsString()
  id?: string;

  @IsOptional()
  @IsString()
  questionId?: string;

  @IsString()
  title!: string;

  @IsString()
  question!: string;
}

export class ManageSessionDto {
  @IsOptional()
  @IsString()
  eventId: string = DEFAULT_EVENT_ID;

  @IsString()
  eventDayId!: string;

  @IsString()
  title!: string;

  @IsIn(['REGULAR', 'MULTI_GROUP'])
  type!: 'REGULAR' | 'MULTI_GROUP';

  @IsOptional()
  @IsString()
  question?: string;

  @IsOptional()
  @IsString()
  questionId?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ManageSessionOptionDto)
  options?: ManageSessionOptionDto[];
}
