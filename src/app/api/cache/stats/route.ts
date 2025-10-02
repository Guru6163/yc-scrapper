import { NextResponse } from 'next/server';
import { ycCache } from '@/lib/cache';

export async function GET() {
  try {
    await ycCache.loadCache();
    const stats = ycCache.getCacheStats();
    
    return NextResponse.json({
      success: true,
      data: stats
    });
  } catch (error) {
    console.error('Error fetching cache stats:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch cache stats' },
      { status: 500 }
    );
  }
}

