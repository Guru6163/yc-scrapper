import { NextResponse } from 'next/server';
import { YCBatchScraper } from '@/lib/scrapers/batch-scraper';
import { ycCache } from '@/lib/cache';

export async function GET() {
  try {
    await ycCache.loadCache();
    const batches = ycCache.getAllBatches();
    
    return NextResponse.json({
      success: true,
      data: batches,
      count: batches.length
    });
  } catch (error) {
    console.error('Error fetching batches:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch batches' },
      { status: 500 }
    );
  }
}

export async function POST() {
  try {
    const scraper = new YCBatchScraper();
    const scrapedBatches = await scraper.scrapeBatches();
    
    // Load existing cache
    await ycCache.loadCache();
    
    // Update cache with new batches
    let newBatchesCount = 0;
    for (const batch of scrapedBatches) {
      const existingBatch = ycCache.getBatch(batch.id);
      if (!existingBatch) {
        newBatchesCount++;
      }
      ycCache.setBatch(batch);
    }
    
    // Save updated cache
    await ycCache.saveCache();
    
    return NextResponse.json({
      success: true,
      data: scrapedBatches,
      count: scrapedBatches.length,
      newBatches: newBatchesCount,
      message: `Scraped ${scrapedBatches.length} batches, ${newBatchesCount} new`
    });
  } catch (error) {
    console.error('Error scraping batches:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to scrape batches' },
      { status: 500 }
    );
  }
}
