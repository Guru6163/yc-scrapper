import fs from 'fs/promises';
import path from 'path';
import { YCBatch, YCCompany, CacheStats } from '@/types/yc';

const CACHE_DIR = path.join(process.cwd(), 'data');
const BATCHES_FILE = path.join(CACHE_DIR, 'batches.json');
const COMPANIES_FILE = path.join(CACHE_DIR, 'companies.json');

export class YCCache {
  private batches: Map<string, YCBatch> = new Map();
  private companies: Map<string, YCCompany> = new Map();

  constructor() {
    this.ensureCacheDir();
  }

  private async ensureCacheDir(): Promise<void> {
    try {
      await fs.access(CACHE_DIR);
    } catch {
      await fs.mkdir(CACHE_DIR, { recursive: true });
    }
  }

  async loadCache(): Promise<void> {
    try {
      // Load batches
      const batchesData = await fs.readFile(BATCHES_FILE, 'utf-8');
      const batchesArray = JSON.parse(batchesData);
      this.batches = new Map(batchesArray.map((batch: YCBatch) => [batch.id, batch]));

      // Load companies
      const companiesData = await fs.readFile(COMPANIES_FILE, 'utf-8');
      const companiesArray = JSON.parse(companiesData);
      this.companies = new Map(companiesArray.map((company: YCCompany) => [company.id, company]));
    } catch {
      console.log('No existing cache found, starting fresh');
      this.batches = new Map();
      this.companies = new Map();
    }
  }

  async saveCache(): Promise<void> {
    await this.ensureCacheDir();
    
    // Save batches
    const batchesArray = Array.from(this.batches.values());
    await fs.writeFile(BATCHES_FILE, JSON.stringify(batchesArray, null, 2));

    // Save companies
    const companiesArray = Array.from(this.companies.values());
    await fs.writeFile(COMPANIES_FILE, JSON.stringify(companiesArray, null, 2));
  }

  // Batch operations
  getBatch(batchId: string): YCBatch | undefined {
    return this.batches.get(batchId);
  }

  getAllBatches(): YCBatch[] {
    return Array.from(this.batches.values()).sort((a, b) => {
      if (a.year !== b.year) {
        return b.year - a.year; // Newer years first
      }
      // Sort seasons in descending order: Fall > Summer > Spring > Winter
      const seasonOrder = { 'F': 4, 'S': 3, 'P': 2, 'W': 1 };
      return seasonOrder[b.season] - seasonOrder[a.season];
    });
  }

  setBatch(batch: YCBatch): void {
    this.batches.set(batch.id, batch);
  }

  // Company operations
  getCompany(companyId: string): YCCompany | undefined {
    return this.companies.get(companyId);
  }

  getCompaniesByBatch(batchId: string): YCCompany[] {
    return Array.from(this.companies.values())
      .filter(company => company.batch === batchId)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  getAllCompanies(): YCCompany[] {
    return Array.from(this.companies.values());
  }

  setCompany(company: YCCompany): void {
    this.companies.set(company.id, company);
  }

  setCompanies(companies: YCCompany[]): void {
    companies.forEach(company => this.companies.set(company.id, company));
  }

  // New company detection
  findNewCompanies(newCompanies: YCCompany[]): YCCompany[] {
    return newCompanies.filter(company => !this.companies.has(company.id));
  }

  markNewCompanies(companies: YCCompany[]): YCCompany[] {
    return companies.map(company => ({
      ...company,
      isNew: !this.companies.has(company.id)
    }));
  }

  // Cache statistics
  getCacheStats(): CacheStats {
    const totalCompanies = this.companies.size;
    const newCompanies = Array.from(this.companies.values()).filter(c => c.isNew).length;
    
    return {
      totalBatches: this.batches.size,
      totalCompanies,
      newCompanies,
      lastUpdated: new Date(),
      cacheSize: 0 // Will be calculated when needed
    };
  }

  // Utility methods
  clearCache(): void {
    this.batches.clear();
    this.companies.clear();
  }

  async deleteCache(): Promise<void> {
    try {
      await fs.unlink(BATCHES_FILE);
      await fs.unlink(COMPANIES_FILE);
    } catch {
      console.log('Cache files not found or already deleted');
    }
    this.clearCache();
  }

  // Batch-specific company management
  async updateBatchCompanies(batchId: string, companies: YCCompany[]): Promise<{
    newCompanies: YCCompany[];
    updatedCompanies: YCCompany[];
    totalCompanies: number;
  }> {
    const existingCompanies = this.getCompaniesByBatch(batchId);
    const existingCompanyIds = new Set(existingCompanies.map(c => c.id));
    
    const newCompanies = companies.filter(c => !existingCompanyIds.has(c.id));
    const updatedCompanies = companies.filter(c => existingCompanyIds.has(c.id));
    
    // Mark new companies
    const markedNewCompanies = newCompanies.map(company => ({
      ...company,
      isNew: true
    }));
    
    // Update cache
    this.setCompanies([...markedNewCompanies, ...updatedCompanies]);
    
    // Update batch
    const batch = this.getBatch(batchId);
    if (batch) {
      batch.companyCount = companies.length;
      batch.scrapedAt = new Date();
      this.setBatch(batch);
    }
    
    return {
      newCompanies: markedNewCompanies,
      updatedCompanies,
      totalCompanies: companies.length
    };
  }
}

// Singleton instance
export const ycCache = new YCCache();
