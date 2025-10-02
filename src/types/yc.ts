export interface YCBatch {
  id: string;
  name: string;
  year: number;
  season: 'W' | 'S' | 'F' | 'P'; // Winter, Summer, Fall, or Spring
  url: string;
  companyCount: number;
  scrapedAt?: Date;
  companies?: YCCompany[];
}

export interface YCCompany {
  id: string;
  name: string;
  tagline: string;
  description: string;
  website?: string;
  logo?: string;
  founders: YCFounder[];
  batch: string;
  batchYear: number;
  batchSeason: 'W' | 'S' | 'F' | 'P';
  tags: string[];
  location?: string;
  founded?: string;
  employees?: string;
  socialLinks: {
    twitter?: string;
    linkedin?: string;
    github?: string;
  };
  scrapedAt: Date;
  isNew?: boolean; // Flag to indicate if this is a newly discovered company
}

export interface YCFounder {
  name: string;
  title?: string;
  bio?: string;
  linkedin?: string;
  twitter?: string;
}

export interface ScrapingProgress {
  batchId: string;
  totalCompanies: number;
  scrapedCompanies: number;
  currentCompany?: string;
  status: 'idle' | 'scraping' | 'completed' | 'error';
  error?: string;
  startTime?: Date;
  endTime?: Date;
}

export interface CacheStats {
  totalBatches: number;
  totalCompanies: number;
  newCompanies: number;
  lastUpdated: Date;
  cacheSize: number; // in bytes
}

export interface ScrapingConfig {
  delayBetweenRequests: number; // milliseconds
  maxRetries: number;
  timeout: number; // milliseconds
  userAgent: string;
}
