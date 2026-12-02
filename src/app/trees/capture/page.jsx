'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Camera,
  MapPin,
  Plus,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  CloudUpload,
  Save,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import StatusPill from '@/components/StatusPill';
import SpeciesBadge from '@/components/SpeciesBadge';
import { useAuth } from '@/components/AuthContext';
import { useLang } from '@/i18n/LanguageContext';
import { processFieldPhoto } from '@/lib/imageUtils';
import { calculateSelectionScore } from '@/lib/scoring';
import {
  cacheReferenceData,
  enqueueOfflineRecord,
  getCachedReferenceData,
} from '@/lib/offlineQueue';
import { DEFAULT_THRESHOLDS } from '@/lib/constants';

export default function CaptureTreePage() {
  const { user, thresholds } = useAuth();
  const { t } = useLang();
  const router = useRouter();

  const cfg = thresholds || DEFAULT_THRESHOLDS;

  const [speciesList, setSpeciesList] = useState([]);
  const [speciesSearch, setSpeciesSearch] = useState('');
  const [selectedSpeciesId, setSelectedSpeciesId] = useState('');

  const [gps, setGps] = useState({ lat: '', lng: '', accuracyM: null });
  const [gpsLoading, setGpsLoading] = useState(false);

  const [photos, setPhotos] = useState([]); // { dataUrl, url, publicId, exifMeta, capturedAt }
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [locationMeta, setLocationMeta] = useState({
    declaredRange: '',
    declaredBeat: '',
    compartment: '',
    physicalTagNo: '',
    locality: '',
  });

  const [measurements, setMeasurements] = useState({
    heightM: '',
    gbhCm: '',
    clearBoleM: '',
    approxAgeYrs: '',
  });

  const [comparisonTrees, setComparisonTrees] = useState([
    { heightM: '', gbhCm: '', distanceM: '20' },
    { heightM: '', gbhCm: '', distanceM: '30' },
    { heightM: '', gbhCm: '', distanceM: '40' },
  ]);

  const [ratings, setRatings] = useState({
    stemStraightness: 2,
    branchingCrown: 2,
    health: 2,
    seedBearing: 2,
  });

  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user?.jurisdiction) {
      setLocationMeta((prev) => ({
        ...prev,
        declaredRange: prev.declaredRange || user.jurisdiction.range || '',
        declaredBeat: prev.declaredBeat || user.jurisdiction.beat || '',
      }));
    }
  }, [user]);

  useEffect(() => {
    fetch('/api/species')
      .then((r) => r.json())
      .then((d) => {
        if (d.species) {
          setSpeciesList(d.species);
          cacheReferenceData('species_master', d.species).catch(() => {});
        }
      })
      .catch(async () => {
        const cached = await getCachedReferenceData('species_master');
        if (cached) setSpeciesList(cached);
      });
  }, []);

  const filteredSpecies = useMemo(() => {
    const q = speciesSearch.trim().toLowerCase();
    if (!q) return speciesList;
    return speciesList.filter(
      (s) =>
        s.englishName.toLowerCase().includes(q) ||
        s.botanicalName.toLowerCase().includes(q) ||
        s.marathiName.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q)
    );
  }, [speciesList, speciesSearch]);

  const selectedSpecies = speciesList.find((s) => s._id === selectedSpeciesId);

  const liveScore = useMemo(() => {
    if (!measurements.heightM || !measurements.gbhCm) return null;
    return calculateSelectionScore({
      measurements: {
        heightM: Number(measurements.heightM),
        gbhCm: Number(measurements.gbhCm),
        clearBoleM: Number(measurements.clearBoleM || 0),
      },
      comparisonTrees: comparisonTrees.map((c) => ({
        heightM: Number(c.heightM || 0),
        gbhCm: Number(c.gbhCm || 0),
        distanceM: Number(c.distanceM || 0),
      })),
      ratings,
      thresholds: cfg,
    });
  }, [measurements, comparisonTrees, ratings, cfg]);

  const captureDeviceGps = () => {
    setError('');
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by this browser.');
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGps({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          accuracyM: Math.round(pos.coords.accuracy),
        });
        setGpsLoading(false);
      },
      (err) => {
        setError(`GPS error: ${err.message}. You may enter coordinates manually for testing.`);
        setGpsLoading(false);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  };

  const handlePhotoChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploadingPhoto(true);
    try {
      const processed = await processFieldPhoto(file);
      // If GPS isn't set yet and EXIF has GPS, prefill it
      if ((!gps.lat || !gps.lng) && processed.exifMeta.lat && processed.exifMeta.lng) {
        setGps((prev) => ({
          ...prev,
          lat: processed.exifMeta.lat,
          lng: processed.exifMeta.lng,
        }));
      }

      // Upload to Cloudinary right away if online, else keep dataUrl for offline queue
      if (navigator.onLine) {
        const res = await fetch('/api/upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ imageDataUrl: processed.dataUrl }),
        });
        const data = await res.json();
        if (res.ok) {
          setPhotos((prev) => [
            ...prev,
            {
              url: data.url,
              publicId: data.publicId,
              exifMeta: processed.exifMeta,
              capturedAt: processed.capturedAt,
            },
          ]);
        } else {
          // Keep compressed dataUrl so submit can retry or queue offline
          setPhotos((prev) => [...prev, processed]);
          setError(data.error || 'Cloudinary upload pending; photo kept locally.');
        }
      } else {
        setPhotos((prev) => [...prev, processed]);
      }
    } catch (err) {
      setError(err.message || 'Failed to process photo.');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const updateComparison = (idx, field, val) => {
    setComparisonTrees((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: val } : item))
    );
  };

  const buildPayload = () => ({
    speciesId: selectedSpeciesId,
    deviceGps: {
      lat: Number(gps.lat),
      lng: Number(gps.lng),
      accuracyM: gps.accuracyM ? Number(gps.accuracyM) : null,
    },
    ...locationMeta,
    measurements: {
      heightM: Number(measurements.heightM),
      gbhCm: Number(measurements.gbhCm),
      clearBoleM: Number(measurements.clearBoleM || 0),
      approxAgeYrs: measurements.approxAgeYrs ? Number(measurements.approxAgeYrs) : null,
    },
    comparisonTrees: comparisonTrees
      .filter((c) => c.heightM && c.gbhCm)
      .map((c) => ({
        heightM: Number(c.heightM),
        gbhCm: Number(c.gbhCm),
        distanceM: Number(c.distanceM || 0),
      })),
    ratings,
    photos,
  });

  const handleSaveOffline = async () => {
    setError('');
    setSuccessMsg('');
    const payload = buildPayload();
    if (!payload.speciesId || !payload.photos.length) {
      setError('Select a species and capture at least one photo before queuing offline.');
      return;
    }
    const item = await enqueueOfflineRecord('TREE', payload);
    setSuccessMsg(`Saved offline to IndexedDB queue (${item.localId}). Sync when online.`);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    const payload = buildPayload();
    if (!payload.speciesId) return setError('Please select a species.');
    if (!payload.photos.length) return setError('At least one photo is required.');
    if (Number.isNaN(payload.deviceGps.lat) || Number.isNaN(payload.deviceGps.lng)) {
      return setError('Valid GPS coordinates are required.');
    }
    if (payload.comparisonTrees.length < (cfg.minComparisonTrees || 3)) {
      return setError(`At least ${cfg.minComparisonTrees || 3} comparison trees are required.`);
    }

    if (!navigator.onLine) {
      await handleSaveOffline();
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/trees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Submission failed.');
        return;
      }
      router.push(`/trees/${data.tree._id}`);
    } catch {
      await handleSaveOffline();
    } finally {
      setSubmitting(false);
    }
  };

  const accuracyWarn =
    gps.accuracyM !== null && gps.accuracyM > (cfg.gpsAccuracyWarningM || 20);

  return (
    <AppShell>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t.nav.captureTree}</h1>
          <p className="text-sm text-slate-500">
            Capture GPS, compressed field photo with EXIF, measurements, and comparison trees.
          </p>
        </div>
        <button type="button" onClick={handleSaveOffline} className="btn-secondary">
          <Save className="h-4 w-4" /> Save Offline Draft
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {successMsg && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          {/* 1. Photo & GPS */}
          <div className="card space-y-4">
            <h2 className="text-base font-bold text-slate-900">1. Photo & GPS Location</h2>

            <div className="flex flex-wrap items-center gap-3">
              <label className="btn-primary cursor-pointer">
                <Camera className="h-4 w-4" />
                {uploadingPhoto ? 'Processing...' : 'Capture / Upload Tree Photo'}
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handlePhotoChange}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                onClick={captureDeviceGps}
                disabled={gpsLoading}
                className="btn-secondary"
              >
                <MapPin className="h-4 w-4 text-forest-700" />
                {gpsLoading ? 'Reading GPS...' : 'Capture Device GPS'}
              </button>
            </div>

            {photos.length > 0 && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {photos.map((p, i) => (
                  <div key={i} className="relative overflow-hidden rounded-xl border border-slate-200">
                    <img
                      src={p.url || p.dataUrl}
                      alt={`Tree photo ${i + 1}`}
                      className="h-32 w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setPhotos((prev) => prev.filter((_, idx) => idx !== i))}
                      className="absolute right-1.5 top-1.5 rounded-lg bg-white/90 p-1.5 text-red-600 shadow"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                    {p.exifMeta?.lat && (
                      <div className="bg-slate-900/75 px-2 py-0.5 text-[10px] text-white">
                        EXIF: {p.exifMeta.lat}, {p.exifMeta.lng}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="label-text">Latitude</label>
                <input
                  type="number"
                  step="any"
                  required
                  value={gps.lat}
                  onChange={(e) => setGps({ ...gps, lat: e.target.value })}
                  placeholder="19.4420"
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Longitude</label>
                <input
                  type="number"
                  step="any"
                  required
                  value={gps.lng}
                  onChange={(e) => setGps({ ...gps, lng: e.target.value })}
                  placeholder="80.0320"
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">GPS Accuracy (m)</label>
                <input
                  type="number"
                  value={gps.accuracyM ?? ''}
                  onChange={(e) =>
                    setGps({ ...gps, accuracyM: e.target.value ? Number(e.target.value) : null })
                  }
                  placeholder="e.g. 8"
                  className="input-field"
                />
              </div>
            </div>

            {accuracyWarn && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-900">
                <span>
                  GPS accuracy ({gps.accuracyM} m) exceeds threshold ({cfg.gpsAccuracyWarningM} m).
                  Retry in open canopy if possible.
                </span>
                <button type="button" onClick={captureDeviceGps} className="font-bold underline">
                  Retry GPS
                </button>
              </div>
            )}
          </div>

          {/* 2. Species & Compartment */}
          <div className="card space-y-4">
            <h2 className="text-base font-bold text-slate-900">2. Species & Location Details</h2>

            <div>
              <label className="label-text">Search Species (English / मराठी / Botanical)</label>
              <input
                type="text"
                value={speciesSearch}
                onChange={(e) => setSpeciesSearch(e.target.value)}
                placeholder="Type e.g. Teak, साग, Tectona..."
                className="input-field mb-2"
              />
              <select
                required
                value={selectedSpeciesId}
                onChange={(e) => setSelectedSpeciesId(e.target.value)}
                className="input-field"
              >
                <option value="">Select Species ({filteredSpecies.length} matching)</option>
                {filteredSpecies.map((sp) => (
                  <option key={sp._id} value={sp._id}>
                    {sp.englishName} / {sp.marathiName} — {sp.botanicalName} ({sp.code})
                  </option>
                ))}
              </select>
              {selectedSpecies && (
                <div className="mt-2 rounded-xl bg-forest-50 p-2.5">
                  <SpeciesBadge species={selectedSpecies} />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="label-text">Range (declared)</label>
                <input
                  type="text"
                  value={locationMeta.declaredRange}
                  onChange={(e) =>
                    setLocationMeta({ ...locationMeta, declaredRange: e.target.value })
                  }
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Beat (declared)</label>
                <input
                  type="text"
                  value={locationMeta.declaredBeat}
                  onChange={(e) =>
                    setLocationMeta({ ...locationMeta, declaredBeat: e.target.value })
                  }
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Compartment No.</label>
                <input
                  type="text"
                  value={locationMeta.compartment}
                  onChange={(e) =>
                    setLocationMeta({ ...locationMeta, compartment: e.target.value })
                  }
                  placeholder="e.g. C-114"
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Physical Tag No.</label>
                <input
                  type="text"
                  value={locationMeta.physicalTagNo}
                  onChange={(e) =>
                    setLocationMeta({ ...locationMeta, physicalTagNo: e.target.value })
                  }
                  placeholder="e.g. ALP-PT-012"
                  className="input-field"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="label-text">Locality / Landmark</label>
                <input
                  type="text"
                  value={locationMeta.locality}
                  onChange={(e) =>
                    setLocationMeta({ ...locationMeta, locality: e.target.value })
                  }
                  placeholder="e.g. Near Forest Rest House Nala"
                  className="input-field"
                />
              </div>
            </div>
          </div>

          {/* 3. Measurements & Ratings */}
          <div className="card space-y-4">
            <h2 className="text-base font-bold text-slate-900">
              3. Candidate Tree Measurements & Quality Ratings
            </h2>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <label className="label-text">Height (m)</label>
                <input
                  type="number"
                  step="0.1"
                  required
                  value={measurements.heightM}
                  onChange={(e) =>
                    setMeasurements({ ...measurements, heightM: e.target.value })
                  }
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">GBH (cm)</label>
                <input
                  type="number"
                  step="1"
                  required
                  value={measurements.gbhCm}
                  onChange={(e) =>
                    setMeasurements({ ...measurements, gbhCm: e.target.value })
                  }
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Clear Bole (m)</label>
                <input
                  type="number"
                  step="0.1"
                  required
                  value={measurements.clearBoleM}
                  onChange={(e) =>
                    setMeasurements({ ...measurements, clearBoleM: e.target.value })
                  }
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Approx. Age (yrs)</label>
                <input
                  type="number"
                  value={measurements.approxAgeYrs}
                  onChange={(e) =>
                    setMeasurements({ ...measurements, approxAgeYrs: e.target.value })
                  }
                  className="input-field"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[
                { key: 'stemStraightness', label: 'Stem Straightness (max 15)' },
                { key: 'branchingCrown', label: 'Branching & Crown Form (max 15)' },
                { key: 'health', label: 'Tree Health & Vigor (max 10)' },
                { key: 'seedBearing', label: 'Seed Bearing Capacity (max 10)' },
              ].map((r) => (
                <div key={r.key} className="rounded-xl border border-slate-200 p-3">
                  <div className="mb-2 text-xs font-semibold text-slate-700">{r.label}</div>
                  <div className="flex gap-2">
                    {[
                      { v: 0, lbl: '0 • Poor' },
                      { v: 1, lbl: '1 • Moderate' },
                      { v: 2, lbl: '2 • Superior' },
                    ].map((opt) => (
                      <button
                        key={opt.v}
                        type="button"
                        onClick={() => setRatings({ ...ratings, [r.key]: opt.v })}
                        className={`min-h-[40px] flex-1 rounded-lg border px-2 text-xs font-semibold transition ${
                          ratings[r.key] === opt.v
                            ? 'border-forest-700 bg-forest-700 text-white'
                            : 'border-slate-200 bg-slate-50 text-slate-700'
                        }`}
                      >
                        {opt.lbl}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 4. Comparison Trees */}
          <div className="card space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  4. Comparison Trees (within {cfg.comparisonRadiusM || 50} m radius)
                </h2>
                <p className="text-xs text-slate-500">
                  Minimum {cfg.minComparisonTrees || 3}, up to 5 nearby same-species trees.
                </p>
              </div>
              {comparisonTrees.length < 5 && (
                <button
                  type="button"
                  onClick={() =>
                    setComparisonTrees([
                      ...comparisonTrees,
                      { heightM: '', gbhCm: '', distanceM: '35' },
                    ])
                  }
                  className="btn-secondary"
                >
                  <Plus className="h-4 w-4" /> Add
                </button>
              )}
            </div>

            <div className="space-y-2">
              {comparisonTrees.map((ct, idx) => (
                <div key={idx} className="grid grid-cols-4 items-center gap-2">
                  <input
                    type="number"
                    step="0.1"
                    required
                    placeholder={`Tree ${idx + 1} Ht (m)`}
                    value={ct.heightM}
                    onChange={(e) => updateComparison(idx, 'heightM', e.target.value)}
                    className="input-field"
                  />
                  <input
                    type="number"
                    step="1"
                    required
                    placeholder="GBH (cm)"
                    value={ct.gbhCm}
                    onChange={(e) => updateComparison(idx, 'gbhCm', e.target.value)}
                    className="input-field"
                  />
                  <input
                    type="number"
                    placeholder="Dist (m)"
                    value={ct.distanceM}
                    onChange={(e) => updateComparison(idx, 'distanceM', e.target.value)}
                    className="input-field"
                  />
                  {comparisonTrees.length > (cfg.minComparisonTrees || 3) ? (
                    <button
                      type="button"
                      onClick={() =>
                        setComparisonTrees((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="btn-secondary text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  ) : (
                    <span className="text-xs text-slate-400">Required</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Sticky Live Score Card */}
        <div className="space-y-4">
          <div className="card sticky top-20 space-y-4">
            <h2 className="text-base font-bold text-slate-900">Live Selection Score (100 pts)</h2>
            {liveScore ? (
              <>
                <div className="flex items-center justify-between rounded-2xl bg-forest-50 p-4">
                  <div>
                    <div className="text-xs font-semibold uppercase text-forest-700">Total Score</div>
                    <div className="text-3xl font-extrabold text-forest-900">
                      {liveScore.total} <span className="text-base font-normal">/ 100</span>
                    </div>
                  </div>
                  <StatusPill value={liveScore.verdict} type="verdict" />
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span>Height Superiority (20)</span>
                    <b>{liveScore.breakdown.heightSuperiority}</b>
                  </div>
                  <div className="flex justify-between">
                    <span>GBH Superiority (20)</span>
                    <b>{liveScore.breakdown.gbhSuperiority}</b>
                  </div>
                  <div className="flex justify-between">
                    <span>Clear Bole Ratio (10)</span>
                    <b>{liveScore.breakdown.clearBoleRatio}</b>
                  </div>
                  <div className="flex justify-between">
                    <span>Stem Straightness (15)</span>
                    <b>{liveScore.breakdown.stemStraightness}</b>
                  </div>
                  <div className="flex justify-between">
                    <span>Branching & Crown (15)</span>
                    <b>{liveScore.breakdown.branchingCrown}</b>
                  </div>
                  <div className="flex justify-between">
                    <span>Health (10)</span>
                    <b>{liveScore.breakdown.health}</b>
                  </div>
                  <div className="flex justify-between">
                    <span>Seed Bearing (10)</span>
                    <b>{liveScore.breakdown.seedBearing}</b>
                  </div>
                </div>
              </>
            ) : (
              <p className="text-sm text-slate-500">
                Enter candidate measurements and comparison trees to preview Selection Score live.
              </p>
            )}

            <button type="submit" disabled={submitting} className="btn-primary w-full">
              <CloudUpload className="h-4 w-4" />
              {submitting ? 'Submitting...' : 'Submit Candidate Tree'}
            </button>
          </div>
        </div>
      </form>
    </AppShell>
  );
}
