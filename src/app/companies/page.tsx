'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, Search, ExternalLink, Users, MapPin, Calendar, Sparkles, Building2 } from 'lucide-react';
import { YCCompany, YCBatch } from '@/types/yc';
import Link from 'next/link';
import Image from 'next/image';
import { toast } from 'sonner';

export default function CompaniesPage() {
  const [companies, setCompanies] = useState<YCCompany[]>([]);
  const [batches, setBatches] = useState<YCBatch[]>([]);
  const [filteredCompanies, setFilteredCompanies] = useState<YCCompany[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedBatch, setSelectedBatch] = useState<string>('all');
  const [sortBy, setSortBy] = useState<string>('name');

  const loadCompanies = async () => {
    try {
      setLoading(true);
      setError(null);
      
      // Load all batches first
      const batchesResponse = await fetch('/api/batches');
      const batchesData = await batchesResponse.json();
      
      if (batchesData.success) {
        setBatches(batchesData.data);
        
        // Load companies from all batches
        const allCompanies: YCCompany[] = [];
        for (const batch of batchesData.data) {
          try {
            const companiesResponse = await fetch(`/api/batches/${batch.id}/companies`);
            const companiesData = await companiesResponse.json();
            
            if (companiesData.success) {
              allCompanies.push(...companiesData.data);
            }
          } catch (err) {
            console.error(`Error loading companies for batch ${batch.id}:`, err);
          }
        }
        
        setCompanies(allCompanies);
        setFilteredCompanies(allCompanies);
      } else {
        setError(batchesData.error);
      }
    } catch {
      setError('Failed to load companies');
      toast.error('Failed to load companies');
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (term: string) => {
    setSearchTerm(term);
    filterCompanies(term, selectedBatch, sortBy);
  };

  const handleBatchFilter = (batchId: string) => {
    setSelectedBatch(batchId);
    filterCompanies(searchTerm, batchId, sortBy);
  };

  const handleSort = (sortField: string) => {
    setSortBy(sortField);
    filterCompanies(searchTerm, selectedBatch, sortField);
  };

  const filterCompanies = (search: string, batch: string, sort: string) => {
    let filtered = [...companies];

    // Filter by search term
    if (search.trim()) {
      filtered = filtered.filter(company =>
        company.name.toLowerCase().includes(search.toLowerCase()) ||
        company.tagline.toLowerCase().includes(search.toLowerCase()) ||
        company.description.toLowerCase().includes(search.toLowerCase()) ||
        company.tags.some(tag => tag.toLowerCase().includes(search.toLowerCase()))
      );
    }

    // Filter by batch
    if (batch !== 'all') {
      filtered = filtered.filter(company => company.batch === batch);
    }

    // Sort companies
    filtered.sort((a, b) => {
      switch (sort) {
        case 'name':
          return a.name.localeCompare(b.name);
        case 'batch':
          if (a.batchYear !== b.batchYear) {
            return b.batchYear - a.batchYear;
          }
          return b.batchSeason.localeCompare(a.batchSeason);
        case 'location':
          return (a.location || '').localeCompare(b.location || '');
        case 'founded':
          return (a.founded || '').localeCompare(b.founded || '');
        default:
          return 0;
      }
    });

    setFilteredCompanies(filtered);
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
    loadCompanies();
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <Link href="/">
            <Button variant="outline" size="sm">
              <Building2 className="h-4 w-4 mr-2" />
              Back to Batches
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">
              All Companies
            </h1>
            <p className="text-slate-600 dark:text-slate-400">
              {filteredCompanies.length} companies across all YC batches
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex gap-4 mb-8">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search companies..."
              value={searchTerm}
              onChange={(e) => handleSearch(e.target.value)}
              className="pl-10"
            />
          </div>
          
          <Select value={selectedBatch} onValueChange={handleBatchFilter}>
            <SelectTrigger className="w-48">
              <SelectValue placeholder="Filter by batch" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Batches</SelectItem>
              {batches.map((batch) => (
                <SelectItem key={batch.id} value={batch.id}>
                  {batch.name} ({batch.companyCount})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={sortBy} onValueChange={handleSort}>
            <SelectTrigger className="w-48">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="name">Name</SelectItem>
              <SelectItem value="batch">Batch</SelectItem>
              <SelectItem value="location">Location</SelectItem>
              <SelectItem value="founded">Founded</SelectItem>
            </SelectContent>
          </Select>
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
                All YC companies with filtering and sorting
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Company</TableHead>
                      <TableHead>Batch</TableHead>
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
                          <Badge variant="outline" className="text-xs">
                            {getSeasonName(company.batchSeason)} {company.batchYear}
                          </Badge>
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
              <Building2 className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <h3 className="text-lg font-semibold mb-2">No companies found</h3>
              <p className="text-muted-foreground mb-4">
                Start by scraping companies from batches
              </p>
              <Button onClick={loadCompanies} disabled={loading}>
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <Building2 className="h-4 w-4 mr-2" />
                )}
                Load Companies
              </Button>
            </CardContent>
          </Card>
        )}

        {/* No Search Results */}
        {!loading && filteredCompanies.length === 0 && companies.length > 0 && (
          <Card className="text-center py-12">
            <CardContent>
              <Search className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <h3 className="text-lg font-semibold mb-2">No companies match your filters</h3>
              <p className="text-muted-foreground mb-4">
                Try adjusting your search terms or filters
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
