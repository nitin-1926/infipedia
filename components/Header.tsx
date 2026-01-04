'use client';

import React, { useState } from 'react';
import { Shuffle } from 'lucide-react';

interface HeaderProps {
	onSearch: (query: string) => void;
	onRandom: () => void;
	isLoading: boolean;
}

const Header: React.FC<HeaderProps> = ({ onSearch, onRandom, isLoading }) => {
	const [query, setQuery] = useState('');

	const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		if (query.trim() && !isLoading) {
			onSearch(query.trim());
			setQuery(''); // Clear the input field after search
		}
	};

	return (
		<div className="fixed top-0 left-0 right-0 z-50 bg-background border-b border-border">
			<div className="flex items-center justify-between gap-4 p-4">
				<h1 className="text-2xl md:text-3xl tracking-[0.2em] uppercase whitespace-nowrap">INFIPEDIA</h1>
				<form onSubmit={handleSubmit} className="flex-1 max-w-2xl" role="search">
					<input
						type="text"
						value={query}
						onChange={e => setQuery(e.target.value)}
						placeholder="Search"
						className="w-full px-4 py-2 bg-input border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50 disabled:cursor-not-allowed"
						aria-label="Search for a topic"
						disabled={isLoading}
					/>
				</form>
				<button
					onClick={onRandom}
					className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
					disabled={isLoading}
				>
					<Shuffle size={18} />
					Random
				</button>
			</div>
		</div>
	);
};

export default Header;
