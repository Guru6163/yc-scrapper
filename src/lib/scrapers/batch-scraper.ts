import * as cheerio from 'cheerio';
import { YCBatch, ScrapingConfig } from '@/types/yc';

interface AlgoliaResponse {
  results: Array<{
    facets: {
      batch: Record<string, number>;
    };
  }>;
}

export class YCBatchScraper {
  private config: ScrapingConfig;
  private algoliaConfig = {
    appId: '45BWZJ1SGC',
    apiKey: 'MjBjYjRiMzY0NzdhZWY0NjExY2NhZjYxMGIxYjc2MTAwNWFkNTkwNTc4NjgxYjU0YzFhYTY2ZGQ5OGY5NDMxZnJlc3RyaWN0SW5kaWNlcz0lNUIlMjJZQ0NvbXBhbnlfcHJvZHVjdGlvbiUyMiUyQyUyMllDQ29tcGFueV9CeV9MYXVuY2hfRGF0ZV9wcm9kdWN0aW9uJTIyJTVEJnRhZ0ZpbHRlcnM9JTVCJTIyeWNkY19wdWJsaWMlMjIlNUQmYW5hbHl0aWNzVGFncz0lNUIlMjJ5Y2RjJTIyJTVE',
    indexName: 'YCCompany_production'
  };

  constructor(config?: Partial<ScrapingConfig>) {
    this.config = {
      delayBetweenRequests: 1000,
      maxRetries: 3,
      timeout: 30000,
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      ...config
    };
  }

  async scrapeBatches(): Promise<YCBatch[]> {
    try {
      const batches = await this.fetchBatchesFromAlgolia();
      return batches;
    } catch (error) {
      console.error('Error fetching batches from Algolia:', error);
      // Fallback to HTML scraping if Algolia fails
      return await this.scrapeBatchesFromHTML();
    }
  }

  private async fetchBatchesFromAlgolia(): Promise<YCBatch[]> {
    const algoliaUrl = `https://${this.algoliaConfig.appId}-dsn.algolia.net/1/indexes/*/queries`;
    
    const requestBody = {
      requests: [{
        indexName: this.algoliaConfig.indexName,
        params: new URLSearchParams({
          query: '',
          hitsPerPage: '1',
          attributesToRetrieve: '[]',
          attributesToHighlight: '[]',
          analytics: 'false',
          facets: '["batch"]',
          sortFacetValuesBy: 'count',
          maxValuesPerFacet: '1000'
        }).toString()
      }]
    };

    const response = await fetch(algoliaUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-algolia-agent': 'Algolia for JavaScript (3.35.1); Browser; JS Helper (3.16.1)',
        'x-algolia-application-id': this.algoliaConfig.appId,
        'x-algolia-api-key': this.algoliaConfig.apiKey
      },
      body: JSON.stringify(requestBody)
    });

    if (!response.ok) {
      throw new Error(`Algolia API error: ${response.status} ${response.statusText}`);
    }

    const data: AlgoliaResponse = await response.json();
    const batchFacets = data.results[0]?.facets?.batch || {};
    
    const batches: YCBatch[] = [];
    
    for (const [batchName, companyCount] of Object.entries(batchFacets)) {
      if (batchName && batchName !== 'null' && companyCount > 0) {
        const batch = this.parseBatchFromName(batchName, companyCount);
        if (batch) {
          batches.push(batch);
        }
      }
    }

    return batches.sort((a, b) => {
      if (a.year !== b.year) {
        return b.year - a.year; // Newer years first
      }
      // Sort seasons in descending order: Fall > Summer > Spring > Winter
      const seasonOrder = { 'F': 4, 'S': 3, 'P': 2, 'W': 1 };
      return seasonOrder[b.season] - seasonOrder[a.season];
    });
  }

  private async scrapeBatchesFromHTML(): Promise<YCBatch[]> {
    const url = 'https://www.ycombinator.com/companies';
    
    try {
      const html = await this.fetchWithRetry(url);
      const $ = cheerio.load(html);
      
      const batches: YCBatch[] = [];
      
      // Look for batch links in the page
      $('a[href*="/batch/"]').each((_, element) => {
        const $link = $(element);
        const href = $link.attr('href');
        const text = $link.text().trim();
        
        if (href && text) {
          const batch = this.parseBatchFromUrl(href, text);
          if (batch) {
            batches.push(batch);
          }
        }
      });

      // Also look for batch information in other common selectors
      $('.batch-link, .batch-item, [data-batch]').each((_, element) => {
        const $el = $(element);
        const href = $el.attr('href') || $el.find('a').attr('href');
        const text = $el.text().trim() || $el.find('a').text().trim();
        
        if (href && text && href.includes('/batch/')) {
          const batch = this.parseBatchFromUrl(href, text);
          if (batch && !batches.find(b => b.id === batch.id)) {
            batches.push(batch);
          }
        }
      });

      // If no batches found with the above selectors, try to find them in the page content
      if (batches.length === 0) {
        const pageText = $.text();
        const batchMatches = pageText.match(/(W|S)\d{2}/g);
        
        if (batchMatches) {
          const uniqueBatches = [...new Set(batchMatches)];
          for (const batchCode of uniqueBatches) {
            const batch = this.createBatchFromCode(batchCode);
            if (batch) {
              batches.push(batch);
            }
          }
        }
      }

      return batches;
    } catch (error) {
      console.error('Error scraping batches from HTML:', error);
      throw new Error(`Failed to scrape batches: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private parseBatchFromName(batchName: string, companyCount: number): YCBatch | null {
    try {
      // Parse batch names like "Summer 2024", "Winter 2023", "Fall 2025", "Spring 2025", etc.
      const seasonMap: Record<string, 'W' | 'S' | 'F' | 'P'> = {
        'winter': 'W',
        'summer': 'S',
        'fall': 'F',
        'spring': 'P'
      };

      const match = batchName.match(/(winter|summer|fall|spring)\s+(\d{4})/i);
      if (!match) return null;

      const seasonName = match[1].toLowerCase();
      const year = parseInt(match[2]);
      const season = seasonMap[seasonName];
      
      if (!season) return null;

      // Create a more descriptive batch ID that includes the full season name
      const batchId = `${seasonName}${year}`;
      const displayName = `${seasonName.charAt(0).toUpperCase() + seasonName.slice(1)} ${year}`;

      return {
        id: batchId,
        name: displayName,
        year,
        season,
        url: `https://www.ycombinator.com/batch/${batchId}`,
        companyCount,
        scrapedAt: new Date()
      };
    } catch (error) {
      console.error('Error parsing batch from name:', batchName, error);
      return null;
    }
  }

  private parseBatchFromUrl(url: string, text: string): YCBatch | null {
    try {
      // Extract batch information from URL like /batch/w24 or /batch/s23
      const batchMatch = url.match(/\/batch\/([ws])(\d{2})/i);
      if (!batchMatch) return null;

      const season = batchMatch[1].toUpperCase() as 'W' | 'S';
      const year = 2000 + parseInt(batchMatch[2]);
      
      const batchId = `${season.toLowerCase()}${batchMatch[2]}`;
      const batchName = text || `${season}${batchMatch[2]}`;

      return {
        id: batchId,
        name: batchName,
        year,
        season,
        url: url.startsWith('http') ? url : `https://www.ycombinator.com${url}`,
        companyCount: 0,
        scrapedAt: new Date()
      };
    } catch (error) {
      console.error('Error parsing batch from URL:', url, error);
      return null;
    }
  }

  private createBatchFromCode(batchCode: string): YCBatch | null {
    try {
      const season = batchCode[0].toUpperCase() as 'W' | 'S';
      const year = 2000 + parseInt(batchCode.slice(1));
      const batchId = batchCode.toLowerCase();
      
      return {
        id: batchId,
        name: batchCode.toUpperCase(),
        year,
        season,
        url: `https://www.ycombinator.com/batch/${batchId}`,
        companyCount: 0,
        scrapedAt: new Date()
      };
    } catch (error) {
      console.error('Error creating batch from code:', batchCode, error);
      return null;
    }
  }

  private async fetchWithRetry(url: string): Promise<string> {
    let lastError: Error | null = null;
    
    for (let attempt = 1; attempt <= this.config.maxRetries; attempt++) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), this.config.timeout);
        
        const response = await fetch(url, {
          headers: {
            'User-Agent': this.config.userAgent,
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.5',
            'Accept-Encoding': 'gzip, deflate, br',
            'Connection': 'keep-alive',
            'Upgrade-Insecure-Requests': '1',
          },
          signal: controller.signal
        });
        
        clearTimeout(timeoutId);
        
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        return await response.text();
      } catch (error) {
        lastError = error instanceof Error ? error : new Error('Unknown error');
        console.warn(`Attempt ${attempt} failed for ${url}:`, lastError.message);
        
        if (attempt < this.config.maxRetries) {
          await this.delay(this.config.delayBetweenRequests * attempt);
        }
      }
    }
    
    throw lastError || new Error('Max retries exceeded');
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // Method to get company count for a specific batch
  async getBatchCompanyCount(batchUrl: string): Promise<number> {
    try {
      const html = await this.fetchWithRetry(batchUrl);
      const $ = cheerio.load(html);
      
      // Look for company count indicators
      const countSelectors = [
        '.company-count',
        '.batch-stats .count',
        '[data-company-count]',
        '.stats .number'
      ];
      
      for (const selector of countSelectors) {
        const countText = $(selector).text().trim();
        const count = parseInt(countText.replace(/\D/g, ''));
        if (!isNaN(count) && count > 0) {
          return count;
        }
      }
      
      // Count company links as fallback
      const companyLinks = $('a[href*="/companies/"]').length;
      return companyLinks;
    } catch (error) {
      console.error('Error getting batch company count:', error);
      return 0;
    }
  }
}
