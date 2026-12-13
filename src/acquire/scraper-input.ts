import { ACQUIRE } from './constants.js';
import type { ScraperInput, SearchRequest } from './types.js';

/**
 * Input of the Google Maps Scraper for a search request (research R1).
 * The scraper limit is per search term, so the total limit is split with ceil; the caller truncates the extra rows.
 * Detail pages, reviews, images, contacts and every paid add-on are off: the MVP modules do not need them (FR-007).
 */
export function buildScraperInput(request: SearchRequest): ScraperInput {
    return {
        searchStringsArray: [...request.searchTerms],
        locationQuery: request.location,
        language: ACQUIRE.scraperLanguage,
        maxCrawledPlacesPerSearch: Math.ceil(request.maxPlaces / request.searchTerms.length),
        skipClosedPlaces: true,
        scrapePlaceDetailPage: false,
        maxReviews: 0,
        maxImages: 0,
        maxQuestions: 0,
        scrapeReviewsPersonalData: false,
        scrapeContacts: false,
        scrapeDirectories: false,
        includeWebResults: false,
        scrapeTableReservationProvider: false,
        scrapeOrderOnline: false,
        scrapeImageAuthors: false,
        enableCompetitorAnalysis: false,
        maximumLeadsEnrichmentRecords: 0,
    };
}
