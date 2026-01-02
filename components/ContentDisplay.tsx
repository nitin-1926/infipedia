'use client';

import React, { useState, useEffect } from 'react';
import type { WordDefinition } from '@/lib/types';

interface ContentDisplayProps {
	content: string;
	isLoading: boolean;
	onWordClick: (word: string) => void;
	wordData: WordDefinition | null;
	currentTopic: string;
}

const InteractiveContent: React.FC<{
	content: string;
	onWordClick: (word: string) => void;
}> = ({ content, onWordClick }) => {
	const words = content.split(/(\s+)/).filter(Boolean);

	return (
		<p className="m-0 leading-relaxed">
			{words.map((word, index) => {
				if (/\S/.test(word)) {
					const cleanWord = word.replace(/[.,!?;:()"']/g, '');
					if (cleanWord) {
						return (
							<button
								key={index}
								onClick={() => onWordClick(cleanWord)}
								className="interactive-word"
								aria-label={`Learn more about ${cleanWord}`}
							>
								{word}
							</button>
						);
					}
				}
				return <span key={index}>{word}</span>;
			})}
		</p>
	);
};

const StreamingContent: React.FC<{ content: string }> = ({ content }) => (
	<p className="m-0 leading-relaxed">
		{content}
		<span className="blinking-cursor">|</span>
	</p>
);

const PronunciationDisplay: React.FC<{
	pronunciation: string;
	word: string;
}> = ({ pronunciation, word }) => {
	const [isPlaying, setIsPlaying] = useState(false);

	const handleSpeak = () => {
		if ('speechSynthesis' in window) {
			const utterance = new SpeechSynthesisUtterance(word);
			utterance.lang = 'en-US';
			utterance.rate = 0.9;
			utterance.pitch = 1;

			utterance.onstart = () => setIsPlaying(true);
			utterance.onend = () => setIsPlaying(false);
			utterance.onerror = () => setIsPlaying(false);

			window.speechSynthesis.speak(utterance);
		}
	};

	useEffect(() => {
		return () => {
			// Cleanup: cancel any ongoing speech when component unmounts
			if ('speechSynthesis' in window) {
				window.speechSynthesis.cancel();
			}
		};
	}, []);

	return (
		<div className="flex items-center gap-2">
			<span className="text-muted-foreground text-sm">Pronunciation:</span>
			<span className="text-sm font-mono">{pronunciation}</span>
			{'speechSynthesis' in window && (
				<button
					onClick={handleSpeak}
					disabled={isPlaying}
					className="p-1.5 rounded hover:bg-muted transition-colors disabled:opacity-50"
					aria-label="Listen to pronunciation"
					title="Listen to pronunciation"
				>
					<svg
						xmlns="http://www.w3.org/2000/svg"
						width="16"
						height="16"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						strokeWidth="2"
						strokeLinecap="round"
						strokeLinejoin="round"
					>
						<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
						<path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path>
					</svg>
				</button>
			)}
		</div>
	);
};

const SampleUsageDisplay: React.FC<{ sampleUsage: string }> = ({ sampleUsage }) => {
	return (
		<div className="py-4 border-b border-border">
			<p className="text-muted-foreground text-sm mb-2 font-medium">Usage</p>
			<p className="text-base italic leading-relaxed">&quot;{sampleUsage}&quot;</p>
		</div>
	);
};

const ContentDisplay: React.FC<ContentDisplayProps> = ({ content, isLoading, onWordClick, wordData, currentTopic }) => {
	return (
		<div>
			{wordData?.pronunciation && (
				<div className="mb-4 pb-4 border-b border-border">
					<PronunciationDisplay pronunciation={wordData.pronunciation} word={currentTopic} />
				</div>
			)}

			{wordData?.sampleUsage && !isLoading && (
				<div className="mb-4">
					<SampleUsageDisplay sampleUsage={wordData.sampleUsage} />
				</div>
			)}

			{isLoading ? (
				<StreamingContent content={content} />
			) : content ? (
				<InteractiveContent content={content} onWordClick={onWordClick} />
			) : null}
		</div>
	);
};

export default ContentDisplay;
