'use server';

import { GoogleGenAI } from '@google/genai';
import type { AsciiArtData } from '@/lib/types';

/**
 * Validates that the API key is configured.
 * @throws Error if GEMINI_API_KEY is not set
 */
function validateApiKey(): void {
	if (!process.env.GEMINI_API_KEY) {
		throw new Error(
			'GEMINI_API_KEY environment variable is not configured. Please check your environment variables.',
		);
	}
}

/**
 * Art-direction toggle for ASCII art generation.
 * `true`: Slower, higher-quality results (allows the model to "think").
 * `false`: Faster, potentially lower-quality results (skips thinking).
 */
const ENABLE_THINKING_FOR_ASCII_ART = false;

/**
 * Art-direction toggle for blocky ASCII text generation.
 * `true`: Generates both creative art and blocky text for the topic name.
 * `false`: Generates only the creative ASCII art.
 */
const ENABLE_ASCII_TEXT_GENERATION = false;

const ART_MODEL_NAME = 'gemini-2.5-flash';

/**
 * Generates ASCII art and optionally text for a given topic.
 * Server Action that handles ASCII art generation.
 * @param topic The topic to generate art for.
 * @returns A promise that resolves to an object with art and optional text.
 */
export async function generateAsciiArt(topic: string): Promise<AsciiArtData> {
	try {
		validateApiKey();
	} catch (error) {
		throw error;
	}

	const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });

	const artPromptPart = `1. "art": Create a clean, visually striking ASCII art representation of the word "${topic}":
  - Use ONLY these characters: │─┌┐└┘├┤┬┴┼►◄▲▼○●◐◑░▒▓█▀▄■□▪▫★☆♦♠♣♥⟨⟩/\\_|
  - The visual form must directly represent or symbolize the meaning/essence of "${topic}"
  - Keep it compact (maximum 10-15 lines tall, reasonable width)
  - Ensure the art is readable and aesthetically pleasing
  - Use consistent spacing and alignment
  - Examples:
    * "explosion" → radiating lines expanding outward from a center point
    * "hierarchy" → layered pyramid or stepped structure
    * "flow" → smooth curved lines suggesting movement
    * "balance" → symmetrical structure with equal weight on both sides
  - Return as a single string with \\n for line breaks
  - Do NOT include any explanatory text, only the ASCII art itself`;

	const keysDescription = `one key: "art"`;
	const promptBody = artPromptPart;

	const prompt = `You are an ASCII art generator. For the word "${topic}", generate a JSON object with ${keysDescription}.

${promptBody}

CRITICAL REQUIREMENTS:
- Return ONLY valid JSON, no markdown code blocks, no explanations
- The JSON must start with "{" and end with "}"
- The "art" property must contain the ASCII art as a string with \\n for newlines
- Ensure the art is creative but readable
- The art should visually represent the concept "${topic}"`;

	const maxRetries = 1;
	let lastError: Error | null = null;

	for (let attempt = 1; attempt <= maxRetries; attempt++) {
		try {
			const config: { responseMimeType: string; thinkingConfig?: { thinkingBudget: number } } = {
				responseMimeType: 'application/json',
			};
			if (!ENABLE_THINKING_FOR_ASCII_ART) {
				config.thinkingConfig = { thinkingBudget: 0 };
			}

			const response = await ai.models.generateContent({
				model: ART_MODEL_NAME,
				contents: prompt,
				config: config,
			});

			let jsonStr = response?.text?.trim();
			if (!jsonStr) {
				throw new Error('No response text found');
			}

			// Debug logging (server-side only)
			console.log(`Attempt ${attempt}/${maxRetries} - Raw API response:`, jsonStr);

			// Remove any markdown code fences if present
			const fenceRegex = /^```(?:json)?\s*[\r\n]?([\s\S]*?)[\r\n]?\s*```$/;
			const match = jsonStr.match(fenceRegex);
			if (match && match[1]) {
				jsonStr = match[1].trim();
			}

			// Ensure the string starts with { and ends with }
			if (!jsonStr.startsWith('{') || !jsonStr.endsWith('}')) {
				throw new Error('Response is not a valid JSON object');
			}

			const parsedData = JSON.parse(jsonStr) as AsciiArtData;

			// Validate the response structure
			if (typeof parsedData.art !== 'string' || parsedData.art.trim().length === 0) {
				throw new Error('Invalid or empty ASCII art in response');
			}

			// If we get here, the validation passed
			const result: AsciiArtData = {
				art: parsedData.art,
			};

			if (ENABLE_ASCII_TEXT_GENERATION && parsedData.text) {
				result.text = parsedData.text;
			}

			return result;
		} catch (error) {
			lastError = error instanceof Error ? error : new Error('Unknown error occurred');
			console.warn(`Attempt ${attempt}/${maxRetries} failed:`, lastError.message);

			if (attempt === maxRetries) {
				console.error('All retry attempts failed for ASCII art generation');
				throw new Error(`Could not generate ASCII art after ${maxRetries} attempts: ${lastError.message}`);
			}
			// Continue to next attempt
		}
	}

	// This should never be reached, but just in case
	throw lastError || new Error('All retry attempts failed');
}
