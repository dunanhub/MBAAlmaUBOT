import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenerativeAI } from '@google/generative-ai';

export type GeminiReport = {
  summary: string;
  days?: Array<Record<string, unknown>>;
  sessions?: Array<Record<string, unknown>>;
  multiSessions?: Array<Record<string, unknown>>;
  mainThemes?: string[];
  themes: string[];
  frequentIdeas: string[];
  sentiment: string;
  problems: string[];
  insights: string[];
  recommendations: string[];
};

@Injectable()
export class GeminiClient {
  constructor(private readonly config: ConfigService) {}

  async generateReport(prompt: string): Promise<GeminiReport> {
    const apiKey = this.config.get<string>('GEMINI_API_KEY');
    if (!apiKey) {
      throw new ServiceUnavailableException('Gemini API key is not configured.');
    }

    const client = new GoogleGenerativeAI(apiKey);
    const model = client.getGenerativeModel({
      model: this.config.get<string>('GEMINI_MODEL') ?? 'gemini-1.5-flash',
      generationConfig: { responseMimeType: 'application/json' },
    });

    const result = await model.generateContent(prompt);
    const text = result.response.text();
    return this.parseReport(text);
  }

  private parseReport(text: string): GeminiReport {
    const parsed = JSON.parse(text) as Partial<GeminiReport>;
    return {
      summary: parsed.summary ?? '',
      days: parsed.days ?? [],
      sessions: parsed.sessions ?? [],
      multiSessions: parsed.multiSessions ?? [],
      mainThemes: parsed.mainThemes ?? parsed.themes ?? [],
      themes: parsed.themes ?? parsed.mainThemes ?? [],
      frequentIdeas: parsed.frequentIdeas ?? [],
      sentiment: parsed.sentiment ?? '',
      problems: parsed.problems ?? [],
      insights: parsed.insights ?? [],
      recommendations: parsed.recommendations ?? [],
    };
  }
}
