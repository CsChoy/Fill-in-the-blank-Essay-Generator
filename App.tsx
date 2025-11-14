import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import type { Language, EssayData } from './types';
import { LANGUAGES, UI_TEXT } from './constants';
import { generateRandomTopic, generateEssay, generateIllustration } from './services/geminiService';

// Add global types to the window object
declare const jspdf: any;
declare const html2canvas: any;
declare const confetti: any;

// --- Helper Functions ---
const shuffleArray = <T,>(array: T[]): T[] => {
  return [...array].sort(() => Math.random() - 0.5);
};

const playSuccessSound = () => {
  const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
  const oscillator = audioContext.createOscillator();
  const gainNode = audioContext.createGain();
  oscillator.connect(gainNode);
  gainNode.connect(audioContext.destination);
  oscillator.type = 'sine';
  gainNode.gain.setValueAtTime(0, audioContext.currentTime);
  gainNode.gain.linearRampToValueAtTime(0.5, audioContext.currentTime + 0.01);
  oscillator.frequency.setValueAtTime(440, audioContext.currentTime); // A4
  oscillator.frequency.exponentialRampToValueAtTime(880, audioContext.currentTime + 0.2);
  gainNode.gain.exponentialRampToValueAtTime(0.00001, audioContext.currentTime + 0.3);
  oscillator.start(audioContext.currentTime);
  oscillator.stop(audioContext.currentTime + 0.3);
};


// --- UI Components ---

const LoadingSpinner: React.FC = () => (
  <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
  </svg>
);

const DropZone: React.FC<{
  index: number;
  content: string;
  isCorrect?: boolean;
  isSubmitted: boolean;
  onDrop: (index: number, answer: string) => void;
}> = ({ index, content, isCorrect, isSubmitted, onDrop }) => {
  const [isOver, setIsOver] = useState(false);

  const handleDragOver = (e: React.DragEvent<HTMLSpanElement>) => {
    e.preventDefault();
    setIsOver(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLSpanElement>) => {
    e.preventDefault();
    setIsOver(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLSpanElement>) => {
    e.preventDefault();
    setIsOver(false);
    const answer = e.dataTransfer.getData('text/plain');
    onDrop(index, answer);
  };

  const baseClasses = "inline-block px-3 py-0.5 rounded-md align-baseline transition-colors duration-200 min-w-20 text-center font-medium border-b-2";
  const statusClasses = isSubmitted
    ? isCorrect
      ? 'bg-green-100 border-green-500 text-green-800'
      : 'bg-red-100 border-red-500 text-red-800'
    : isOver
    ? 'bg-sky-100 border-sky-500'
    : 'bg-slate-100 border-slate-400 text-slate-700';

  return (
    <span
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`${baseClasses} ${statusClasses}`}
    >
      {content || `(${index + 1})`}
    </span>
  );
};


// --- Main App Component ---

export default function App() {
  const [uiLanguage, setUiLanguage] = useState<Language>('en');
  const [essayLanguage, setEssayLanguage] = useState<Language>('zh');
  const [topic, setTopic] = useState('');
  const [essayData, setEssayData] = useState<EssayData | null>(null);
  const [imageData, setImageData] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('');
  const [error, setError] = useState<string | null>(null);

  // New state for interactive features
  const [shuffledAnswers, setShuffledAnswers] = useState<string[]>([]);
  const [userAnswers, setUserAnswers] = useState<Record<number, string>>({});
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [score, setScore] = useState(0);

  // New state for TTS
  const [ttsVoices, setTtsVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState<string | undefined>(undefined);
  const [isSpeaking, setIsSpeaking] = useState(false);
  
  const contentRef = useRef<HTMLDivElement>(null);

  const t = useCallback((key: string) => UI_TEXT[key][uiLanguage], [uiLanguage]);

  // --- TTS Effects and Handlers ---
  useEffect(() => {
    const loadVoices = () => {
      const voices = window.speechSynthesis.getVoices();
      if (voices.length > 0) {
        const filteredVoices = voices.filter(voice => 
            voice.lang.startsWith('en') || 
            voice.lang.startsWith('zh') || 
            voice.lang.startsWith('ms')
        );
        setTtsVoices(filteredVoices);

        if(!selectedVoiceURI && filteredVoices.length > 0) {
            const defaultVoice = filteredVoices.find(v => v.lang.startsWith(uiLanguage)) || filteredVoices.find(v => v.default) || filteredVoices[0];
            if (defaultVoice) setSelectedVoiceURI(defaultVoice.voiceURI);
        }
      }
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => { window.speechSynthesis.onvoiceschanged = null; };
  }, [uiLanguage, selectedVoiceURI]);

  const handleReadAloud = useCallback(() => {
    if (!essayData) return;
    
    if (isSpeaking) {
        window.speechSynthesis.cancel();
        setIsSpeaking(false);
        return;
    };

    const essayTextForSpeech = essayData.essayWithBlanks.replace(/___\(\d+\)___/g, (match) => {
        const num = parseInt(match.replace(/\D/g, ''));
        return essayData.answers[num - 1] || 'blank';
    });
    const utterance = new SpeechSynthesisUtterance(`${essayData.title}. ${essayTextForSpeech}`);
    const selectedVoice = ttsVoices.find(v => v.voiceURI === selectedVoiceURI);
    if (selectedVoice) utterance.voice = selectedVoice;
    
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    window.speechSynthesis.speak(utterance);
  }, [essayData, selectedVoiceURI, isSpeaking, ttsVoices]);
  
  const handlePreviewVoice = useCallback((voiceURI: string) => {
    const voice = ttsVoices.find(v => v.voiceURI === voiceURI);
    if (!voice) return;
    const utterance = new SpeechSynthesisUtterance("Hello, this is my voice.");
    utterance.voice = voice;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }, [ttsVoices]);

  // --- Core Logic Handlers ---
  const resetState = () => {
    setEssayData(null);
    setImageData(null);
    setUserAnswers({});
    setShuffledAnswers([]);
    setIsSubmitted(false);
    setScore(0);
  };
  
  const handleGenerateRandomTopic = useCallback(async () => {
    try {
      setError(null);
      const randomTopic = await generateRandomTopic(essayLanguage);
      setTopic(randomTopic);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'An unknown error occurred.');
    }
  }, [essayLanguage]);

  const handleGenerateEssay = useCallback(async () => {
    if (!topic) {
      setError('Please enter a topic.');
      return;
    }
    setIsLoading(true);
    setLoadingMessage(t('generatingEssay'));
    setError(null);
    resetState();

    try {
      const data = await generateEssay(topic, essayLanguage);
      setEssayData(data);
      setShuffledAnswers(shuffleArray(data.answers));
      const essayTextForImage = data.essayWithBlanks.replace(/___\(\d+\)___/g, (match) => {
        const num = parseInt(match.replace(/\D/g, ''));
        return data.answers[num - 1] || '...';
      });
      const image = await generateIllustration(essayTextForImage);
      setImageData(image);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'An unknown error occurred.');
    } finally {
      setIsLoading(false);
      setLoadingMessage('');
    }
  }, [topic, essayLanguage, t]);

  const handleRegenerateImages = useCallback(async () => {
    if (!essayData) return;
    setIsLoading(true);
    setLoadingMessage(t('generatingImages'));
    setError(null);
    setImageData(null);
    try {
      const essayTextForImage = essayData.essayWithBlanks.replace(/___\(\d+\)___/g, (match) => {
        const num = parseInt(match.replace(/\D/g, ''));
        return essayData.answers[num - 1] || '...';
      });
      const image = await generateIllustration(essayTextForImage);
      setImageData(image);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'An unknown error occurred.');
    } finally {
      setIsLoading(false);
      setLoadingMessage('');
    }
  }, [essayData, t]);

  const handleExportPdf = useCallback(async () => {
    if (!contentRef.current) {
        setError("Failed to find content to export.");
        return;
    }
    setError(null);
    try {
        const canvas = await html2canvas(contentRef.current, { scale: 2 });
        const imgData = canvas.toDataURL('image/png');
        const { jsPDF } = jspdf;
        const pdf = new jsPDF('p', 'mm', 'a4');
        const pdfWidth = pdf.internal.pageSize.getWidth();
        const pdfHeight = pdf.internal.pageSize.getHeight();
        const canvasWidth = canvas.width;
        const canvasHeight = canvas.height;
        const canvasRatio = canvasWidth / canvasHeight;
        
        const finalWidth = pdfWidth - 20; // A4 width with margin
        const finalHeight = finalWidth / canvasRatio;

        let y = 10;
        if(finalHeight < pdfHeight) {
            y = (pdfHeight - finalHeight) / 2;
        }

        pdf.addImage(imgData, 'PNG', 10, y, finalWidth, finalHeight);
        pdf.save(`${essayData?.title.replace(/ /g, '_') || 'essay'}.pdf`);
    } catch (e) {
        console.error("Export failed:", e);
        setError("Failed to export document to PDF.");
    }
}, [essayData]);

  // --- Interactive Feature Handlers ---
 const handleDrop = (blankIndex: number, droppedAnswer: string) => {
    if (isSubmitted) return;

    // Find if the dropped answer was already in another box
    const existingIndex = Object.keys(userAnswers).find(key => userAnswers[Number(key)] === droppedAnswer);
    
    const newAnswers = { ...userAnswers };

    // If it was, clear the old box
    if (existingIndex !== undefined) {
      delete newAnswers[Number(existingIndex)];
    }
    
    // Set the new answer
    newAnswers[blankIndex] = droppedAnswer;
    setUserAnswers(newAnswers);
  };

  const handleSubmit = () => {
    if (!essayData) return;
    let currentScore = 0;
    for (let i = 0; i < essayData.answers.length; i++) {
      if (userAnswers[i] === essayData.answers[i]) {
        currentScore++;
      }
    }
    setScore(currentScore);
    setIsSubmitted(true);
    if (currentScore === essayData.answers.length) {
      confetti({ particleCount: 150, spread: 90, origin: { y: 0.6 } });
      playSuccessSound();
    }
  };

  const essayParts = useMemo(() => {
    if (!essayData) return [];
    return essayData.essayWithBlanks.split(/(___\(\d+\)___)/g).map((part, i) => {
      const match = part.match(/___\((\d+)\)___/);
      if (match) {
        const blankIndex = parseInt(match[1], 10) - 1;
        return (
          <DropZone
            key={`blank-${blankIndex}`}
            index={blankIndex}
            content={userAnswers[blankIndex] || ''}
            isCorrect={userAnswers[blankIndex] === essayData.answers[blankIndex]}
            isSubmitted={isSubmitted}
            onDrop={handleDrop}
          />
        );
      }
      return <span key={`text-${i}`}>{part}</span>;
    });
  }, [essayData, userAnswers, isSubmitted]);

  const availableAnswers = useMemo(() => {
    const usedAnswers = new Set(Object.values(userAnswers));
    return shuffledAnswers.filter(answer => !usedAnswers.has(answer));
  }, [shuffledAnswers, userAnswers]);


  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans">
      <div className="container mx-auto p-4 md:p-8 max-w-4xl">
        <header className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-3xl md:text-4xl font-bold text-slate-900">{t('title')}</h1>
            <p className="text-slate-600 mt-1">{t('subtitle')}</p>
          </div>
          <div className="relative">
            <select
              value={uiLanguage}
              onChange={(e) => setUiLanguage(e.target.value as Language)}
              className="bg-white border border-slate-300 rounded-md py-2 pl-3 pr-8 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              {LANGUAGES.map(lang => (
                <option key={lang.id} value={lang.id}>{lang.name.split(' ')[0]}</option>
              ))}
            </select>
          </div>
        </header>

        <main className="bg-white p-6 md:p-8 rounded-lg shadow-md">
          <div className="mb-6">
            <label className="block text-lg font-semibold text-gray-700 mb-2">{t('essayLanguageLabel')}</label>
            <div className="flex flex-wrap gap-2">
              {LANGUAGES.map((lang) => (
                <button key={lang.id} onClick={() => setEssayLanguage(lang.id)} className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${essayLanguage === lang.id ? 'bg-sky-600 text-white shadow' : 'bg-slate-200 text-slate-700 hover:bg-slate-300'}`}>
                  {lang.name}
                </button>
              ))}
            </div>
          </div>
          <div className="mb-6">
            <label htmlFor="topic-input" className="block text-lg font-semibold text-gray-700 mb-2">{t('topicLabel')}</label>
            <div className="flex gap-2">
              <input id="topic-input" type="text" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder={t('topicPlaceholder')} className="flex-grow w-full px-4 py-2 bg-white border border-slate-300 rounded-md text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500" disabled={isLoading} />
              <button onClick={handleGenerateRandomTopic} className="px-4 py-2 bg-slate-500 text-white rounded-md hover:bg-slate-600 transition-colors disabled:bg-slate-300" disabled={isLoading}>
                {t('randomButton')}
              </button>
            </div>
          </div>
          <div className="text-center">
            <button onClick={handleGenerateEssay} disabled={isLoading || !topic} className="w-full md:w-auto px-8 py-3 bg-sky-600 text-white font-bold rounded-lg shadow-md hover:bg-sky-700 transition-transform transform hover:scale-105 disabled:bg-sky-300 disabled:cursor-not-allowed disabled:transform-none flex items-center justify-center mx-auto">
              {isLoading && <LoadingSpinner />}
              {isLoading ? loadingMessage : t('generateButton')}
            </button>
          </div>
        </main>

        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded-md relative mt-6" role="alert">
            <strong className="font-bold">{t('errorOccurred')}: </strong>
            <span className="block sm:inline">{error}</span>
          </div>
        )}

        {essayData && (
          <div className="mt-6 animate-fade-in">
            <div className="bg-white p-6 md:p-8 rounded-lg shadow-md" ref={contentRef}>
              <h2 className="text-2xl md:text-3xl font-bold text-gray-800 mb-4 text-center">{essayData.title}</h2>
              {imageData && <div className="my-6 border rounded-lg overflow-hidden"><img src={imageData} alt="Illustration for the essay" className="w-full h-auto object-contain" /></div>}
              <div className="prose prose-lg max-w-none text-gray-700 leading-relaxed whitespace-pre-wrap">{essayParts}</div>
              <hr className="my-8" />
              <h3 className="text-xl font-semibold text-gray-800 mb-4">{t('answersHeader')}</h3>
              <div className="flex flex-wrap gap-4 min-h-[50px]">
                {availableAnswers.map((answer, index) => (
                  <div key={index} draggable={!isSubmitted} onDragStart={(e) => e.dataTransfer.setData('text/plain', answer)} className={`bg-sky-100 text-sky-800 p-3 rounded-lg font-medium select-none ${isSubmitted ? 'opacity-50 cursor-not-allowed' : 'cursor-grab hover:shadow-md'}`}>
                    {answer}
                  </div>
                ))}
              </div>
            </div>

             {isSubmitted && (
                <div className="bg-yellow-100 border-t-4 border-yellow-500 rounded-b text-yellow-900 px-4 py-3 shadow-md my-4" role="alert">
                  <div className="flex items-center">
                    <div className="py-1"><svg className="fill-current h-6 w-6 text-yellow-500 mr-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M2.93 17.07A10 10 0 1 1 17.07 2.93 10 10 0 0 1 2.93 17.07zM9 11v4h2v-4H9zm0-4h2v2H9V7z"/></svg></div>
                    <div>
                      <p className="font-bold">{t('score')}: {score} / {essayData.answers.length}</p>
                      <p className="text-sm">{score === essayData.answers.length ? t('correctMessage') : t('tryAgainMessage')}</p>
                    </div>
                  </div>
                </div>
            )}
            
            <div className="mt-4 text-center">
              <button onClick={handleSubmit} disabled={isSubmitted} className="px-8 py-3 bg-indigo-600 text-white font-bold rounded-lg shadow-md hover:bg-indigo-700 transition-transform transform hover:scale-105 disabled:bg-indigo-300 disabled:cursor-not-allowed">
                {t('submitButton')}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
                <button onClick={handleRegenerateImages} disabled={isLoading} className="w-full px-6 py-2 bg-slate-500 text-white font-semibold rounded-lg shadow hover:bg-slate-600 disabled:bg-slate-300 flex items-center justify-center">
                    {isLoading && loadingMessage === t('generatingImages') && <LoadingSpinner />} {t('regenerateImagesButton')}
                </button>
                <div className="flex flex-col gap-2">
                    <button onClick={handleReadAloud} disabled={isLoading} className="w-full px-6 py-2 bg-purple-600 text-white font-semibold rounded-lg shadow hover:bg-purple-700 disabled:bg-purple-300">
                        {isSpeaking ? t('stopReadingButton') : t('readAloudButton')}
                    </button>
                    {ttsVoices.length > 0 && (
                        <div className="flex items-center gap-2">
                           <select value={selectedVoiceURI} onChange={(e) => setSelectedVoiceURI(e.target.value)} className="flex-grow bg-white border border-slate-300 rounded-md py-1 pl-2 pr-8 text-sm focus:outline-none focus:ring-1 focus:ring-purple-500">
                                <option value="">{t('voiceSelectLabel')}</option>
                                {ttsVoices.map(voice => <option key={voice.voiceURI} value={voice.voiceURI}>{voice.name} ({voice.lang})</option>)}
                           </select>
                           <button onClick={() => selectedVoiceURI && handlePreviewVoice(selectedVoiceURI)} disabled={!selectedVoiceURI} className="px-3 py-1 text-sm bg-slate-200 rounded-md hover:bg-slate-300 disabled:opacity-50">{t('previewVoiceButton')}</button>
                        </div>
                    )}
                </div>
                <button onClick={handleExportPdf} disabled={isLoading} className="md:col-span-2 px-6 py-2 bg-green-600 text-white font-semibold rounded-lg shadow hover:bg-green-700 disabled:bg-green-300">
                    {t('exportButton')}
                </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
