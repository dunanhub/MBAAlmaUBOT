import { IsOptional, IsString } from 'class-validator';

export class CreateAnswerDto {
  @IsString()
  participantId!: string;

  @IsString()
  questionId!: string;

  @IsOptional()
  @IsString()
  sessionId?: string;

  @IsOptional()
  @IsString()
  sessionOptionId?: string;

  @IsString()
  answerText!: string;
}
