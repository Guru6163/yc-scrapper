'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Loader2, ArrowLeft, Search, ExternalLink, Users, MapPin, Calendar, Sparkles } from 'lucide-react';
import { YCCompany } from '@/types/yc';
import Link from 'next/link';
import Image from 'next/image';
import { toast } from 'sonner';

export default function BatchPage() {
  const params = useParams();
  const batchId = params.batchId as string;
  
  const [companies, setCompanies] = useState<YCCompany[]>([]);
  const [filteredCompanies, setFilteredCompanies] = useState<YCCompany[]>([]);
  const [loading, setLoading] = useState(false);
  const [scraping, setScraping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [batchInfo, setBatchInfo] = useState({
    name: batchId,
    companyCount: 0,
    newCompanies: 0
  });

  const loadCompanies = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch(`/api/batches/${batchId}/companies`);
      const data = await response.json();
      
      if (data.success) {
        setCompanies(data.data);
        setFilteredCompanies(data.data);
        setBatchInfo({
          name: batchId,
          companyCount: data.data.length,
          newCompanies: data.data.filter((c: YCCompany) => c.isNew).length
        });
      } else {
        setError(data.error);
      }
    } catch {
      setError('Failed to load companies');
    } finally {
      setLoading(false);
    }
  }, [batchId]);

  const scrapeCompanies = async () => {
    try {
      setScraping(true);
      setError(null);
      const response = await fetch(`/api/batches/${batchId}/companies`, { method: 'POST' });
      const data = await response.json();
      
      if (data.success) {
        await loadCompanies(); // Refresh companies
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

  const handleSearch = (term: string) => {
    setSearchTerm(term);
    if (!term.trim()) {
      setFilteredCompanies(companies);
    } else {
      const filtered = companies.filter(company =>
        company.name.toLowerCase().includes(term.toLowerCase()) ||
        company.tagline.toLowerCase().includes(term.toLowerCase()) ||
        company.description.toLowerCase().includes(term.toLowerCase()) ||
        company.tags.some(tag => tag.toLowerCase().includes(term.toLowerCase()))
      );
      setFilteredCompanies(filtered);
    }
  };

  useEffect(() => {
    loadCompanies();
  }, [loadCompanies]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <Link href="/">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">
              {batchInfo.name.toUpperCase()}
            </h1>
            <p className="text-slate-600 dark:text-slate-400">
              {batchInfo.companyCount} companies • {batchInfo.newCompanies} new
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-4 mb-8">
          <Button 
            onClick={scrapeCompanies} 
            disabled={scraping}
            className="flex items-center gap-2"
          >
            {scraping ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            Scrape Companies
          </Button>
          
          <Button 
            onClick={loadCompanies} 
            disabled={loading}
            variant="outline"
            className="flex items-center gap-2"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Search className="h-4 w-4" />
            )}
            Refresh
          </Button>
        </div>

        {/* Search */}
        <div className="mb-8">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search companies..."
              value={searchTerm}
              onChange={(e) => handleSearch(e.target.value)}
              className="pl-10"
            />
          </div>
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
            <p className="text-muted-foreground">Loading companies...</p>
          </div>
        )}

        {/* Companies Table */}
        {!loading && filteredCompanies.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Companies ({filteredCompanies.length})</CardTitle>
              <CardDescription>
                Companies in {batchInfo.name} batch
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Company</TableHead>
                      <TableHead>Tagline</TableHead>
                      <TableHead>Location</TableHead>
                      <TableHead>Founded</TableHead>
                      <TableHead>Tags</TableHead>
                      <TableHead>Founders</TableHead>
                      <TableHead>Links</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredCompanies.map((company) => (
                      <TableRow key={company.id}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            {company.logo && (
                              <Image 
                                src={company.logo} 
                                alt={`${company.name} logo`}
                                width={32}
                                height={32}
                                className="w-8 h-8 rounded object-cover"
                              />
                            )}
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-medium">{company.name}</span>
                                {company.isNew && (
                                  <Badge variant="default" className="bg-green-500 text-xs">
                                    <Sparkles className="h-3 w-3 mr-1" />
                                    New
                                  </Badge>
                                )}
                              </div>
                              {company.description && (
                                <p className="text-sm text-muted-foreground line-clamp-2 mt-1">
                                  {company.description}
                                </p>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm">{company.tagline || '-'}</span>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1 text-sm">
                            <MapPin className="h-3 w-3" />
                            {company.location || '-'}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1 text-sm">
                            <Calendar className="h-3 w-3" />
                            {company.founded || '-'}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            {company.tags.slice(0, 2).map((tag, index) => (
                              <Badge key={index} variant="secondary" className="text-xs">
                                {tag}
                              </Badge>
                            ))}
                            {company.tags.length > 2 && (
                              <Badge variant="secondary" className="text-xs">
                                +{company.tags.length - 2}
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm">
                            {company.founders.length > 0 ? (
                              <div className="flex items-center gap-1">
                                <Users className="h-3 w-3" />
                                <span className="line-clamp-1">
                                  {company.founders.map(founder => founder.name).join(', ')}
                                </span>
                              </div>
                            ) : (
                              '-'
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-1">
                            {company.website && (
                              <Button size="sm" variant="outline" asChild>
                                <a href={company.website} target="_blank" rel="noopener noreferrer">
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              </Button>
                            )}
                            {company.socialLinks.twitter && (
                              <Button size="sm" variant="outline" asChild>
                                <a href={company.socialLinks.twitter} target="_blank" rel="noopener noreferrer">
                                  <span className="text-xs">T</span>
                                </a>
                              </Button>
                            )}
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
        {!loading && filteredCompanies.length === 0 && companies.length === 0 && (
          <Card className="text-center py-12">
            <CardContent>
              <Users className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <h3 className="text-lg font-semibold mb-2">No companies found</h3>
              <p className="text-muted-foreground mb-4">
                Start by scraping companies from this batch
              </p>
              <Button onClick={scrapeCompanies} disabled={scraping}>
                {scraping ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <Sparkles className="h-4 w-4 mr-2" />
                )}
                Scrape Companies
              </Button>
            </CardContent>
          </Card>
        )}

        {/* No Search Results */}
        {!loading && filteredCompanies.length === 0 && companies.length > 0 && (
          <Card className="text-center py-12">
            <CardContent>
              <Search className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <h3 className="text-lg font-semibold mb-2">No companies match your search</h3>
              <p className="text-muted-foreground mb-4">
                Try adjusting your search terms
              </p>
              <Button onClick={() => handleSearch('')} variant="outline">
                Clear Search
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
