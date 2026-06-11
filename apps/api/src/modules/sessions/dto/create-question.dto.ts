import { IsOptional, IsString } from 'class-validator';

export class CreateQuestionDto {
  @IsOptional()
  @IsString()
  sessionId?: string;

  @IsOptional()
  @IsString()
  sessionOptionId?: string;

  @IsString()
  text!: string;
}
