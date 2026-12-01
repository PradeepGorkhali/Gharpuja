import React, { useCallback, useEffect, useRef, useState } from 'react';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Compass, Crosshair, Loader2, LocateFixed, Search, X } from 'lucide-react';
import purohitMarkerUrl from '../assets/images/purohit-map-marker.svg';
import { useI18n } from '../lib/i18n.jsx';
import {
  isWithinNepalBounds,
  KOSHI_MAP_BOUNDS,
  NEPAL_MAP_BOUNDS,
} from '../lib/geo.js';

const MAP_STYLE_URL =
  import.meta.env.VITE_MAP_STYLE_URL ||
  'https://tiles.openfreemap.org/styles/liberty';
const PLACE_SEARCH_URL =
  import.meta.env.VITE_NOMINATIM_SEARCH_URL ||
  'https://nominatim.openstreetmap.org/search';
const MIN_SEARCH_INTERVAL_MS = 1100;

function createPanditMarker(pandit, isSelected, onSelectPandit) {
  const element = document.createElement('button');
  element.type = 'button';
  element.className =
    'pandit-map-marker relative flex items-center justify-center w-12 h-14 cursor-pointer rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2';
  element.setAttribute('aria-label', `View ${pandit.fullName} details`);
  element.setAttribute('aria-pressed', String(isSelected));
  element.title = `${pandit.fullName} — Tap for Shubh Ritual Details`;

  const ripple = document.createElement('span');
  ripple.className = `pandit-map-ripple${isSelected ? ' pandit-map-ripple--selected' : ''}`;

  const avatar = document.createElement('span');
  avatar.className = `pandit-map-avatar relative z-10 block w-10 h-12 ${
    isSelected ? 'pandit-map-avatar--selected' : ''
  }`;

  const image = document.createElement('img');
  image.src = purohitMarkerUrl;
  image.alt = '';
  image.draggable = false;
  image.className = 'w-full h-full object-contain';
  avatar.append(image);

  const label = document.createElement('span');
  label.className = `pandit-map-label pointer-events-none absolute -bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-0.5 rounded-md bg-red-950/95 text-amber-50 text-[10px] font-semibold shadow-md border border-emerald-300/80${
    isSelected ? ' pandit-map-label--selected' : ''
  }`;
  label.textContent = pandit.fullName;

  element.append(ripple, avatar, label);
  element.addEventListener('click', (event) => {
    event.stopPropagation();
    onSelectPandit(pandit);
  });
  return element;
}

function createUserMarker() {
  const element = document.createElement('div');
  element.className = 'relative flex items-center justify-center w-9 h-9 pointer-events-none';

  const halo = document.createElement('span');
  halo.className = 'absolute inset-0 rounded-full bg-amber-400/35';
  const dot = document.createElement('span');
  dot.className = 'w-4 h-4 rounded-full bg-blue-600 border-2 border-amber-200 shadow-md';
  element.append(halo, dot);

  return element;
}

export function PanditMap({
  userLocation,
  hasUserGps,
  locatingGps,
  gpsError,
  locateTrigger,
  pandits,
  selectedPanditId,
  onSelectPandit,
  onRequestUserGps,
  onSetManualLocation,
  onDismissGpsError,
  focusLocation,
}) {
  const { lang, t } = useI18n();
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const maplibreRef = useRef(null);
  const userAdjustedMapRef = useRef(false);
  const isPickingLocationRef = useRef(false);
  const searchAbortRef = useRef(null);
  const lastSearchAtRef = useRef(0);
  const searchCacheRef = useRef(new Map());
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState(false);
  const [isPickingLocation, setIsPickingLocation] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchFailed, setSearchFailed] = useState(false);
  const [searchRateLimited, setSearchRateLimited] = useState(false);
  const [mapLocationError, setMapLocationError] = useState(false);

  useEffect(() => {
    let active = true;
    let mapInstance = null;
    let hasLoaded = false;
    let reportedInitialError = false;
    let resizingMap = false;
    let resizeObserver = null;
    const initialCenter = userLocation;

    import('maplibre-gl')
      .then((maplibre) => {
        if (!active || !mapContainerRef.current) return;

        maplibre.setWorkerUrl(workerUrl);
        maplibreRef.current = maplibre;
        mapInstance = new maplibre.Map({
          container: mapContainerRef.current,
          style: MAP_STYLE_URL,
          center: [initialCenter.lng, initialCenter.lat],
          zoom: 7,
          minZoom: 5.5,
          maxBounds: NEPAL_MAP_BOUNDS,
          attributionControl: true,
        });
        mapRef.current = mapInstance;
        mapInstance.addControl(
          new maplibre.NavigationControl({ showCompass: false }),
          'bottom-right'
        );
        mapInstance.on('click', (event) => {
          if (!isPickingLocationRef.current) return;
          const coords = {
            lat: Number(event.lngLat.lat.toFixed(6)),
            lng: Number(event.lngLat.lng.toFixed(6)),
          };
          if (!isWithinNepalBounds(coords.lat, coords.lng)) {
            setMapLocationError(true);
            return;
          }
          setMapLocationError(false);
          onSetManualLocation(coords);
          isPickingLocationRef.current = false;
          setIsPickingLocation(false);
        });
        mapInstance.on('error', (event) => {
          if (hasLoaded || reportedInitialError) return;
          reportedInitialError = true;
          console.error('Could not load the OpenFreeMap map:', event.error);
          setMapError(true);
        });
        mapInstance.once('load', () => {
          hasLoaded = true;
          if (active) {
            mapInstance.fitBounds(KOSHI_MAP_BOUNDS, { padding: 24, duration: 0 });
            mapInstance.on('dragstart', () => {
              userAdjustedMapRef.current = true;
            });
            mapInstance.on('zoomstart', () => {
              if (!resizingMap) userAdjustedMapRef.current = true;
            });
            setMapReady(true);
            setMapError(false);
          }
        });

        const resizeMap = () => {
          if (!active || !mapInstance) return;
          mapInstance.resize();
          if (!hasLoaded || userAdjustedMapRef.current) return;

          resizingMap = true;
          mapInstance.fitBounds(KOSHI_MAP_BOUNDS, { padding: 24, duration: 0 });
          resizingMap = false;
        };

        if (typeof ResizeObserver !== 'undefined' && mapContainerRef.current) {
          resizeObserver = new ResizeObserver(resizeMap);
          resizeObserver.observe(mapContainerRef.current);
        } else {
          window.addEventListener('resize', resizeMap);
        }

        mapInstance.once('remove', () => {
          resizeObserver?.disconnect();
          window.removeEventListener('resize', resizeMap);
        });
      })
      .catch((error) => {
        if (!active) return;
        console.error('Could not initialize the map:', error);
        setMapError(true);
      });

    return () => {
      active = false;
      resizeObserver?.disconnect();
      mapInstance?.remove();
      if (mapRef.current === mapInstance) mapRef.current = null;
      maplibreRef.current = null;
    };
  }, []);

  useEffect(
    () => () => {
      searchAbortRef.current?.abort();
    },
    []
  );

  const handleSelectPlace = useCallback(
    (place) => {
      const lat = Number(place.lat);
      const lng = Number(place.lon);
      if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        lat < -90 ||
        lat > 90 ||
        lng < -180 ||
        lng > 180
      ) {
        setSearchFailed(true);
        setSearchRateLimited(false);
        return;
      }
      if (!isWithinNepalBounds(lat, lng)) {
        setMapLocationError(true);
        setSearchFailed(false);
        setSearchRateLimited(false);
        return;
      }
      setMapLocationError(false);
      onSetManualLocation({
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
      });
      setSearchText('');
      setSearchResults([]);
      setSearchFailed(false);
      setSearchRateLimited(false);
    },
    [onSetManualLocation]
  );

  const handleSearchSubmit = useCallback(
    async (event) => {
      event.preventDefault();
      const query = searchText.trim();
      if (query.length < 2) return;

      const cacheKey = query.toLocaleLowerCase();
      const cachedResults = searchCacheRef.current.get(cacheKey);
      if (cachedResults) {
        const nepalResults = cachedResults.filter((place) =>
          isWithinNepalBounds(Number(place.lat), Number(place.lon))
        );
        setSearchResults(nepalResults);
        setMapLocationError(cachedResults.length > 0 && nepalResults.length === 0);
        setSearchFailed(false);
        setSearchRateLimited(false);
        return;
      }

      if (Date.now() - lastSearchAtRef.current < MIN_SEARCH_INTERVAL_MS) {
        setSearchFailed(false);
        setSearchRateLimited(true);
        return;
      }

      searchAbortRef.current?.abort();
      const controller = new AbortController();
      searchAbortRef.current = controller;
      lastSearchAtRef.current = Date.now();
      setSearchLoading(true);
      setSearchFailed(false);
      setSearchRateLimited(false);
      setMapLocationError(false);
      setSearchResults([]);

      try {
        const url = new URL(PLACE_SEARCH_URL);
        url.searchParams.set('format', 'jsonv2');
        url.searchParams.set('limit', '5');
        url.searchParams.set('q', query);
        url.searchParams.set('countrycodes', 'np');
        url.searchParams.set('accept-language', lang === 'ne' ? 'ne,en' : 'en');

        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) {
          throw new Error(`Place search failed with status ${response.status}.`);
        }
        const results = await response.json();
        if (!Array.isArray(results)) {
          throw new Error('Place search returned an invalid response.');
        }
        searchCacheRef.current.set(cacheKey, results);
        const nepalResults = results.filter((place) =>
          isWithinNepalBounds(Number(place.lat), Number(place.lon))
        );
        setSearchResults(nepalResults);
        setMapLocationError(results.length > 0 && nepalResults.length === 0);
      } catch (error) {
        if (error?.name === 'AbortError') return;
        console.warn('Could not search map locations:', error);
        setSearchFailed(true);
      } finally {
        if (searchAbortRef.current === controller) {
          searchAbortRef.current = null;
          setSearchLoading(false);
        }
      }
    },
    [lang, searchText]
  );

  useEffect(() => {
    if (!mapReady || !focusLocation) return;
    const map = mapRef.current;
    if (!map) return;
    userAdjustedMapRef.current = true;
    map.easeTo({
      center: [focusLocation.lng, focusLocation.lat],
      zoom: Math.max(map.getZoom(), 14),
    });
  }, [focusLocation, mapReady]);

  useEffect(() => {
    if (!mapReady || locateTrigger <= 0) return;
    const map = mapRef.current;
    if (!map) return;
    userAdjustedMapRef.current = true;
    map.easeTo({
      center: [userLocation.lng, userLocation.lat],
      zoom: 14,
    });
  }, [locateTrigger, mapReady, userLocation]);

  useEffect(() => {
    if (!mapReady || !hasUserGps) return undefined;
    const Marker = maplibreRef.current?.Marker;
    const map = mapRef.current;
    if (!Marker || !map) return undefined;

    const marker = new Marker({ element: createUserMarker(), anchor: 'center' })
      .setLngLat([userLocation.lng, userLocation.lat])
      .addTo(map);
    return () => marker.remove();
  }, [hasUserGps, mapReady, userLocation]);

  useEffect(() => {
    if (!mapReady) return undefined;
    const Marker = maplibreRef.current?.Marker;
    const map = mapRef.current;
    if (!Marker || !map) return undefined;

    const markers = pandits.map((pandit) =>
      new Marker({
        element: createPanditMarker(
          pandit,
          pandit.uid === selectedPanditId,
          onSelectPandit
        ),
        anchor: 'bottom',
      })
        .setLngLat([pandit.lng, pandit.lat])
        .addTo(map)
    );
    return () => markers.forEach((marker) => marker.remove());
  }, [mapReady, onSelectPandit, pandits, selectedPanditId]);

  const toggleLocationPicking = () => {
    const next = !isPickingLocationRef.current;
    isPickingLocationRef.current = next;
    setIsPickingLocation(next);
  };

  const stopLocationPicking = () => {
    isPickingLocationRef.current = false;
    setIsPickingLocation(false);
  };

  return (
    <div
      className={`relative w-full h-full min-h-[420px] rounded-2xl overflow-hidden border-2 border-amber-300 bg-amber-50 ${
        isPickingLocation ? 'cursor-crosshair' : ''
      }`}
    >
      <div
        ref={mapContainerRef}
        className="absolute inset-0 min-h-[420px]"
        style={{ width: '100%', height: '100%' }}
        role="region"
        aria-label="Nepal map showing pandits with live GPS"
      />

      {mapError && (
        <div className="absolute inset-0 z-10 bg-amber-50/95 flex flex-col items-center justify-center p-6 text-center">
          <Compass className="w-10 h-10 text-red-700 mb-3" aria-hidden="true" />
          <p className="text-sm font-medium text-stone-900 mb-1">
            {t.mapLoadErrorTitle}
          </p>
          <p className="text-xs text-stone-600 max-w-sm">{t.mapLoadErrorDesc}</p>
        </div>
      )}

      <div className="absolute top-2.5 left-2.5 right-2.5 sm:top-3 sm:left-3 sm:right-3 z-20 flex flex-col gap-2 pointer-events-none">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 flex-1 min-w-0 max-w-md">
            <div className="bg-[#FFFDF7]/95 backdrop-blur-sm border border-amber-300 rounded-xl px-2.5 sm:px-3 py-2 shadow-sm flex items-center gap-1.5 text-xs text-stone-800 shrink-0 min-h-[40px]">
              <span className="font-mono font-bold text-red-800 tabular-nums">
                {pandits.length}
              </span>
              <span className="hidden sm:inline font-medium">
                {pandits.length === 1 ? t.panditLiveSingular : t.panditLivePlural}
              </span>
            </div>

            <form
              onSubmit={handleSearchSubmit}
              className="relative flex-1 min-w-0"
            >
              <input
                type="search"
                value={searchText}
                onChange={(event) => {
                  searchAbortRef.current?.abort();
                  searchAbortRef.current = null;
                  setSearchText(event.target.value);
                  setSearchResults([]);
                  setSearchLoading(false);
                  setSearchFailed(false);
                  setSearchRateLimited(false);
                  setMapLocationError(false);
                }}
                placeholder={t.searchCityPlaceholder}
                aria-label={t.searchCityPlaceholder}
                className="w-full pl-3 pr-10 py-2 bg-[#FFFDF7]/95 backdrop-blur-sm border border-amber-300 rounded-xl shadow-sm text-xs text-stone-900 placeholder:text-stone-500 focus:outline-none focus:border-red-800 min-h-[40px]"
              />
              <button
                type="submit"
                disabled={searchLoading || searchText.trim().length < 2}
                aria-label={t.searchPlace}
                className="absolute right-1 top-1/2 -translate-y-1/2 w-8 h-8 inline-flex items-center justify-center rounded-lg text-red-800 hover:bg-amber-100 disabled:opacity-50"
              >
                {searchLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Search className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
              {(searchResults.length > 0 || searchFailed || searchRateLimited) && (
                <ul className="absolute left-0 right-0 top-full mt-1 bg-white border border-amber-300 rounded-xl shadow-lg overflow-hidden z-30 divide-y divide-amber-100">
                  {(searchFailed || searchRateLimited) && (
                    <li className="px-3 py-2.5 text-xs text-red-800">
                      {searchRateLimited ? t.mapSearchRateLimit : t.mapSearchError}
                    </li>
                  )}
                  {searchResults.map((place, index) => (
                    <li key={`${place.lat}-${place.lon}-${index}`}>
                      <button
                        type="button"
                        onClick={() => handleSelectPlace(place)}
                        className="w-full text-left px-3 py-2.5 text-xs text-stone-800 hover:bg-amber-50 transition-colors"
                      >
                        {place.display_name}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </form>
          </div>

          <div className="pointer-events-auto flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleLocationPicking}
              className={`inline-flex items-center gap-1.5 border rounded-xl px-3 py-2 shadow-sm text-xs font-semibold transition-colors min-h-[40px] whitespace-nowrap ${
                isPickingLocation
                  ? 'bg-red-800 border-red-900 text-amber-50'
                  : 'bg-[#FFFDF7]/95 backdrop-blur-sm border-amber-300 text-red-900 hover:bg-amber-50'
              }`}
              title={t.tapMapBanner}
            >
              <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isPickingLocation ? t.tapMap : t.setOnMap}</span>
            </button>

            <button
              type="button"
              disabled={locatingGps}
              onClick={onRequestUserGps}
              className="inline-flex items-center gap-1.5 bg-amber-400 hover:bg-amber-500 border border-amber-500 rounded-xl px-3 py-2 shadow-sm text-xs font-bold text-red-950 disabled:opacity-70 transition-colors min-h-[40px] whitespace-nowrap"
              title={t.myLocation}
            >
              {locatingGps ? (
                <Loader2 className="w-4 h-4 text-red-900 animate-spin" aria-hidden="true" />
              ) : (
                <LocateFixed className="w-4 h-4 text-red-900" aria-hidden="true" />
              )}
              <span>{locatingGps ? t.locating : t.myLocation}</span>
            </button>
          </div>
        </div>

        {isPickingLocation && (
          <div className="pointer-events-auto self-center bg-red-900 text-amber-50 text-xs px-4 py-2 rounded-xl shadow-md flex items-center gap-2 border border-amber-400">
            <span>{t.tapMapBanner}</span>
            <button
              type="button"
              onClick={stopLocationPicking}
              className="underline font-semibold text-amber-300 ml-1"
            >
              {t.cancel}
            </button>
          </div>
        )}

        {gpsError && !isPickingLocation && (
          <div className="pointer-events-auto bg-amber-100/95 backdrop-blur-sm border border-amber-400 text-red-950 text-xs px-3.5 py-2.5 rounded-xl shadow-sm flex items-start justify-between gap-3">
            <span>{gpsError}</span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  onDismissGpsError();
                  isPickingLocationRef.current = true;
                  setIsPickingLocation(true);
                }}
                className="font-bold text-red-800 underline whitespace-nowrap"
              >
                {t.setOnMap}
              </button>
              <button
                type="button"
                onClick={onDismissGpsError}
                aria-label={t.dismiss}
                className="text-red-900 hover:text-red-950 p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
        {mapLocationError && (
          <div
            role="status"
            className="pointer-events-auto self-center bg-amber-100/95 backdrop-blur-sm border border-amber-400 text-red-950 text-xs px-3.5 py-2.5 rounded-xl shadow-sm"
          >
            {t.mapOutsideNepal}
          </div>
        )}
      </div>
    </div>
  );
}
