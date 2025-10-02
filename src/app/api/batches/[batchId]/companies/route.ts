import { NextRequest, NextResponse } from 'next/server';
import { YCCompanyScraper } from '@/lib/scrapers/company-scraper';
import { ycCache } from '@/lib/cache';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ batchId: string }> }
) {
  try {
    const { batchId } = await params;
    
    // Load existing cache
    await ycCache.loadCache();
    
    // Get batch information
    const batch = ycCache.getBatch(batchId);
    if (!batch) {
      return NextResponse.json(
        { success: false, error: 'Batch not found' },
        { status: 404 }
      );
    }
    
    // Start scraping companies
    const scraper = new YCCompanyScraper();
    const scrapedCompanies = await scraper.scrapeBatchCompanies(batch.url, batchId);
    
    // Update cache with new companies
    const result = await ycCache.updateBatchCompanies(batchId, scrapedCompanies);
    
    // Save updated cache
    await ycCache.saveCache();
    
    return NextResponse.json({
      success: true,
      data: {
        batchId,
        totalCompanies: result.totalCompanies,
        newCompanies: result.newCompanies.length,
        updatedCompanies: result.updatedCompanies.length,
        companies: scrapedCompanies
      },
      message: `Scraped ${result.totalCompanies} companies, ${result.newCompanies.length} new`
    });
  } catch (error) {
    console.error('Error scraping companies:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to scrape companies' },
      { status: 500 }
    );
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ batchId: string }> }
) {
  try {
    const { batchId } = await params;
    
    // Load existing cache
    await ycCache.loadCache();
    
    // Get companies for the batch
    const companies = ycCache.getCompaniesByBatch(batchId);
    
    return NextResponse.json({
      success: true,
      data: companies,
      count: companies.length,
      batchId
    });
  } catch (error) {
    console.error('Error fetching companies:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch companies' },
      { status: 500 }
    );
  }
}
