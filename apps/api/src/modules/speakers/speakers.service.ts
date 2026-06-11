import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { mkdir, writeFile } from 'fs/promises';
import { extname, join } from 'path';
import { DEFAULT_EVENT_ID } from '../../common/default-event';
import { EventQueryDto } from '../../common/dto/event-query.dto';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSpeakerDto } from './dto/create-speaker.dto';
import { UpdateSpeakerDto } from './dto/update-speaker.dto';
import { UploadedImageFile } from './uploaded-image-file.type';

@Injectable()
export class SpeakersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  list(query: EventQueryDto) {
    return this.prisma.speaker.findMany({
      where: { eventId: query.eventId },
      orderBy: { fullName: 'asc' },
    });
  }

  async create(dto: CreateSpeakerDto & { name?: string }, file?: UploadedImageFile) {
    const photoUrl = file ? await this.storeImage(file) : dto.photoUrl;

    return this.prisma.speaker.create({
      data: {
        eventId: dto.eventId ?? DEFAULT_EVENT_ID,
        fullName: dto.fullName ?? dto.name ?? '',
        bio: dto.bio,
        description: dto.description,
        photoUrl,
      },
    });
  }

  async update(id: string, dto: UpdateSpeakerDto & { name?: string }, file?: UploadedImageFile) {
    const photoUrl = file ? await this.storeImage(file) : dto.photoUrl;

    return this.prisma.speaker.update({
      where: { id },
      data: {
        eventId: dto.eventId,
        fullName: dto.fullName ?? dto.name,
        bio: dto.bio,
        description: dto.description,
        ...(photoUrl ? { photoUrl } : {}),
      },
    });
  }

  async upload(file?: UploadedImageFile) {
    const photoUrl = await this.storeImage(file);
    return { photoUrl };
  }

  private async storeImage(file?: UploadedImageFile) {
    if (!file) {
      throw new BadRequestException('Image file is required');
    }

    if (!file.mimetype.startsWith('image/')) {
      throw new BadRequestException('Only image uploads are supported');
    }

    const extension = extname(file.originalname) || this.extensionFromMime(file.mimetype);
    const filename = `${randomUUID()}${extension}`;
    const uploadsDir = join(process.cwd(), 'uploads', 'speakers');

    await mkdir(uploadsDir, { recursive: true });
    await writeFile(join(uploadsDir, filename), file.buffer);

    return `/uploads/speakers/${filename}`;
  }

  remove(id: string) {
    return this.prisma.speaker.delete({ where: { id } });
  }

  private extensionFromMime(mimetype: string) {
    if (mimetype === 'image/png') return '.png';
    if (mimetype === 'image/webp') return '.webp';
    return '.jpg';
  }
}
