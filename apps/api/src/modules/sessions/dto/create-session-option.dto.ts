import { IsOptional, IsString } from 'class-validator';

export class CreateSessionOptionDto {
  @IsString()
  title!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  location?: string;
}
