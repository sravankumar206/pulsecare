import React, { useState } from 'react';
import { MapPin, Phone, Share2, Siren, X } from 'lucide-react';
import { useHealth } from '../../context/HealthContext';
import { apiFetch } from '../../lib/apiClient';

const FIRST_AID_GUIDES = [
  {
    title: 'Chest Pain / Suspected Cardiac Event',
    steps: [
      'Call emergency services (112 / 911 / 108) immediately.',
      'Have the person sit upright and stay calm; loosen tight clothing.',
      'If conscious and not allergic, chew 1 regular aspirin (325 mg) while waiting if advised by emergency dispatch.',
      'Prepare to start hands-only CPR if unresponsive and not breathing normally.',
    ],
  },
  {
    title: 'Choking (Conscious Adult/Child)',
    steps: [
      'Ask "Are you choking?" — if unable to speak or cough forcefully, act immediately.',
      'Deliver 5 firm back blows between the shoulder blades with the heel of your hand.',
      'Follow with 5 abdominal thrusts (Heimlich maneuver) just above the navel.',
      'Alternate 5 back blows and 5 thrusts until object clears or emergency help arrives.',
    ],
  },
  {
    title: 'Severe Bleeding / Trauma',
    steps: [
      'Apply firm, direct continuous pressure on the wound using a clean cloth or sterile gauze.',
      'Do not remove soaked dressings — stack fresh gauze on top and keep pressing.',
      'Keep the person warm and lying flat while awaiting ambulance arrival.',
    ],
  },
];

export const EmergencyModal: React.FC<{ open: boolean; onClose: () => void }> = ({
  open,
  onClose,
}) => {
  const { activeProfile, language } = useHealth();
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locationMsg, setLocationMsg] = useState<string>('');
  const [hospitals, setHospitals] = useState<{
    summary: string;
    places: Array<{ title: string; uri: string }>;
  } | null>(null);
  const [loadingHospitals, setLoadingHospitals] = useState(false);

  if (!open) return null;

  const locateAndFindHospitals = () => {
    setLoadingHospitals(true);
    const runLookup = async (lat?: number, lng?: number) => {
      try {
        const res = await apiFetch('/api/ai/nearby-care', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            lat,
            lng,
            query: 'nearest 24-hour emergency hospitals and trauma centers',
            language,
          }),
        });
        const data = await res.json();
        if (res.ok) setHospitals(data);
      } finally {
        setLoadingHospitals(false);
      }
    };

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const c = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setCoords(c);
          setLocationMsg(`Live GPS: ${c.lat.toFixed(5)}, ${c.lng.toFixed(5)}`);
          void runLookup(c.lat, c.lng);
        },
        () => {
          setLocationMsg('Location permission unavailable — searching general hospitals.');
          void runLookup();
        }
      );
    } else {
      void runLookup();
    }
  };

  const shareLiveLocation = async () => {
    const mapUrl = coords
      ? `https://maps.google.com/?q=${coords.lat},${coords.lng}`
      : 'https://maps.google.com/?q=hospital';
    const text = `EMERGENCY ALERT for ${activeProfile.name}: Need immediate medical assistance. Location: ${mapUrl}`;
    if (navigator.share) {
      await navigator.share({ title: 'PulseCare Emergency Location', text, url: mapUrl });
    } else if (navigator.clipboard) {
      await navigator.clipboard.writeText(text);
      setLocationMsg('Emergency coordinates copied to clipboard for sharing.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-rose-300 bg-white p-6 shadow-2xl dark:border-rose-900 dark:bg-slate-900 space-y-5">
        <div className="flex items-start justify-between gap-4 border-b border-rose-200 pb-4 dark:border-rose-900/60">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-600 text-white">
              <Siren className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-rose-700 dark:text-rose-400">
                AI Emergency Assistant — Active Alert
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Profile: {activeProfile.name} · Blood {activeProfile.bloodGroup} · Allergies: {activeProfile.allergies.join(', ') || 'None'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <a
            href={`tel:${activeProfile.emergencyContactPhone}`}
            className="flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-3 text-xs font-bold text-white hover:bg-rose-700"
          >
            <Phone className="h-4 w-4" />
            Call {activeProfile.emergencyContactName}
          </a>
          <button
            type="button"
            onClick={locateAndFindHospitals}
            className="flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-xs font-bold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
          >
            <MapPin className="h-4 w-4" />
            {loadingHospitals ? 'Locating Hospitals...' : 'Find Nearest Hospitals'}
          </button>
          <button
            type="button"
            onClick={shareLiveLocation}
            className="flex items-center justify-center gap-2 rounded-xl border border-slate-300 px-4 py-3 text-xs font-bold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <Share2 className="h-4 w-4" />
            Share Live Location
          </button>
        </div>

        {locationMsg && (
          <p className="rounded-lg bg-slate-100 px-3 py-2 font-mono text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-200">
            {locationMsg}
          </p>
        )}

        {hospitals && (
          <div className="rounded-xl border border-slate-200 p-4 text-xs dark:border-slate-800 space-y-2">
            <h3 className="font-bold text-slate-900 dark:text-white">Nearest Emergency Facilities</h3>
            <p className="whitespace-pre-line text-slate-600 dark:text-slate-300">{hospitals.summary}</p>
            {hospitals.places.length > 0 && (
              <ul className="space-y-1 pt-1">
                {hospitals.places.map((p, idx) => (
                  <li key={idx}>
                    <a
                      href={p.uri}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 font-semibold text-teal-700 hover:underline dark:text-teal-400"
                    >
                      <MapPin className="h-3.5 w-3.5" />
                      {p.title}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">Immediate First-Aid Instructions</h3>
          <div className="grid gap-3 md:grid-cols-3 text-xs">
            {FIRST_AID_GUIDES.map((g) => (
              <div key={g.title} className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
                <p className="font-bold text-slate-900 dark:text-white">{g.title}</p>
                <ol className="mt-2 space-y-1 text-slate-600 dark:text-slate-400">
                  {g.steps.map((s, idx) => (
                    <li key={idx}>{idx + 1}. {s}</li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
