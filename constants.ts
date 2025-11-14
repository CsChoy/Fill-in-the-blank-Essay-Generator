import type { Language, UiText } from './types';

export const LANGUAGES: { id: Language; name: string }[] = [
  { id: 'zh', name: '中文 (Chinese)' },
  { id: 'ms', name: 'Bahasa Melayu (Malay)' },
  { id: 'en', name: 'English' },
];

export const UI_TEXT: UiText = {
  title: {
    zh: '填空作文生成器',
    ms: 'Penjana Karangan Isi Tempat Kosong',
    en: 'Fill-in-the-Blank Essay Generator',
  },
  subtitle: {
    zh: '为三年级学生创建带有插图和词汇重点的练习。',
    ms: 'Cipta latihan untuk pelajar darjah tiga dengan ilustrasi dan fokus perbendaharaan kata.',
    en: 'Create exercises for third-graders with illustrations and vocabulary focus.',
  },
  essayLanguageLabel: {
    zh: '1. 选择文章语言',
    ms: '1. Pilih Bahasa Karangan',
    en: '1. Select Essay Language',
  },
  topicLabel: {
    zh: '2. 输入文章主题',
    ms: '2. Masukkan Topik Karangan',
    en: '2. Enter Essay Topic',
  },
  topicPlaceholder: {
    zh: '例如：一个晴朗的日子',
    ms: 'Contoh: Hari yang cerah',
    en: 'e.g., A sunny day',
  },
  randomButton: {
    zh: '随机',
    ms: 'Rawak',
    en: 'Random',
  },
  generateButton: {
    zh: '3. 生成文章',
    ms: '3. Jana Karangan',
    en: '3. Generate Essay',
  },
  generatingEssay: {
    zh: '正在生成文章和插图...',
    ms: 'Menjana karangan dan ilustrasi...',
    en: 'Generating essay and illustrations...',
  },
  generatingImages: {
    zh: '正在重新生成插图...',
    ms: 'Menjana semula ilustrasi...',
    en: 'Regenerating illustrations...',
  },
  regenerateImagesButton: {
    zh: '重新生成插图',
    ms: 'Jana Semula Ilustrasi',
    en: 'Regenerate Images',
  },
  exportButton: {
    zh: '导出为 PDF',
    ms: 'Eksport sebagai PDF',
    en: 'Export as PDF',
  },
  answersHeader: {
    zh: '答案选项 (拖动到上方填空)',
    ms: 'Pilihan Jawapan (Seret dan lepas ke atas)',
    en: 'Answer Choices (Drag and drop into the blanks above)',
  },
  errorOccurred: {
    zh: '发生错误',
    ms: 'Berlaku ralat',
    en: 'An error occurred',
  },
  submitButton: {
    zh: '提交答案',
    ms: 'Hantar Jawapan',
    en: 'Submit Answers',
  },
  score: {
    zh: '你的分数',
    ms: 'Skor Anda',
    en: 'Your Score',
  },
  correctMessage: {
    zh: '太棒了！全部正确！',
    ms: 'Hebat! Semua betul!',
    en: 'Great job! All correct!',
  },
  tryAgainMessage: {
    zh: '再试一次，你可以的！',
    ms: 'Cuba lagi, anda boleh!',
    en: 'Try again, you can do it!',
  },
  readAloudButton: {
    zh: '朗读文章',
    ms: 'Baca Dengan Kuat',
    en: 'Read Aloud',
  },
  stopReadingButton: {
    zh: '停止朗读',
    ms: 'Berhenti Membaca',
    en: 'Stop Reading',
  },
  voiceSelectLabel: {
    zh: '选择声音',
    ms: 'Pilih Suara',
    en: 'Select a Voice',
  },
  previewVoiceButton: {
    zh: '试听',
    ms: 'Pratonton',
    en: 'Preview',
  },
};
