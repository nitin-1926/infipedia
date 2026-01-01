import type { WordDefinition } from './types';

export interface StreamDefinitionResult {
	content: string;
	wordData: WordDefinition | null;
}

/**
 * Streams a definition for a given topic from the Gemini API.
 * This function fetches from the API route that handles streaming.
 * @param topic The word or term to define.
 * @returns An async generator that yields text chunks of the definition.
 */
export async function* streamDefinition(topic: string): AsyncGenerator<string, void, undefined> {
	const response = await fetch(`/api/stream-definition?topic=${encodeURIComponent(topic)}`);

	if (!response.ok) {
		const errorData = await response.json().catch(() => ({ error: 'Failed to parse error response' }));
		yield `Error: ${errorData.error || 'Failed to fetch content'}`;
		return;
	}

	if (!response.body) {
		yield `Error: No response body received`;
		return;
	}

	const reader = response.body.getReader();
	const decoder = new TextDecoder();

	try {
		while (true) {
			const { done, value } = await reader.read();
			if (done) break;

			const chunk = decoder.decode(value, { stream: true });
			if (chunk) {
				yield chunk;
			}
		}
	} catch (error) {
		const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred.';
		yield `Error: ${errorMessage}`;
	} finally {
		reader.releaseLock();
	}
}

/**
 * Fetches the full word definition data including pronunciation and sample usage.
 * @param topic The word or term to define.
 * @returns A promise that resolves to WordDefinition or null.
 */
export async function fetchWordData(topic: string): Promise<WordDefinition | null> {
	const response = await fetch(`/api/stream-definition?topic=${encodeURIComponent(topic)}`);

	if (!response.ok) {
		return null;
	}

	// Extract full word data from header
	const wordDataHeader = response.headers.get('X-Word-Data');
	if (wordDataHeader) {
		try {
			return JSON.parse(decodeURIComponent(wordDataHeader)) as WordDefinition;
		} catch (e) {
			console.error('Failed to parse word data header:', e);
		}
	}

	return null;
}
