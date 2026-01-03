'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { fetchWordData, streamDefinition } from '@/lib/api';
import { generateAsciiArt } from '@/app/actions/gemini';
import ContentDisplay from '@/components/ContentDisplay';
import Header from '@/components/Header';
import LoadingSkeleton from '@/components/LoadingSkeleton';
import AsciiArt from '@/components/AsciiArt';
import { UNIQUE_WORDS } from '@/lib/constants';
import type { AsciiArtData, WordDefinition } from '@/lib/types';

/**
 * Creates a simple ASCII art bounding box as a fallback.
 * @param topic The text to display inside the box.
 * @returns An AsciiArtData object with the generated art.
 */
const createFallbackArt = (topic: string): AsciiArtData => {
	const displayableTopic = topic.length > 20 ? topic.substring(0, 17) + '...' : topic;
	const paddedTopic = ` ${displayableTopic} `;
	const topBorder = `┌${'─'.repeat(paddedTopic.length)}┐`;
	const middle = `│${paddedTopic}│`;
	const bottomBorder = `└${'─'.repeat(paddedTopic.length)}┘`;
	return {
		art: `${topBorder}\n${middle}\n${bottomBorder}`,
	};
};

const HomePage: React.FC = () => {
	// Initialize with empty string to avoid hydration mismatch
	// Will be set to a random word on client side only
	const [currentTopic, setCurrentTopic] = useState<string>('');
	const [isInitialized, setIsInitialized] = useState<boolean>(false);
	const [content, setContent] = useState<string>('');
	const [isLoading, setIsLoading] = useState<boolean>(true);
	const [error, setError] = useState<string | null>(null);
	const [asciiArt, setAsciiArt] = useState<AsciiArtData | null>(null);
	const [generationTime, setGenerationTime] = useState<number | null>(null);
	const [wordData, setWordData] = useState<WordDefinition | null>(null);

	// Initialize with random word on client side only (fixes hydration error)
	useEffect(() => {
		if (!isInitialized) {
			const getRandomWord = () => {
				const randomIndex = Math.floor(Math.random() * UNIQUE_WORDS.length);
				return UNIQUE_WORDS[randomIndex];
			};
			setCurrentTopic(getRandomWord());
			setIsInitialized(true);
		}
	}, [isInitialized]);

	useEffect(() => {
		if (!currentTopic) return;

		let isCancelled = false;

		const fetchContentAndArt = async () => {
			setIsLoading(true);
			setError(null);
			setContent('');
			setAsciiArt(null);
			setGenerationTime(null);
			setWordData(null);
			const startTime = performance.now();

			// Generate ASCII art without blocking the definition
			generateAsciiArt(currentTopic)
				.then(art => {
					if (!isCancelled) {
						setAsciiArt(art);
					}
				})
				.catch(err => {
					if (!isCancelled) {
						console.error('Failed to generate ASCII art:', err);
						const fallbackArt = createFallbackArt(currentTopic);
						setAsciiArt(fallbackArt);
					}
				});

			let accumulatedContent = '';
			try {
				// Fetch word data in parallel
				const wordDataPromise = fetchWordData(currentTopic);

				for await (const chunk of streamDefinition(currentTopic)) {
					if (isCancelled) break;

					if (chunk.startsWith('Error:')) {
						// Extract the error message, removing the "Error:" prefix
						const errorMsg = chunk.substring(6).trim();
						throw new Error(errorMsg);
					}
					accumulatedContent += chunk;
					if (!isCancelled) {
						setContent(accumulatedContent);
					}
				}

				// Set word data after streaming completes
				if (!isCancelled) {
					const finalWordData = await wordDataPromise;
					if (finalWordData) {
						setWordData(finalWordData);
					}
				}
			} catch (e: unknown) {
				if (!isCancelled) {
					let errorMessage = 'An unknown error occurred';
					if (e instanceof Error) {
						// Try to extract a cleaner error message
						const message = e.message;
						// Check if it's a JSON error response from the API
						try {
							const jsonMatch = message.match(/\{[\s\S]*\}/);
							if (jsonMatch) {
								const errorData = JSON.parse(jsonMatch[0]);
								if (errorData.error?.message) {
									errorMessage = errorData.error.message;
								} else if (errorData.error) {
									errorMessage = typeof errorData.error === 'string' ? errorData.error : message;
								} else {
									errorMessage = message;
								}
							} else if (message.startsWith('Error:')) {
								// Extract message after "Error:" prefix
								errorMessage = message.substring(6).trim();
							} else {
								errorMessage = message;
							}
						} catch {
							// If parsing fails, use the original message
							errorMessage = message.startsWith('Error:') ? message.substring(6).trim() : message;
						}
					}
					setError(errorMessage);
					setContent('');
					console.error(e);
				}
			} finally {
				if (!isCancelled) {
					const endTime = performance.now();
					setGenerationTime(endTime - startTime);
					setIsLoading(false);
				}
			}
		};

		fetchContentAndArt();

		return () => {
			isCancelled = true;
		};
	}, [currentTopic]);

	const handleWordClick = useCallback(
		(word: string) => {
			const newTopic = word.trim();
			if (newTopic && newTopic.toLowerCase() !== currentTopic.toLowerCase()) {
				setCurrentTopic(newTopic);
			}
		},
		[currentTopic],
	);

	const handleSearch = useCallback(
		(topic: string) => {
			const newTopic = topic.trim();
			if (newTopic && newTopic.toLowerCase() !== currentTopic.toLowerCase()) {
				setCurrentTopic(newTopic);
			}
		},
		[currentTopic],
	);

	const handleRandom = useCallback(() => {
		setIsLoading(true);
		setError(null);
		setContent('');
		setAsciiArt(null);

		const randomIndex = Math.floor(Math.random() * UNIQUE_WORDS.length);
		const randomWord = UNIQUE_WORDS[randomIndex];

		if (randomWord.toLowerCase() === currentTopic.toLowerCase()) {
			const nextIndex = (randomIndex + 1) % UNIQUE_WORDS.length;
			setCurrentTopic(UNIQUE_WORDS[nextIndex]);
		} else {
			setCurrentTopic(randomWord);
		}
	}, [currentTopic]);

	return (
		<div className="min-h-screen bg-background text-foreground">
			<Header onSearch={handleSearch} onRandom={handleRandom} isLoading={isLoading} />

			<div className="pt-20">
				{currentTopic && (
					<header className="text-center mb-8">
						<AsciiArt artData={asciiArt} topic={currentTopic} />
					</header>
				)}

				<main className="max-w-4xl mx-auto px-4 pb-24">
					<div>
						{currentTopic && <h2 className="text-2xl md:text-3xl mb-8 capitalize">{currentTopic}</h2>}

						{error && (
							<div className="border border-destructive p-4 rounded-lg bg-destructive/10 text-destructive">
								<p className="m-0 font-semibold">An Error Occurred</p>
								<p className="mt-2 m-0">{error}</p>
							</div>
						)}

						{isLoading && content.length === 0 && !error && <LoadingSkeleton />}

						{content.length > 0 && !error && (
							<ContentDisplay
								content={content}
								isLoading={isLoading}
								onWordClick={handleWordClick}
								wordData={wordData}
								currentTopic={currentTopic}
							/>
						)}

						{!isLoading && !error && content.length === 0 && (
							<div className="text-muted-foreground py-8">
								<p>Content could not be generated.</p>
							</div>
						)}
					</div>
				</main>

				<footer className="fixed bottom-0 left-0 right-0 bg-background border-t border-border py-4">
					<p className="text-center text-sm text-muted-foreground m-0">
						Infipedia by{' '}
						<a
							href="https://x.com/nitingupta__7"
							target="_blank"
							rel="noopener noreferrer"
							className="text-primary hover:underline"
						>
							Nitin Gupta
						</a>{' '}
						· Generated by Gemini 2.5 Flash Lite
						{generationTime && ` · ${Math.round(generationTime)}ms`}
					</p>
				</footer>
			</div>
		</div>
	);
};

export default HomePage;
