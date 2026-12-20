import 'dotenv/config';

export const env = {
  port: Number(process.env.PORT) || 4000,
  clothsyApiKey: process.env.CLOTHSY_API_KEY || '',
  clothsyBaseUrl: process.env.CLOTHSY_BASE_URL || 'https://api.clothsyai.fabricvton.com/api/v1',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  openaiApiKey: process.env.OPENAI_API_KEY || ''
};
