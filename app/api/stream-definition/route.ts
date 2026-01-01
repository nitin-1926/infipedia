import { GoogleGenAI } from '@google/genai';
import { NextRequest } from 'next/server';

const TEXT_MODEL_NAME = 'gemini-2.5-flash-lite';

export async function GET(request: NextRequest) {
	if (!process.env.GEMINI_API_KEY) {
		return new Response(JSON.stringify({ error: 'GEMINI_API_KEY environment variable is not configured.' }), {
			status: 500,
			headers: { 'Content-Type': 'application/json' },
		});
	}

	const searchParams = request.nextUrl.searchParams;
	const topic = searchParams.get('topic');

	if (!topic) {
		return new Response(JSON.stringify({ error: 'Topic parameter is required.' }), {
			status: 400,
			headers: { 'Content-Type': 'application/json' },
		});
	}

	const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
	const prompt = `For the word "${topic}", provide a comprehensive response in the following JSON format:

{
  "definition": "A concise, single-paragraph encyclopedia-style definition. Be informative, neutral, and clear. Explain what the term means, its origin if relevant, and its significance or usage.",
  "pronunciation": "Phonetic pronunciation in IPA format (International Phonetic Alphabet) or simple phonetic spelling that's easy to read. For example: /ˈwɜrd/ or 'wurd'",
  "sampleUsage": "A natural, common sentence that demonstrates how the word is typically used in everyday language. Make it practical and relatable."
}

CRITICAL REQUIREMENTS:
- Return ONLY valid JSON, no markdown code blocks, no explanations before or after
- The JSON must start with "{" and end with "}"
- All three fields (definition, pronunciation, sampleUsage) are required
- Do not use markdown formatting in any field
- Keep the definition informative but concise (2-4 sentences)
- The sampleUsage should be a complete, natural sentence`;

	/**
	 * Extracts a user-friendly error message from the error object.
	 */
	const extractErrorMessage = (error: unknown): string => {
		if (error instanceof Error) {
			// Try to parse JSON error details from the message
			try {
				const jsonMatch = error.message.match(/\{[\s\S]*\}/);
				if (jsonMatch) {
					const errorData = JSON.parse(jsonMatch[0]);
					if (errorData.error?.message) {
						return errorData.error.message;
					}
					if (errorData.error?.code === 503 || errorData.error?.status === 'UNAVAILABLE') {
						return 'The model is currently overloaded. Please try again in a few moments.';
					}
				}
			} catch {
				// If parsing fails, fall through to default error message
			}
			return error.message;
		}
		return 'An unknown error occurred.';
	};

	/**
	 * Checks if an error is retryable (503, 429, or network errors).
	 */
	const isRetryableError = (error: unknown): boolean => {
		if (error instanceof Error) {
			const message = error.message.toLowerCase();
			return (
				message.includes('503') ||
				message.includes('unavailable') ||
				message.includes('429') ||
				message.includes('rate limit') ||
				message.includes('overloaded')
			);
		}
		return false;
	};

	const maxRetries = 3;
	let lastError: unknown = null;

	for (let attempt = 1; attempt <= maxRetries; attempt++) {
		try {
			const response = await ai.models.generateContent({
				model: TEXT_MODEL_NAME,
				contents: prompt,
				config: {
					responseMimeType: 'application/json',
					thinkingConfig: { thinkingBudget: 0 },
				},
			});

			let jsonStr = response?.text?.trim();
			if (!jsonStr) {
				throw new Error('No response text found');
			}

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

			const parsedData = JSON.parse(jsonStr);

			// Validate required fields
			if (!parsedData.definition || typeof parsedData.definition !== 'string') {
				throw new Error('Invalid or missing definition in response');
			}

			// Prepare full word data
			const wordData = {
				definition: parsedData.definition || '',
				pronunciation: parsedData.pronunciation || '',
				sampleUsage: parsedData.sampleUsage || '',
			};

			// Stream the response as chunks for progressive rendering
			const encoder = new TextEncoder();
			const stream = new ReadableStream({
				async start(controller) {
					try {
						// Stream definition first
						const definition = wordData.definition;
						for (let i = 0; i < definition.length; i += 10) {
							controller.enqueue(encoder.encode(definition.slice(i, i + 10)));
							await new Promise(resolve => setTimeout(resolve, 20)); // Small delay for streaming effect
						}
						controller.close();
					} catch (error) {
						console.error('Error streaming definition:', error);
						const errorMessage = extractErrorMessage(error);
						controller.enqueue(
							encoder.encode(`Error: Could not generate content for "${topic}". ${errorMessage}`),
						);
						controller.close();
					}
				},
			});

			// Store the full data in a header for client to parse
			const fullData = JSON.stringify(wordData);

			return new Response(stream, {
				headers: {
					'Content-Type': 'text/plain; charset=utf-8',
					'X-Word-Data': encodeURIComponent(fullData),
					'Cache-Control': 'no-cache',
					Connection: 'keep-alive',
				},
			});
		} catch (error) {
			lastError = error;
			console.error(`Error in stream-definition route (attempt ${attempt}/${maxRetries}):`, error);

			// If this is the last attempt or error is not retryable, return error response
			if (attempt === maxRetries || !isRetryableError(error)) {
				const errorMessage = extractErrorMessage(error);
				return new Response(
					JSON.stringify({ error: `Could not generate content for "${topic}". ${errorMessage}` }),
					{
						status: 500,
						headers: { 'Content-Type': 'application/json' },
					},
				);
			}

			// Wait before retrying with exponential backoff (1s, 2s, 4s)
			const delay = Math.min(1000 * Math.pow(2, attempt - 1), 4000);
			await new Promise(resolve => setTimeout(resolve, delay));
		}
	}

	// This should never be reached, but handle it just in case
	const errorMessage = extractErrorMessage(lastError);
	return new Response(JSON.stringify({ error: `Could not generate content for "${topic}". ${errorMessage}` }), {
		status: 500,
		headers: { 'Content-Type': 'application/json' },
	});
}
