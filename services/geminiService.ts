
import { GoogleGenAI, Type, Modality } from "@google/genai";
import type { EssayData, Language } from '../types';

if (!process.env.API_KEY) {
  throw new Error("API_KEY environment variable not set");
}

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const getLanguageName = (lang: Language): string => {
  switch (lang) {
    case 'zh': return 'Simplified Chinese';
    case 'ms': return 'Malay';
    case 'en': return 'English';
    default: return 'English';
  }
}

export const generateRandomTopic = async (language: Language): Promise<string> => {
  try {
    const langName = getLanguageName(language);
    const prompt = `Generate a random, creative, and engaging essay topic for a third-grade student (8-9 years old) in ${langName}. The topic should spark imagination. It could be about everyday life (like school, family, a favorite toy), or something fantastical (like talking animals, magical places, or a funny superpower). Please provide a unique and non-repetitive topic. Respond with only the topic text.`;
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });
    return response.text.trim();
  } catch (error) {
    console.error("Error generating random topic:", error);
    throw new Error("Failed to generate a random topic.");
  }
};

export const generateEssay = async (topic: string, language: Language): Promise<EssayData> => {
  try {
    const langName = getLanguageName(language);
    const prompt = `You are an assistant for a third-grade teacher. Your task is to create a fill-in-the-blank worksheet based on the topic: "${topic}". The target language is ${langName}. The essay should be simple, engaging, and suitable for an 8-9 year old child. It must focus on key vocabulary and simple idiomatic expressions.
    
    Instructions:
    1. Write a short essay on the topic.
    2. Select exactly 10 words or phrases to be replaced with blanks.
    3. Format the blanks as "___(1)___", "___(2)___", and so on, up to "___(10)___".
    4. Provide a list of the 10 correct answers that fill the blanks, in order.
    5. Provide a suitable title for the essay in ${langName}.
    
    Return the result in the specified JSON format.`;

    const response = await ai.models.generateContent({
      // FIX: Corrected typo in model name.
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING, description: `The essay title in ${langName}.` },
            essayWithBlanks: { type: Type.STRING, description: "The essay text containing 10 formatted blanks like '___(1)___'." },
            answers: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "An array of exactly 10 strings, representing the answers for the blanks in order."
            },
          },
          required: ["title", "essayWithBlanks", "answers"],
        },
      },
    });

    const parsed = JSON.parse(response.text);

    // Basic validation
    if (!parsed.title || !parsed.essayWithBlanks || !Array.isArray(parsed.answers) || parsed.answers.length !== 10) {
      throw new Error("Received malformed data from API.");
    }

    return parsed as EssayData;
  } catch (error) {
    console.error("Error generating essay:", error);
    throw new Error("Failed to generate the essay.");
  }
};

export const generateIllustration = async (essayText: string): Promise<string> => {
  try {
    const prompt = `Create a single image that looks like a 4-panel comic strip. The style should be a simple, cute, and colorful cartoon drawing suitable for a third-grade child. The comic strip should illustrate the key events of this short story: "${essayText}". Do not include any text, speech bubbles, or panel numbers in the drawings. The panels should be clearly separated.`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [{ text: prompt }],
      },
      config: {
        responseModalities: [Modality.IMAGE],
      },
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
      }
    }
    throw new Error("No image data received from API.");
  } catch (error) {
    console.error("Error generating illustration:", error);
    throw new Error("Failed to generate the illustration.");
  }
};
