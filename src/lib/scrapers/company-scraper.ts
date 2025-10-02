import * as cheerio from 'cheerio';
import { YCCompany, YCFounder, ScrapingConfig } from '@/types/yc';

interface AlgoliaCompanyResponse {
  results: Array<{
    hits: Array<{
      objectID: string;
      name: string;
      tagline?: string;
      description?: string;
      website?: string;
      logo?: string;
      founders?: Array<{
        name: string;
        title?: string;
        bio?: string;
        linkedin?: string;
        twitter?: string;
      }>;
      batch: string;
      industries?: string[];
      subindustry?: string[];
      regions?: string[];
      location?: string;
      founded?: string;
      employees?: string;
      social_links?: {
        twitter?: string;
        linkedin?: string;
        github?: string;
      };
    }>;
    nbHits: number;
  }>;
}

export class YCCompanyScraper {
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

  async scrapeBatchCompanies(batchUrl: string, batchId: string): Promise<YCCompany[]> {
    try {
      const companies = await this.fetchCompaniesFromAlgolia(batchId);
      return companies;
    } catch (error) {
      console.error('Error fetching companies from Algolia:', error);
      // Fallback to HTML scraping if Algolia fails
      return await this.scrapeBatchCompaniesFromHTML(batchUrl, batchId);
    }
  }

  private async fetchCompaniesFromAlgolia(batchId: string): Promise<YCCompany[]> {
    const algoliaUrl = `https://${this.algoliaConfig.appId}-dsn.algolia.net/1/indexes/*/queries`;
    
    // Convert batchId to the format used in Algolia (e.g., "w24" -> "Winter 2024")
    const batchName = this.convertBatchIdToName(batchId);
    
    const requestBody = {
      requests: [{
        indexName: this.algoliaConfig.indexName,
        params: new URLSearchParams({
          query: '',
          hitsPerPage: '1000',
          filters: `batch:"${batchName}"`,
          attributesToRetrieve: '["objectID","name","tagline","description","website","logo","founders","batch","industries","subindustry","regions","location","founded","employees","social_links"]',
          attributesToHighlight: '[]',
          analytics: 'false'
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

    const data: AlgoliaCompanyResponse = await response.json();
    const hits = data.results[0]?.hits || [];
    
    console.log(`Found ${hits.length} companies in batch ${batchId} from Algolia`);
    
    const companies: YCCompany[] = [];
    
    for (const hit of hits) {
      const company = this.convertAlgoliaHitToCompany(hit, batchId);
      if (company) {
        companies.push(company);
      }
    }
    
    return companies;
  }

  private async scrapeBatchCompaniesFromHTML(batchUrl: string, batchId: string): Promise<YCCompany[]> {
    try {
      const html = await this.fetchWithRetry(batchUrl);
      const $ = cheerio.load(html);
      
      const companies: YCCompany[] = [];
      const companyLinks = this.extractCompanyLinks($);
      
      console.log(`Found ${companyLinks.length} company links in batch ${batchId}`);
      
      for (let i = 0; i < companyLinks.length; i++) {
        const companyUrl = companyLinks[i];
        try {
          console.log(`Scraping company ${i + 1}/${companyLinks.length}: ${companyUrl}`);
          const company = await this.scrapeCompany(companyUrl, batchId);
          if (company) {
            companies.push(company);
          }
          
          // Add delay between requests to be respectful
          if (i < companyLinks.length - 1) {
            await this.delay(this.config.delayBetweenRequests);
          }
        } catch (error) {
          console.error(`Error scraping company ${companyUrl}:`, error);
          // Continue with next company instead of failing the entire batch
        }
      }
      
      return companies;
    } catch (error) {
      console.error('Error scraping batch companies from HTML:', error);
      throw new Error(`Failed to scrape companies from batch: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private extractCompanyLinks($: cheerio.CheerioAPI): string[] {
    const links: string[] = [];
    
    // Common selectors for company links
    const selectors = [
      'a[href*="/companies/"]',
      '.company-card a',
      '.company-item a',
      '.company-link',
      '[data-company-url]'
    ];
    
    selectors.forEach(selector => {
      $(selector).each((_, element) => {
        const href = $(element).attr('href');
        if (href && href.includes('/companies/') && !links.includes(href)) {
          const fullUrl = href.startsWith('http') ? href : `https://www.ycombinator.com${href}`;
          links.push(fullUrl);
        }
      });
    });
    
    return links;
  }

  async scrapeCompany(companyUrl: string, batchId: string): Promise<YCCompany | null> {
    try {
      const html = await this.fetchWithRetry(companyUrl);
      const $ = cheerio.load(html);
      
      // Extract company ID from URL
      const companyId = this.extractCompanyId(companyUrl);
      if (!companyId) return null;
      
      // Extract basic company information
      const name = this.extractCompanyName($);
      const tagline = this.extractTagline($);
      const description = this.extractDescription($);
      const website = this.extractWebsite($);
      const logo = this.extractLogo($);
      
      // Extract founders information
      const founders = this.extractFounders($);
      
      // Extract additional details
      const tags = this.extractTags($);
      const location = this.extractLocation($);
      const founded = this.extractFounded($);
      const employees = this.extractEmployees($);
      
      // Extract social links
      const socialLinks = this.extractSocialLinks($);
      
      // Parse batch information
      const batchInfo = this.parseBatchInfo(batchId);
      
      const company: YCCompany = {
        id: companyId,
        name: name || 'Unknown Company',
        tagline: tagline || '',
        description: description || '',
        website: website || undefined,
        logo: logo || undefined,
        founders,
        batch: batchId,
        batchYear: batchInfo.year,
        batchSeason: batchInfo.season,
        tags,
        location: location || undefined,
        founded: founded || undefined,
        employees: employees || undefined,
        socialLinks,
        scrapedAt: new Date()
      };
      
      return company;
    } catch (error) {
      console.error(`Error scraping company ${companyUrl}:`, error);
      return null;
    }
  }

  private extractCompanyId(url: string): string | null {
    const match = url.match(/\/companies\/([^\/\?]+)/);
    return match ? match[1] : null;
  }

  private extractCompanyName($: cheerio.CheerioAPI): string | null {
    const selectors = [
      'h1.company-name',
      '.company-header h1',
      'h1',
      '.company-title',
      '[data-company-name]'
    ];
    
    for (const selector of selectors) {
      const name = $(selector).first().text().trim();
      if (name) return name;
    }
    
    return null;
  }

  private extractTagline($: cheerio.CheerioAPI): string | null {
    const selectors = [
      '.company-tagline',
      '.tagline',
      '.company-description-short',
      'h2',
      '.subtitle'
    ];
    
    for (const selector of selectors) {
      const tagline = $(selector).first().text().trim();
      if (tagline && tagline.length < 200) return tagline;
    }
    
    return null;
  }

  private extractDescription($: cheerio.CheerioAPI): string | null {
    const selectors = [
      '.company-description',
      '.description',
      '.about',
      '.company-about',
      'p'
    ];
    
    for (const selector of selectors) {
      const description = $(selector).first().text().trim();
      if (description && description.length > 50) return description;
    }
    
    return null;
  }

  private extractWebsite($: cheerio.CheerioAPI): string | null {
    const selectors = [
      'a[href^="http"]:not([href*="ycombinator.com"])',
      '.website-link',
      '.company-website',
      '[data-website]'
    ];
    
    for (const selector of selectors) {
      const href = $(selector).first().attr('href');
      if (href && !href.includes('ycombinator.com')) {
        return href;
      }
    }
    
    return null;
  }

  private extractLogo($: cheerio.CheerioAPI): string | null {
    const selectors = [
      '.company-logo img',
      '.logo img',
      '.company-image img',
      'img[alt*="logo"]',
      'img[alt*="Logo"]'
    ];
    
    for (const selector of selectors) {
      const src = $(selector).first().attr('src');
      if (src) {
        return src.startsWith('http') ? src : `https://www.ycombinator.com${src}`;
      }
    }
    
    return null;
  }

  private extractFounders($: cheerio.CheerioAPI): YCFounder[] {
    const founders: YCFounder[] = [];
    
    const founderSelectors = [
      '.founder',
      '.founders .person',
      '.team-member',
      '.founder-card'
    ];
    
    founderSelectors.forEach(selector => {
      $(selector).each((_, element) => {
        const $founder = $(element);
        const name = $founder.find('.name, .founder-name, h3, h4').first().text().trim();
        const title = $founder.find('.title, .role, .position').first().text().trim();
        const bio = $founder.find('.bio, .description, p').first().text().trim();
        
        if (name) {
          founders.push({
            name,
            title: title || undefined,
            bio: bio || undefined
          });
        }
      });
    });
    
    return founders;
  }

  private extractTags($: cheerio.CheerioAPI): string[] {
    const tags: string[] = [];
    
    const tagSelectors = [
      '.tag',
      '.category',
      '.industry',
      '.tech-stack',
      '.badge'
    ];
    
    tagSelectors.forEach(selector => {
      $(selector).each((_, element) => {
        const tag = $(element).text().trim();
        if (tag && !tags.includes(tag)) {
          tags.push(tag);
        }
      });
    });
    
    return tags;
  }

  private extractLocation($: cheerio.CheerioAPI): string | null {
    const selectors = [
      '.location',
      '.company-location',
      '.address',
      '[data-location]'
    ];
    
    for (const selector of selectors) {
      const location = $(selector).first().text().trim();
      if (location) return location;
    }
    
    return null;
  }

  private extractFounded($: cheerio.CheerioAPI): string | null {
    const selectors = [
      '.founded',
      '.company-founded',
      '.founding-date',
      '[data-founded]'
    ];
    
    for (const selector of selectors) {
      const founded = $(selector).first().text().trim();
      if (founded) return founded;
    }
    
    return null;
  }

  private extractEmployees($: cheerio.CheerioAPI): string | null {
    const selectors = [
      '.employees',
      '.company-size',
      '.team-size',
      '[data-employees]'
    ];
    
    for (const selector of selectors) {
      const employees = $(selector).first().text().trim();
      if (employees) return employees;
    }
    
    return null;
  }

  private extractSocialLinks($: cheerio.CheerioAPI): { twitter?: string; linkedin?: string; github?: string } {
    const socialLinks: { twitter?: string; linkedin?: string; github?: string } = {};
    
    $('a[href]').each((_, element) => {
      const href = $(element).attr('href');
      if (!href) return;
      
      if (href.includes('twitter.com') || href.includes('x.com')) {
        socialLinks.twitter = href;
      } else if (href.includes('linkedin.com')) {
        socialLinks.linkedin = href;
      } else if (href.includes('github.com')) {
        socialLinks.github = href;
      }
    });
    
    return socialLinks;
  }

  private parseBatchInfo(batchId: string): { year: number; season: 'W' | 'S' | 'F' | 'P' } {
    // Handle new format like "fall2025"
    const match = batchId.match(/^(winter|summer|fall|spring)(\d{4})$/i);
    if (match) {
      const seasonName = match[1].toLowerCase();
      const year = parseInt(match[2]);
      const seasonMap: Record<string, 'W' | 'S' | 'F' | 'P'> = {
        'winter': 'W',
        'summer': 'S',
        'fall': 'F',
        'spring': 'P'
      };
      return { year, season: seasonMap[seasonName] };
    }
    
    // Fallback for old format like "w24"
    const season = batchId[0].toUpperCase() as 'W' | 'S';
    const year = 2000 + parseInt(batchId.slice(1));
    return { year, season };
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

  private convertBatchIdToName(batchId: string): string {
    // Convert batchId like "fall2025" to "Fall 2025"
    const seasonMap: Record<string, string> = {
      'winter': 'Winter',
      'summer': 'Summer', 
      'fall': 'Fall',
      'spring': 'Spring'
    };
    
    // Extract season and year from batchId
    const match = batchId.match(/^(winter|summer|fall|spring)(\d{4})$/i);
    if (match) {
      const seasonName = match[1].toLowerCase();
      const year = match[2];
      const season = seasonMap[seasonName];
      return `${season} ${year}`;
    }
    
    // Fallback for old format like "w24"
    const season = batchId[0].toUpperCase() === 'W' ? 'Winter' : 'Summer';
    const year = 2000 + parseInt(batchId.slice(1));
    return `${season} ${year}`;
  }

  private convertAlgoliaHitToCompany(hit: AlgoliaCompanyResponse['results'][0]['hits'][0], batchId: string): YCCompany | null {
    try {
      const batchInfo = this.parseBatchInfo(batchId);
      
      // Combine industries and subindustry into tags
      const tags = [
        ...(hit.industries || []),
        ...(hit.subindustry || [])
      ].filter(Boolean);

      const company: YCCompany = {
        id: hit.objectID || hit.name.toLowerCase().replace(/\s+/g, '-'),
        name: hit.name || 'Unknown Company',
        tagline: hit.tagline || '',
        description: hit.description || '',
        website: hit.website || undefined,
        logo: hit.logo || undefined,
        founders: hit.founders || [],
        batch: batchId,
        batchYear: batchInfo.year,
        batchSeason: batchInfo.season,
        tags,
        location: hit.location || hit.regions?.[0] || undefined,
        founded: hit.founded || undefined,
        employees: hit.employees || undefined,
        socialLinks: hit.social_links || {},
        scrapedAt: new Date()
      };

      return company;
    } catch (error) {
      console.error('Error converting Algolia hit to company:', error);
      return null;
    }
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
