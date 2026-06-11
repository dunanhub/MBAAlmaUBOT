import { IsString } from 'class-validator';

export class UpdateQuestionDto {
  @IsString()
  text!: string;
}
