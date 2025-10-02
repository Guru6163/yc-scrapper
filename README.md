# YC Scraper

A comprehensive web scraper for Y Combinator companies and batches with intelligent caching and new company detection.

## Features

- **Batch Scraping**: Scrape all Y Combinator batches from the main directory
- **Company Scraping**: Scrape detailed information for all companies in a specific batch
- **Intelligent Caching**: File-based caching system that stores scraped data locally
- **New Company Detection**: Automatically identifies new companies not in the previous cache
- **Modern UI**: Beautiful, responsive interface built with Next.js and shadcn/ui
- **Real-time Progress**: Toast notifications and loading states for better UX
- **Search & Filter**: Search through companies by name, tagline, description, or tags

## Tech Stack

- **Frontend**: Next.js 15, React 19, TypeScript
- **UI Components**: shadcn/ui, Tailwind CSS
- **Scraping**: Cheerio for HTML parsing
- **Caching**: File-based JSON storage
- **Notifications**: Sonner for toast notifications

## Getting Started

### Prerequisites

- Node.js 20.8.0 or higher
- npm or yarn

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd yc-scraper
```

2. Install dependencies:
```bash
npm install
```

3. Start the development server:
```bash
npm run dev
```

4. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Usage

### Scraping Batches

1. Click the "Scrape Batches" button on the main dashboard
2. The system will fetch all available Y Combinator batches
3. Batches are displayed in a grid with company counts and metadata

### Scraping Companies

1. Click on a batch card to view its companies
2. Click "Scrape Companies" to fetch all companies in that batch
3. The system will:
   - Scrape company details (name, tagline, description, founders, etc.)
   - Compare with cached data to identify new companies
   - Display companies with "New" badges for recently discovered ones

### Viewing Companies

- Browse companies in a responsive grid layout
- Search companies by name, tagline, description, or tags
- View detailed company information including:
  - Company name and tagline
  - Description and website
  - Founder information
  - Location, founding date, and employee count
  - Tags and social links

## Data Structure

### YC Batch
```typescript
interface YCBatch {
  id: string;           // e.g., "w24", "s23"
  name: string;         // e.g., "W24", "S23"
  year: number;         // e.g., 2024, 2023
  season: 'W' | 'S';    // Winter or Summer
  url: string;          // YC batch URL
  companyCount: number; // Number of companies
  scrapedAt?: Date;     // Last scraping timestamp
}
```

### YC Company
```typescript
interface YCCompany {
  id: string;                    // Company identifier
  name: string;                  // Company name
  tagline: string;               // Company tagline
  description: string;           // Company description
  website?: string;              // Company website
  logo?: string;                 // Company logo URL
  founders: YCFounder[];         // Founder information
  batch: string;                 // Batch ID
  batchYear: number;             // Batch year
  batchSeason: 'W' | 'S';        // Batch season
  tags: string[];                // Company tags
  location?: string;             // Company location
  founded?: string;              // Founded date
  employees?: string;            // Employee count
  socialLinks: {                 // Social media links
    twitter?: string;
    linkedin?: string;
    github?: string;
  };
  scrapedAt: Date;               // Scraping timestamp
  isNew?: boolean;               // New company flag
}
```

## Caching System

The scraper uses a file-based caching system:

- **Location**: `./data/` directory
- **Files**: 
  - `batches.json` - Cached batch data
  - `companies.json` - Cached company data
- **Features**:
  - Automatic cache loading on startup
  - New company detection
  - Cache statistics and metadata
  - Persistent storage across sessions

## API Endpoints

### GET /api/batches
Fetch all cached batches.

### POST /api/batches
Scrape and cache all YC batches.

### GET /api/batches/[batchId]/companies
Fetch companies for a specific batch.

### POST /api/batches/[batchId]/companies
Scrape and cache companies for a specific batch.

### GET /api/cache/stats
Get cache statistics and metadata.

## Configuration

The scraper can be configured through the `ScrapingConfig` interface:

```typescript
interface ScrapingConfig {
  delayBetweenRequests: number; // Delay between requests (ms)
  maxRetries: number;           // Maximum retry attempts
  timeout: number;              // Request timeout (ms)
  userAgent: string;            // User agent string
}
```

## Error Handling

- Automatic retry logic with exponential backoff
- Graceful error handling with user-friendly messages
- Toast notifications for success/error states
- Detailed error logging for debugging

## Development

### Project Structure

```
src/
├── app/                    # Next.js app directory
│   ├── api/               # API routes
│   ├── batch/[batchId]/   # Batch detail pages
│   └── page.tsx           # Main dashboard
├── components/ui/         # shadcn/ui components
├── lib/                   # Core functionality
│   ├── cache.ts          # Caching system
│   └── scrapers/         # Scraping logic
└── types/                # TypeScript definitions
```

### Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run lint` - Run ESLint

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

This project is licensed under the MIT License.

## Disclaimer

This tool is for educational and research purposes. Please respect Y Combinator's terms of service and robots.txt when using this scraper. Consider implementing appropriate delays between requests to avoid overloading their servers.