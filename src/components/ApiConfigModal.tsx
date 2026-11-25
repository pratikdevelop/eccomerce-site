import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  ApiConfig,
  ApiHeaderType,
  ApiSourcePreset,
  DEFAULT_API_CONFIG,
  PRESET_ENDPOINTS,
  validateEndpointUrl,
} from '../utils/catalog';

interface ApiConfigModalProps {
  isOpen: boolean;
  config: ApiConfig;
  onClose: () => void;
  onApply: (nextConfig: ApiConfig) => void;
}

export const ApiConfigModal: React.FC<ApiConfigModalProps> = ({
  isOpen,
  config,
  onClose,
  onApply,
}) => {
  const [draft, setDraft] = useState<ApiConfig>(config);
  const [urlError, setUrlError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setDraft(config);
      setUrlError(null);
    }
  }, [isOpen, config]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  const handlePresetSelect = (preset: ApiSourcePreset) => {
    setUrlError(null);
    if (preset === 'dummyjson') {
      setDraft({ ...draft, preset, endpointUrl: PRESET_ENDPOINTS.dummyjson });
    } else if (preset === 'fakestore') {
      setDraft({ ...draft, preset, endpointUrl: PRESET_ENDPOINTS.fakestore });
    } else {
      setDraft({ ...draft, preset: 'custom' });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validationErr = validateEndpointUrl(draft.endpointUrl);
    if (validationErr) {
      setUrlError(validationErr);
      return;
    }
    onApply({
      ...draft,
      endpointUrl: draft.endpointUrl.trim(),
      apiKey: draft.apiKey.trim(),
    });
    onClose();
  };

  const handleReset = () => {
    setDraft(DEFAULT_API_CONFIG);
    setUrlError(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#141413]/50 backdrop-blur-xs"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="api-config-title"
        className="w-full max-w-lg bg-white border border-[#E6E2D8] rounded-xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 border-b border-[#E6E2D8] flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-wider text-[#57534E] mb-0.5">
              Catalog Feed
            </p>
            <h2 id="api-config-title" className="font-display text-xl font-medium text-[#141413]">
              REST API Configuration
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close API configuration"
            className="w-9 h-9 rounded-lg border border-[#E6E2D8] flex items-center justify-center text-[#141413] hover:bg-[#F2EFE9] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div>
            <span className="block text-xs font-medium text-[#141413] mb-2">
              Source Preset
            </span>
            <div className="grid grid-cols-3 gap-2 p-1 bg-[#F2EFE9] rounded-lg">
              {(
                [
                  { id: 'dummyjson', label: 'DummyJSON' },
                  { id: 'fakestore', label: 'FakeStoreAPI' },
                  { id: 'custom', label: 'Custom API' },
                ] as const
              ).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => handlePresetSelect(option.id)}
                  className={`px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    draft.preset === option.id
                      ? 'bg-white text-[#141413] shadow-xs'
                      : 'text-[#57534E] hover:text-[#141413]'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="api-endpoint-url" className="block text-xs font-medium text-[#141413] mb-1.5">
              Endpoint URL
            </label>
            <input
              id="api-endpoint-url"
              type="url"
              value={draft.endpointUrl}
              onChange={(e) => {
                setDraft({
                  ...draft,
                  preset:
                    e.target.value === PRESET_ENDPOINTS.dummyjson
                      ? 'dummyjson'
                      : e.target.value === PRESET_ENDPOINTS.fakestore
                      ? 'fakestore'
                      : 'custom',
                  endpointUrl: e.target.value,
                });
                setUrlError(null);
              }}
              placeholder="https://api.yourdomain.com/v1/products"
              className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-sm font-mono text-[#141413] focus:outline-none focus:border-[#141413]"
            />
            {urlError && <p className="text-xs text-red-700 mt-1.5">{urlError}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="api-key-input" className="block text-xs font-medium text-[#141413] mb-1.5">
                API Key (Optional)
              </label>
              <input
                id="api-key-input"
                type="password"
                value={draft.apiKey}
                onChange={(e) => setDraft({ ...draft, apiKey: e.target.value })}
                placeholder="sk_live_..."
                className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
              />
            </div>

            <div>
              <label htmlFor="api-header-type" className="block text-xs font-medium text-[#141413] mb-1.5">
                Auth Header Mode
              </label>
              <select
                id="api-header-type"
                value={draft.headerType}
                onChange={(e) =>
                  setDraft({ ...draft, headerType: e.target.value as ApiHeaderType })
                }
                className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
              >
                <option value="bearer">Authorization: Bearer</option>
                <option value="x-api-key">X-API-Key Header</option>
                <option value="query">Query (?apiKey=...)</option>
              </select>
            </div>
          </div>

          <p className="text-xs text-[#57534E] leading-relaxed">
            Accepts JSON arrays or objects with <code className="font-mono">products</code>,{' '}
            <code className="font-mono">data</code>, or <code className="font-mono">items</code>{' '}
            keys. API keys remain in browser memory only and are never persisted to Firestore.
          </p>

          <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#E6E2D8]">
            <button
              type="button"
              onClick={handleReset}
              className="px-4 py-2 text-xs font-medium text-[#57534E] hover:text-[#141413] cursor-pointer"
            >
              Reset Default
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 border border-[#E6E2D8] rounded-lg text-sm font-medium text-[#141413] hover:bg-[#F2EFE9] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 bg-[#141413] text-white rounded-lg text-sm font-medium hover:bg-[#292926] cursor-pointer"
              >
                Apply & Fetch
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
