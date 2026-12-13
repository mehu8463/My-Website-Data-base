import type { LocalEngineKey } from '../lib/localToolEngine';

export type AiToolCategoryId =
  | 'daily_ai'
  | 'social'
  | 'ethical_cyber'
  | 'daily_utils';

export interface AiToolCategory {
  id: AiToolCategoryId;
  label: string;
  bnLabel: string;
  description: string;
}

export interface AiToolDefinition {
  id: string;
  name: string;
  bnName: string;
  category: AiToolCategoryId;
  description: string;
  bnDescription: string;
  mode: 'local' | 'gemini';
  engineKey?: LocalEngineKey;
  systemPrompt?: string;
  inputLabel: string;
  bnInputLabel: string;
  extraLabel?: string;
  placeholder: string;
  sampleInput: string;
}

export const AI_TOOL_CATEGORIES: AiToolCategory[] = [
  {
    id: 'daily_ai',
    label: 'Daily AI Assistant',
    bnLabel: 'প্রতিদিনের এআই টুলস',
    description: 'Writing, Bangla-English translation, emails, CV, study & coding help',
  },
  {
    id: 'social',
    label: 'Social Media Tools',
    bnLabel: 'সোশ্যাল মিডিয়া টুলস',
    description: 'Facebook posts, YouTube scripts, Reels, hashtags & profile bios',
  },
  {
    id: 'ethical_cyber',
    label: 'Ethical Cyber & Safety',
    bnLabel: 'সাইবার ও এথিক্যাল হ্যাকিং',
    description: 'Passwords, phishing check, hashes & ethical cybersecurity defense',
  },
  {
    id: 'daily_utils',
    label: 'Everyday Calculators & Utils',
    bnLabel: 'দৈনন্দিন হিসাব ও ইউটিলিটি',
    description: 'Word count, discount, profit, EMI loan, BMI & JSON utilities',
  },
];
