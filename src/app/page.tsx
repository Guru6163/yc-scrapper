'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Loader2, RefreshCw, Database, TrendingUp, Building2, Eye } from 'lucide-react';
import { YCBatch } from '@/types/yc';
import Link from 'next/link';
import { toast } from 'sonner';

export default function Home() {
  const [batches, setBatches] = useState<YCBatch[]>([]);
  const [loading, setLoading] = useState(false);
  const [scraping, setScraping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cacheStats, setCacheStats] = useState({
    totalBatches: 0,
    totalCompanies: 0,
    newCompanies: 0,
    lastUpdated: new Date()
  });
  const [selectedBatch, setSelectedBatch] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [formattedDate, setFormattedDate] = useState('Loading...');

  const loadBatches = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch('/api/batches');
      const data = await response.json();
      
      if (data.success) {
        setBatches(data.data);
      } else {
        setError(data.error);
      }
    } catch {
      setError('Failed to load batches');
    } finally {
      setLoading(false);
    }
  };

  const scrapeBatches = async () => {
    try {
      setScraping(true);
      setError(null);
      const response = await fetch('/api/batches', { method: 'POST' });
      const data = await response.json();
      
      if (data.success) {
        setBatches(data.data);
        await loadCacheStats();
        toast.success(data.message || 'Batches scraped successfully');
      } else {
        setError(data.error);
        toast.error(data.error || 'Failed to scrape batches');
      }
    } catch {
      setError('Failed to scrape batches');
      toast.error('Failed to scrape batches');
    } finally {
      setScraping(false);
    }
  };

  const loadCacheStats = async () => {
    try {
      const response = await fetch('/api/cache/stats');
      const data = await response.json();
      
      if (data.success) {
        // Ensure lastUpdated is a Date object
        const stats = {
          ...data.data,
          lastUpdated: new Date(data.data.lastUpdated)
        };
        setCacheStats(stats);
      }
    } catch (err) {
      console.error('Failed to load cache stats:', err);
    }
  };

  const scrapeBatchCompanies = async (batchId: string) => {
    try {
      setScraping(true);
      setError(null);
      const response = await fetch(`/api/batches/${batchId}/companies`, { method: 'POST' });
      const data = await response.json();
      
      if (data.success) {
        await loadBatches(); // Refresh batches to show updated company counts
        await loadCacheStats();
        toast.success(data.message || 'Companies scraped successfully');
      } else {
        setError(data.error);
        toast.error(data.error || 'Failed to scrape companies');
      }
    } catch {
      setError('Failed to scrape companies');
      toast.error('Failed to scrape companies');
    } finally {
      setScraping(false);
    }
  };

  const getSeasonName = (season: 'W' | 'S' | 'F' | 'P'): string => {
    const seasonNames = {
      'W': 'Winter',
      'S': 'Summer',
      'F': 'Fall',
      'P': 'Spring'
    };
    return seasonNames[season];
  };

  useEffect(() => {
    setMounted(true);
    loadBatches();
    loadCacheStats();
  }, []);

  useEffect(() => {
    if (mounted && cacheStats.lastUpdated) {
      try {
        const date = cacheStats.lastUpdated instanceof Date 
          ? cacheStats.lastUpdated 
          : new Date(cacheStats.lastUpdated);
        setFormattedDate(date.toLocaleDateString());
      } catch (error) {
        console.error('Error formatting date:', error);
        setFormattedDate('Unknown');
      }
    }
  }, [mounted, cacheStats.lastUpdated]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-slate-900 dark:text-slate-100 mb-2">
            YC Scraper
          </h1>
          <p className="text-slate-600 dark:text-slate-400">
            Scrape and track Y Combinator companies and batches with intelligent caching
          </p>
        </div>

        {/* Cache Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                {selectedBatch ? 'Selected Batch' : 'Total Batches'}
              </CardTitle>
              <Database className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {selectedBatch ? batches.find(b => b.id === selectedBatch)?.name || 'N/A' : cacheStats.totalBatches}
              </div>
              {selectedBatch && (
                <p className="text-xs text-muted-foreground">
                  {batches.find(b => b.id === selectedBatch)?.year} • {getSeasonName(batches.find(b => b.id === selectedBatch)?.season || 'W')}
                </p>
              )}
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                {selectedBatch ? 'Batch Companies' : 'Total Companies'}
              </CardTitle>
              <Building2 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {selectedBatch ? batches.find(b => b.id === selectedBatch)?.companyCount || 0 : cacheStats.totalCompanies}
              </div>
              {selectedBatch && (
                <p className="text-xs text-muted-foreground">
                  Companies in this batch
                </p>
              )}
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">New Companies</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{cacheStats.newCompanies}</div>
              <p className="text-xs text-muted-foreground">
                Recently discovered
              </p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                {selectedBatch ? 'Batch Last Scraped' : 'Last Updated'}
              </CardTitle>
              <RefreshCw className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-sm text-muted-foreground">
                {selectedBatch 
                  ? (batches.find(b => b.id === selectedBatch)?.scrapedAt 
                      ? new Date(batches.find(b => b.id === selectedBatch)!.scrapedAt!).toLocaleDateString()
                      : 'Never')
                  : formattedDate
                }
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Actions */}
        <div className="flex gap-4 mb-8">
          <Button 
            onClick={scrapeBatches} 
            disabled={scraping}
            className="flex items-center gap-2"
          >
            {scraping ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            Scrape Batches
          </Button>
          
          <Button 
            onClick={loadBatches} 
            disabled={loading}
            variant="outline"
            className="flex items-center gap-2"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Database className="h-4 w-4" />
            )}
            Refresh
          </Button>

          <Button 
            asChild
            variant="outline"
            className="flex items-center gap-2"
          >
            <Link href="/companies">
              <Building2 className="h-4 w-4" />
              View All Companies
            </Link>
          </Button>

          {selectedBatch && (
            <Button 
              onClick={() => setSelectedBatch(null)}
              variant="outline"
              className="flex items-center gap-2"
            >
              <Database className="h-4 w-4" />
              Clear Selection
            </Button>
          )}
        </div>

        {/* Error Alert */}
        {error && (
          <Alert className="mb-8" variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* Loading State */}
        {loading && (
          <div className="text-center py-8">
            <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
            <p className="text-muted-foreground">Loading batches...</p>
          </div>
        )}

        {/* Batches Table */}
        {!loading && batches.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Y Combinator Batches ({batches.length})</CardTitle>
              <CardDescription>
                All YC batches with company counts and actions
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Batch</TableHead>
                      <TableHead>Year</TableHead>
                      <TableHead>Season</TableHead>
                      <TableHead>Companies</TableHead>
                      <TableHead>Last Scraped</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {batches.map((batch) => (
                      <TableRow 
                        key={batch.id} 
                        className={`cursor-pointer hover:bg-muted/50 ${selectedBatch === batch.id ? 'bg-muted' : ''}`}
                        onClick={() => setSelectedBatch(selectedBatch === batch.id ? null : batch.id)}
                      >
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span className="font-medium">{batch.name}</span>
                            <Badge variant={batch.season === 'S' || batch.season === 'F' ? 'default' : 'secondary'}>
                              {batch.name}
                            </Badge>
                            {selectedBatch === batch.id && (
                              <Badge variant="outline" className="text-xs">
                                Selected
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm">{batch.year}</span>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm">{getSeasonName(batch.season)}</span>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Building2 className="h-4 w-4 text-muted-foreground" />
                            <span className="font-medium">{batch.companyCount}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm text-muted-foreground">
                            {batch.scrapedAt && mounted 
                              ? new Date(batch.scrapedAt).toLocaleDateString() 
                              : batch.scrapedAt 
                                ? 'Loading...' 
                                : 'Never'
                            }
                          </span>
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-2">
                            <Button 
                              onClick={() => scrapeBatchCompanies(batch.id)}
                              disabled={scraping}
                              size="sm"
                            >
                              {scraping ? (
                                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                              ) : (
                                <Building2 className="h-4 w-4 mr-2" />
                              )}
                              Scrape
                            </Button>
                            
                            <Button 
                              asChild
                              variant="outline"
                              size="sm"
                            >
                              <Link href={`/batch/${batch.id}`}>
                                <Eye className="h-4 w-4" />
                              </Link>
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Empty State */}
        {!loading && batches.length === 0 && (
          <Card className="text-center py-12">
            <CardContent>
              <Database className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <h3 className="text-lg font-semibold mb-2">No batches found</h3>
              <p className="text-muted-foreground mb-4">
                Start by scraping batches from Y Combinator
              </p>
              <Button onClick={scrapeBatches} disabled={scraping}>
                {scraping ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <RefreshCw className="h-4 w-4 mr-2" />
                )}
                Scrape Batches
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
