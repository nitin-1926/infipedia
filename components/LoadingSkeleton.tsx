'use client';

import React from 'react';

const LoadingSkeleton: React.FC = () => {
	return (
		<div aria-label="Loading content..." role="progressbar" className="space-y-3">
			<div className="h-4 bg-muted rounded animate-pulse w-full"></div>
			<div className="h-4 bg-muted rounded animate-pulse w-5/6"></div>
			<div className="h-4 bg-muted rounded animate-pulse w-full"></div>
			<div className="h-4 bg-muted rounded animate-pulse w-3/4"></div>
			<div className="h-4 bg-muted rounded animate-pulse w-2/3"></div>
		</div>
	);
};

export default LoadingSkeleton;
