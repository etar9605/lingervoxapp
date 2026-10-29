import React, { useState, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../../context/AppContext';
import { LifeProfile, LifeRelationship, LifeLinkedItem } from '../../types';
import {
  X,
  Check,
  Upload,
  Star,
  Trash2,
  Image as ImageIcon,
  Link,
  Loader2,
  ChevronDown,
  Plus,
  BookOpen,
  FileText,
  Sparkles,
  Search,
} from 'lucide-react';
import { processImageFile } from '../../services/imageUtils';
import { AstralDivider } from '../layout/AstralDivider';
import { analyzeCharacterLinks } from './timelineUtils';
import { recordCatalog } from '../../data/recordCatalog';

interface LifeEditorModalProps {
  life: LifeProfile;
  onClose: () => void;
}

export const LifeEditorModal: React.FC<LifeEditorModalProps> = ({ life, onClose }) => {
  const {
    strings,
    updateLife,
    worldUpdates,
    scriptDraft,
    confirmScriptLink,
    removeScriptLink,
    showToast,
  } = useApp();

  const [name, setName] = useState(life.name);
  const [age, setAge] = useState(life.age);
  const [occupation, setOccupation] = useState(life.occupation);
  const [faction, setFaction] = useState(life.faction);
  const [faith, setFaith] = useState(life.faith || '');
  const [gender, setGender] = useState(life.gender);
  const [appearance, setAppearance] = useState(life.appearance || '');
  const [belief, setBelief] = useState(life.belief);
  const [fear, setFear] = useState(life.fear);
  const [ideal, setIdeal] = useState(life.ideal);
  const [aspiration, setAspiration] = useState(life.aspiration);
  const [personality, setPersonality] = useState(life.personality);
  const [strength, setStrength] = useState(life.strength);
  const [weakness, setWeakness] = useState(life.weakness);
  const [likes, setLikes] = useState(life.likes);
  const [dislikes, setDislikes] = useState(life.dislikes);
  const [relationships, setRelationships] = useState<LifeRelationship[]>(
    life.relationships || []
  );
  const [linkedItems, setLinkedItems] = useState<LifeLinkedItem[]>(
    life.linkedItems || []
  );
  const [ignoredLinkIds, setIgnoredLinkIds] = useState<string[]>(
    life.ignoredLinkIds || []
  );

  // Collapsible multi-item sections (default collapsed)
  const [openSections, setOpenSections] = useState<{
    identity: boolean;
    appearance: boolean;
    forces: boolean;
    innerLife: boolean;
    traits: boolean;
    relationships: boolean;
    links: boolean;
  }>({
    identity: false,
    appearance: false,
    forces: false,
    innerLife: false,
    traits: false,
    relationships: false,
    links: false,
  });

  const toggleSection = (key: keyof typeof openSections) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Character Images & Starred Portrait
  const [images, setImages] = useState<string[]>(life.images || []);
  const [featuredImage, setFeaturedImage] = useState<string>(
    life.featuredImage || (life.images && life.images[0]) || ''
  );
  const [urlInput, setUrlInput] = useState<string>('');
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Analyze character links & suggestions live from current fields
  const { suggestions, confirmed } = useMemo(
    () =>
      analyzeCharacterLinks(
        {
          id: life.id,
          name,
          occupation,
          faction,
          faith,
          appearance,
          belief,
          fear,
          ideal,
          aspiration,
          personality,
          strength,
          weakness,
          likes,
          dislikes,
          relationships,
          events: life.events,
          linkedItems,
          ignoredLinkIds,
        },
        worldUpdates,
        scriptDraft,
        strings.t
      ),
    [
      life.id,
      life.events,
      name,
      occupation,
      faction,
      faith,
      appearance,
      belief,
      fear,
      ideal,
      aspiration,
      personality,
      strength,
      weakness,
      likes,
      dislikes,
      relationships,
      linkedItems,
      ignoredLinkIds,
      worldUpdates,
      scriptDraft,
      strings.t,
    ]
  );

  const [linkSearchQuery, setLinkSearchQuery] = useState('');

  const searchableLinkPool = useMemo(() => {
    const deletedIds = new Set(worldUpdates?.deletedRecordIds || []);
    const overlays = worldUpdates?.overlays || {};
    const items: LifeLinkedItem[] = [];

    for (const r of Object.values(recordCatalog)) {
      if (deletedIds.has(r.id)) continue;
      const ov = overlays[r.id];
      if (ov?.deleted) continue;
      items.push({
        targetId: r.id,
        label: ov?.title || r.title,
        subtitle: ov?.subtitle || r.subtitle || strings.t('Điển tịch', 'Record'),
        targetType: 'record',
      });
    }

    for (const [id, ov] of Object.entries(overlays)) {
      if (ov.deleted || deletedIds.has(id)) continue;
      if (!recordCatalog[id] && ov.title) {
        items.push({
          targetId: id,
          label: ov.title,
          subtitle: ov.subtitle || strings.t('Điển tịch', 'Record'),
          targetType: 'record',
        });
      }
    }

    if (scriptDraft && (scriptDraft.title || scriptDraft.body)) {
      items.push({
        targetId: 'script_draft',
        label: scriptDraft.title || strings.t('Bản thảo chính', 'Main Script Draft'),
        subtitle: strings.t('Bản thảo', 'Script Draft'),
        targetType: 'script',
      });
    }

    return items;
  }, [worldUpdates, scriptDraft, strings.t]);

  const filteredSearchableLinks = useMemo(() => {
    const q = linkSearchQuery.trim().toLowerCase();
    const unlinked = searchableLinkPool.filter(
      (item) => !confirmed.some((c) => c.targetId === item.targetId)
    );
    if (!q) return [];
    return unlinked
      .filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          (item.subtitle || '').toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [searchableLinkPool, confirmed, linkSearchQuery]);

  const handleAcceptSuggestion = (item: LifeLinkedItem) => {
    setLinkedItems((prev) => {
      if (prev.some((x) => x.targetId === item.targetId)) return prev;
      return [...prev, item];
    });
    setIgnoredLinkIds((prev) => prev.filter((id) => id !== item.targetId));
    if (item.targetType === 'script') {
      const charName = name.trim() || life.name || 'Nhân vật';
      confirmScriptLink(charName, {
        id: life.id,
        label: charName,
        type: 'life',
        subtitle: [gender, age ? `${age} tuổi` : '', occupation].filter(Boolean).join(' · '),
      });
    }
    showToast(
      strings.t(`Đã liên kết với “${item.label}”`, `Linked with “${item.label}”`)
    );
  };

  const handleIgnoreSuggestion = (targetId: string) => {
    setIgnoredLinkIds((prev) => (prev.includes(targetId) ? prev : [...prev, targetId]));
  };

  const handleRemoveConfirmedLink = (item: LifeLinkedItem) => {
    setLinkedItems((prev) => prev.filter((x) => x.targetId !== item.targetId));
    if (item.targetType === 'script') {
      const match = (scriptDraft?.confirmedLinks || []).find(
        (l) => l.target.id === life.id
      );
      if (match) {
        removeScriptLink(match.surfaceText);
      }
      setIgnoredLinkIds((prev) =>
        prev.includes('script_draft') ? prev : [...prev, 'script_draft']
      );
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploading(true);
    try {
      const newUrls: string[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (file.type.startsWith('image/')) {
          const dataUrl = await processImageFile(file);
          newUrls.push(dataUrl);
        }
      }

      if (newUrls.length > 0) {
        setImages((prev) => {
          const combined = [...prev, ...newUrls];
          if (!featuredImage) {
            setFeaturedImage(newUrls[0]);
          }
          return combined;
        });
        showToast(
          strings.t(`Đã tải lên ${newUrls.length} ảnh`, `Uploaded ${newUrls.length} photos`)
        );
      }
    } catch (err) {
      console.error(err);
      showToast(strings.t('Lỗi khi tải ảnh', 'Error uploading images'));
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleAddUrl = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    setImages((prev) => {
      const combined = [...prev, trimmed];
      if (!featuredImage) {
        setFeaturedImage(trimmed);
      }
      return combined;
    });
    setUrlInput('');
    showToast(strings.t('Đã thêm ảnh từ liên kết', 'Added image link'));
  };

  const handleRemoveImage = (imgToRemove: string) => {
    setImages((prev) => {
      const filtered = prev.filter((img) => img !== imgToRemove);
      if (featuredImage === imgToRemove) {
        setFeaturedImage(filtered[0] || '');
      }
      return filtered;
    });
  };

  const handleToggleStar = (img: string) => {
    if (featuredImage === img) {
      setFeaturedImage('');
    } else {
      setFeaturedImage(img);
    }
  };

  const handleAddRelationship = () => {
    setRelationships((prev) => [
      ...prev,
      {
        id: `rel_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: '',
        relation: '',
      },
    ]);
    setOpenSections((prev) => ({ ...prev, relationships: true }));
  };

  const handleUpdateRelationship = (
    id: string,
    field: 'name' | 'relation',
    value: string
  ) => {
    setRelationships((prev) =>
      prev.map((r) => (r.id === id ? { ...r, [field]: value } : r))
    );
  };

  const handleRemoveRelationship = (id: string) => {
    setRelationships((prev) => prev.filter((r) => r.id !== id));
  };

  const handleSave = () => {
    const currentFeatured = featuredImage || (images.length > 0 ? images[0] : '');
    const cleanedRelationships = relationships
      .map((r) => ({
        ...r,
        name: r.name.trim(),
        relation: r.relation.trim(),
      }))
      .filter((r) => r.name || r.relation);

    const updated: LifeProfile = {
      ...life,
      name: name.trim() || 'Nhân vật mới',
      age: age.trim(),
      occupation: occupation.trim(),
      faction: faction.trim(),
      faith: faith.trim(),
      gender: gender.trim(),
      appearance: appearance.trim(),
      belief: belief.trim(),
      fear: fear.trim(),
      ideal: ideal.trim(),
      aspiration: aspiration.trim(),
      personality: personality.trim(),
      strength: strength.trim(),
      weakness: weakness.trim(),
      likes: likes.trim(),
      dislikes: dislikes.trim(),
      relationships: cleanedRelationships,
      linkedItems: confirmed,
      ignoredLinkIds,
      images,
      featuredImage: currentFeatured,
    };
    updateLife(life.id, updated);
    showToast(strings.saved);
    onClose();
  };

  return createPortal(
    <div className="fixed inset-0 z-[9990] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
      <div className="w-full max-w-2xl max-h-[90vh] bg-[var(--color-paper-raised)] rounded-2xl border border-[var(--color-border)] shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-ink-muted)]">
            {strings.editLife}
          </span>
          <div className="flex items-center space-x-2">
            <button
              onClick={onClose}
              className="p-1 rounded-lg text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <button
              onClick={handleSave}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-[var(--color-astral)] text-white text-xs font-semibold hover:bg-[var(--color-astral-soft)] transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{strings.done}</span>
            </button>
          </div>
        </div>
        <AstralDivider verticalPadding="py-0" className="px-5" />

        {/* Form Body */}
        <div className="overflow-y-auto p-6 space-y-6">
          {/* Illustrations Section (Minh họa) */}
          <div className="p-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-paper)]/70">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center space-x-2">
                <ImageIcon className="w-4 h-4 text-[var(--color-astral)]" />
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-astral)]">
                  {strings.t('Minh họa', 'Illustrations')}
                </span>
              </div>
              <span className="text-xs text-[var(--color-ink-muted)]">
                {images.length} {strings.t('ảnh', 'photos')}
              </span>
            </div>

            {/* Upload buttons & URL input */}
            <div className="space-y-3 mb-4">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileUpload}
                  multiple
                  accept="image/*"
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={isUploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center space-x-2 px-3.5 py-2 rounded-lg bg-[var(--color-astral)] text-white text-xs font-semibold hover:bg-[var(--color-astral-soft)] transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isUploading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Upload className="w-4 h-4" />
                  )}
                  <span>
                    {isUploading
                      ? strings.t('Đang xử lý ảnh...', 'Processing...')
                      : strings.t('Tải ảnh lên', 'Upload photos')}
                  </span>
                </button>
              </div>

              {/* Paste URL */}
              <div className="flex items-center space-x-2">
                <div className="relative flex-1">
                  <Link className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-ink-muted)]" />
                  <input
                    type="url"
                    placeholder={strings.t(
                      'Hoặc dán liên kết ảnh từ web (https://...)',
                      'Or paste image link (https://...)'
                    )}
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddUrl();
                      }
                    }}
                    className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-[var(--color-border)] bg-[var(--color-paper-raised)] text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-astral)]"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddUrl}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[var(--color-paper-sunken)] border border-[var(--color-border)] text-[var(--color-ink)] hover:bg-[var(--color-hover-bg)] cursor-pointer"
                >
                  {strings.t('Thêm', 'Add')}
                </button>
              </div>
            </div>

            {/* Images Grid */}
            {images.filter((img) => img && img.trim()).length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 pt-2">
                {images
                  .filter((img) => img && img.trim())
                  .map((img, idx) => {
                    const cleanImg = img.trim();
                    const isFeatured = featuredImage === img || featuredImage === cleanImg;
                    return (
                      <div
                        key={idx}
                        className="group relative aspect-square flex items-center justify-center transition-all"
                      >
                        <img
                          src={cleanImg}
                          alt={`Life Photo ${idx + 1}`}
                          className="w-full h-full object-contain alpha-image-shadow"
                        />

                      {/* Featured Star Badge */}
                      {isFeatured && (
                        <div className="absolute top-1.5 left-1.5 bg-[#C2A97A] text-white text-[10px] font-bold px-1.5 py-0.5 rounded-md flex items-center space-x-1 shadow-sm">
                          <Star className="w-3 h-3 fill-white" />
                          <span>{strings.t('Chân dung', 'Portrait')}</span>
                        </div>
                      )}

                      {/* Action Overlay */}
                      <div className="absolute inset-0 rounded-xl bg-black/35 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center space-x-2 p-2">
                        <button
                          type="button"
                          onClick={() => handleToggleStar(img)}
                          title={
                            isFeatured
                              ? strings.t('Bỏ chân dung đại diện', 'Unset portrait')
                              : strings.t('Đặt làm chân dung đại diện', 'Set as starred portrait')
                          }
                          className={`p-2 rounded-lg cursor-pointer transition-colors ${
                            isFeatured
                              ? 'bg-[var(--color-star)] text-white'
                              : 'bg-black/60 text-white hover:bg-[var(--color-star)]'
                          }`}
                        >
                          <Star className={`w-4 h-4 ${isFeatured ? 'fill-current' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveImage(img)}
                          title={strings.t('Xóa ảnh này', 'Delete photo')}
                          className="p-2 rounded-lg bg-black/60 text-white hover:bg-red-600 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-5 text-center rounded-xl border border-dashed border-[var(--color-border)] text-xs text-[var(--color-ink-muted)]">
                {strings.t(
                  'Chưa có ảnh nào.',
                  'No photos yet.'
                )}
              </div>
            )}
          </div>

          {/* 1. Identity Section (Danh tính — Collapsible, default collapsed) */}
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-paper)]/50 overflow-hidden">
            <button
              type="button"
              onClick={() => toggleSection('identity')}
              className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-[var(--color-hover-tint)] transition-colors cursor-pointer"
            >
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-astral)]">
                {strings.identitySection}
              </span>
              <ChevronDown
                className={`w-4 h-4 text-[var(--color-ink-muted)] transition-transform duration-200 ${
                  openSections.identity ? 'rotate-180 text-[var(--color-astral)]' : ''
                }`}
              />
            </button>

            {openSections.identity && (
              <div className="px-4 pb-4 pt-3 space-y-3 border-t border-[var(--color-border)]">
                <div>
                  <label className="block text-xs font-semibold text-[var(--color-ink-secondary)] mb-1">
                    {strings.name}
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-paper-raised)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-astral)]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[var(--color-ink-secondary)] mb-1">
                      {strings.gender}
                    </label>
                    <input
                      type="text"
                      value={gender}
                      onChange={(e) => setGender(e.target.value)}
                      placeholder={strings.t('VD: Nữ, Nam...', 'e.g. Female, Male...')}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-paper-raised)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-astral)]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[var(--color-ink-secondary)] mb-1">
                      {strings.age}
                    </label>
                    <input
                      type="text"
                      value={age}
                      onChange={(e) => setAge(e.target.value)}
                      placeholder={strings.t('VD: 17', 'e.g. 17')}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-paper-raised)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-astral)]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[var(--color-ink-secondary)] mb-1">
                      {strings.occupation}
                    </label>
                    <input
                      type="text"
                      value={occupation}
                      onChange={(e) => setOccupation(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-paper-raised)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-astral)]"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 2. Appearance Section (Ngoại hình — Collapsible, default collapsed) */}
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-paper)]/50 overflow-hidden">
            <button
              type="button"
              onClick={() => toggleSection('appearance')}
              className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-[var(--color-hover-tint)] transition-colors cursor-pointer"
            >
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-astral)]">
                {strings.t('NGOẠI HÌNH', 'APPEARANCE')}
              </span>
              <ChevronDown
                className={`w-4 h-4 text-[var(--color-ink-muted)] transition-transform duration-200 ${
                  openSections.appearance ? 'rotate-180 text-[var(--color-astral)]' : ''
                }`}
              />
            </button>

            {openSections.appearance && (
              <div className="px-4 pb-4 pt-3 border-t border-[var(--color-border)]">
                <textarea
                  value={appearance}
                  onChange={(e) => setAppearance(e.target.value)}
                  rows={3}
                  placeholder={strings.t('Chưa có mô tả', 'No description yet')}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-paper-raised)] text-sm text-[var(--color-ink)] placeholder:italic placeholder:text-[var(--color-ink-muted)] focus:outline-none focus:border-[var(--color-astral)]"
                />
              </div>
            )}
          </div>

          {/* 3. Inner Life Section (Nội tâm — Collapsible, default collapsed) */}
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-paper)]/50 overflow-hidden">
            <button
              type="button"
              onClick={() => toggleSection('innerLife')}
              className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-[var(--color-hover-tint)] transition-colors cursor-pointer"
            >
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-astral)]">
                {strings.innerLifeSection}
              </span>
              <ChevronDown
                className={`w-4 h-4 text-[var(--color-ink-muted)] transition-transform duration-200 ${
                  openSections.innerLife ? 'rotate-180 text-[var(--color-astral)]' : ''
                }`}
              />
            </button>

            {openSections.innerLife && (
              <div className="px-4 pb-4 pt-3 space-y-3 border-t border-[var(--color-border)]">
                <div>
                  <label className="block text-xs font-semibold text-[var(--color-ink-secondary)] mb-1">
                    {strings.belief}
                  </label>
                  <textarea
                    value={belief}
                    onChange={(e) => setBelief(e.target.value)}
                    rows={2}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-paper-raised)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-astral)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--color-ink-secondary)] mb-1">
                    {strings.fear}
                  </label>
                  <textarea
                    value={fear}
                    onChange={(e) => setFear(e.target.value)}
                    rows={2}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-paper-raised)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-astral)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--color-ink-secondary)] mb-1">
                    {strings.ideal}
                  </label>
                  <textarea
                    value={ideal}
                    onChange={(e) => setIdeal(e.target.value)}
                    rows={2}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-paper-raised)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-astral)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--color-ink-secondary)] mb-1">
                    {strings.aspiration}
                  </label>
                  <textarea
                    value={aspiration}
                    onChange={(e) => setAspiration(e.target.value)}
                    rows={2}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-paper-raised)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-astral)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--color-ink-secondary)] mb-1">
                    {strings.personality}
                  </label>
                  <textarea
                    value={personality}
                    onChange={(e) => setPersonality(e.target.value)}
                    rows={3}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-paper-raised)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-astral)]"
                  />
                </div>
              </div>
            )}
          </div>

          {/* 4. Traits Section (Đặc điểm — Collapsible, default collapsed) */}
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-paper)]/50 overflow-hidden">
            <button
              type="button"
              onClick={() => toggleSection('traits')}
              className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-[var(--color-hover-tint)] transition-colors cursor-pointer"
            >
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-astral)]">
                {strings.traitsSection}
              </span>
              <ChevronDown
                className={`w-4 h-4 text-[var(--color-ink-muted)] transition-transform duration-200 ${
                  openSections.traits ? 'rotate-180 text-[var(--color-astral)]' : ''
                }`}
              />
            </button>

            {openSections.traits && (
              <div className="px-4 pb-4 pt-3 space-y-3 border-t border-[var(--color-border)]">
                <div>
                  <label className="block text-xs font-semibold text-[var(--color-ink-secondary)] mb-1">
                    {strings.strength}
                  </label>
                  <textarea
                    value={strength}
                    onChange={(e) => setStrength(e.target.value)}
                    rows={2}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-paper-raised)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-astral)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--color-ink-secondary)] mb-1">
                    {strings.weakness}
                  </label>
                  <textarea
                    value={weakness}
                    onChange={(e) => setWeakness(e.target.value)}
                    rows={2}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-paper-raised)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-astral)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--color-ink-secondary)] mb-1">
                    {strings.likes}
                  </label>
                  <input
                    type="text"
                    value={likes}
                    onChange={(e) => setLikes(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-paper-raised)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-astral)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--color-ink-secondary)] mb-1">
                    {strings.dislikes}
                  </label>
                  <input
                    type="text"
                    value={dislikes}
                    onChange={(e) => setDislikes(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-paper-raised)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-astral)]"
                  />
                </div>
              </div>
            )}
          </div>

          {/* 5. Forces & Faith Section (Thế lực — Phe phái & Tín ngưỡng — Collapsible, default collapsed) */}
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-paper)]/50 overflow-hidden">
            <button
              type="button"
              onClick={() => toggleSection('forces')}
              className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-[var(--color-hover-tint)] transition-colors cursor-pointer"
            >
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-astral)]">
                {strings.t('THẾ LỰC', 'FORCES & FAITH')}
              </span>
              <ChevronDown
                className={`w-4 h-4 text-[var(--color-ink-muted)] transition-transform duration-200 ${
                  openSections.forces ? 'rotate-180 text-[var(--color-astral)]' : ''
                }`}
              />
            </button>

            {openSections.forces && (
              <div className="px-4 pb-4 pt-3 space-y-3 border-t border-[var(--color-border)]">
                <div>
                  <label className="block text-xs font-semibold text-[var(--color-ink-secondary)] mb-1">
                    {strings.faction}
                  </label>
                  <input
                    type="text"
                    value={faction}
                    onChange={(e) => setFaction(e.target.value)}
                    placeholder={strings.t(
                      'VD: Hội Pháp Sư Tự Do, Hoàng gia Zerbrechens...',
                      'e.g. Free Mages Guild, Royal House of Zerbrechens...'
                    )}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-paper-raised)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-astral)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--color-ink-secondary)] mb-1">
                    {strings.t('Tín ngưỡng', 'Faith')}
                  </label>
                  <textarea
                    value={faith}
                    onChange={(e) => setFaith(e.target.value)}
                    rows={2}
                    placeholder={strings.t(
                      'Mô tả vị thần, giáo phái hoặc đức tin mà nhân vật thờ phụng...',
                      'Describe the deity, spiritual order, or faith the character follows...'
                    )}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-paper-raised)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-astral)]"
                  />
                </div>
              </div>
            )}
          </div>

          {/* 6. Relationships Section (Các mối quan hệ — Collapsible, default collapsed) */}
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-paper)]/50 overflow-hidden">
            <button
              type="button"
              onClick={() => toggleSection('relationships')}
              className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-[var(--color-hover-tint)] transition-colors cursor-pointer"
            >
              <div className="flex items-center space-x-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-astral)]">
                  {strings.t('CÁC MỐI QUAN HỆ', 'RELATIONSHIPS')}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--color-paper-sunken)] text-[var(--color-ink-muted)] border border-[var(--color-border)]/50">
                  {relationships.length}
                </span>
              </div>
              <ChevronDown
                className={`w-4 h-4 text-[var(--color-ink-muted)] transition-transform duration-200 ${
                  openSections.relationships ? 'rotate-180 text-[var(--color-astral)]' : ''
                }`}
              />
            </button>

            {openSections.relationships && (
              <div className="px-4 pb-4 pt-3 space-y-3 border-t border-[var(--color-border)]">
                {relationships.length === 0 ? (
                  <p className="text-xs italic text-[var(--color-ink-muted)]">
                    {strings.t(
                      'Chưa có mối quan hệ nào được ghi nhận.',
                      'No relationships added yet.'
                    )}
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {relationships.map((rel) => (
                      <div
                        key={rel.id}
                        className="p-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-paper-raised)] flex flex-col sm:flex-row items-stretch sm:items-end gap-2.5"
                      >
                        <div className="flex-1">
                          <label className="block text-[11px] font-semibold text-[var(--color-ink-secondary)] mb-1">
                            {strings.t('Đối tượng', 'Name')}
                          </label>
                          <input
                            type="text"
                            value={rel.name}
                            onChange={(e) =>
                              handleUpdateRelationship(rel.id, 'name', e.target.value)
                            }
                            placeholder={strings.t('VD: Ayinviel, Illiasviel...', 'e.g. Ayinviel...')}
                            className="w-full px-3 py-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-paper)] text-xs text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-astral)]"
                          />
                        </div>

                        <div className="flex-1">
                          <label className="block text-[11px] font-semibold text-[var(--color-ink-secondary)] mb-1">
                            {strings.t('Mối quan hệ với nhân vật', 'Relationship')}
                          </label>
                          <input
                            type="text"
                            value={rel.relation}
                            onChange={(e) =>
                              handleUpdateRelationship(rel.id, 'relation', e.target.value)
                            }
                            placeholder={strings.t(
                              'VD: Sư phụ, Tri kỷ, Kẻ thù...',
                              'e.g. Mentor, Companion, Rival...'
                            )}
                            className="w-full px-3 py-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-paper)] text-xs text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-astral)]"
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveRelationship(rel.id)}
                          title={strings.t('Xóa mối quan hệ', 'Remove relationship')}
                          className="p-2 rounded-lg text-[var(--color-ink-muted)] hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer self-end"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleAddRelationship}
                  className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-[var(--color-astral)]/15 text-[var(--color-astral)] hover:bg-[var(--color-astral)]/25 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{strings.t('Thêm mối quan hệ', 'Add relationship')}</span>
                </button>
              </div>
            )}
          </div>

          {/* 7. Links Section (Liên kết — Điển tịch & Bản thảo — Collapsible, default collapsed) */}
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-paper)]/50 overflow-hidden">
            <button
              type="button"
              onClick={() => toggleSection('links')}
              className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-[var(--color-hover-tint)] transition-colors cursor-pointer"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-astral)]">
                  {strings.t('LIÊN KẾT', 'LINKS')}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--color-paper-sunken)] text-[var(--color-ink-muted)] border border-[var(--color-border)]/50">
                  {confirmed.length}
                </span>
                {suggestions.length > 0 && (
                  <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[var(--color-astral)]/15 text-[var(--color-astral)] border border-[var(--color-astral)]/30">
                    <Sparkles className="w-2.5 h-2.5" />
                    <span>
                      {suggestions.length} {strings.t('đề xuất', 'suggested')}
                    </span>
                  </span>
                )}
              </div>
              <ChevronDown
                className={`w-4 h-4 text-[var(--color-ink-muted)] transition-transform duration-200 ${
                  openSections.links ? 'rotate-180 text-[var(--color-astral)]' : ''
                }`}
              />
            </button>

            {openSections.links && (
              <div className="px-4 pb-4 pt-3 space-y-4 border-t border-[var(--color-border)]">
                {/* Search bar to manually find and link Codex Records / Scripts */}
                <div>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[var(--color-ink-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={linkSearchQuery}
                      onChange={(e) => setLinkSearchQuery(e.target.value)}
                      placeholder={strings.t(
                        'Tìm Điển tịch để gắn vào nhân vật...',
                        'Search Codex Records to link to this character...'
                      )}
                      className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[var(--color-paper-raised)] border border-[var(--color-border)] text-xs text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-astral)]"
                    />
                  </div>
                  {filteredSearchableLinks.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-1">
                      {filteredSearchableLinks.map((item) => (
                        <button
                          key={item.targetId}
                          type="button"
                          onClick={() => {
                            handleAcceptSuggestion(item);
                            setLinkSearchQuery('');
                          }}
                          className="text-left px-2.5 py-1 rounded-lg bg-[var(--color-paper-raised)] hover:bg-[var(--color-hover-bg)] text-xs text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] border border-[var(--color-border)] transition-colors cursor-pointer"
                        >
                          + {item.label}{' '}
                          <span className="opacity-60">· {item.subtitle}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  {linkSearchQuery.trim() && filteredSearchableLinks.length === 0 && (
                    <div className="mt-2 text-xs text-[var(--color-ink-muted)] italic px-1">
                      {strings.t(
                        'Không tìm thấy điển tịch phù hợp.',
                        'No matching records found.'
                      )}
                    </div>
                  )}
                </div>

                {/* 1. Detected Link Suggestions at the TOP of the list */}
                {suggestions.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center space-x-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--color-astral)]">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>
                        {strings.t(
                          'Đề xuất phát hiện liên kết',
                          'Suggested Links Detected'
                        )}
                      </span>
                    </div>

                    <div className="space-y-2">
                      {suggestions.map((sug) => (
                        <div
                          key={sug.targetId}
                          className="p-3 rounded-xl border border-[var(--color-astral)]/40 bg-[var(--color-astral)]/5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                        >
                          <div className="flex items-start space-x-2.5 min-w-0">
                            <div className="p-1.5 rounded-lg bg-[var(--color-astral)]/15 text-[var(--color-astral)] shrink-0 mt-0.5">
                              {sug.targetType === 'script' ? (
                                <FileText className="w-3.5 h-3.5" />
                              ) : (
                                <BookOpen className="w-3.5 h-3.5" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-reading font-semibold text-sm text-[var(--color-ink)]">
                                  {sug.label}
                                </span>
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[var(--color-paper-raised)] text-[var(--color-astral)] border border-[var(--color-astral)]/30">
                                  {sug.targetType === 'script'
                                    ? strings.t('Bản thảo', 'Script')
                                    : strings.t('Điển tịch', 'Record')}
                                </span>
                              </div>
                              <div className="text-[11px] text-[var(--color-ink-secondary)] mt-0.5">
                                {sug.subtitle}
                                {sug.matchedTerm
                                  ? ` · ${strings.t(
                                      `Phát hiện: “${sug.matchedTerm}”`,
                                      `Detected: “${sug.matchedTerm}”`
                                    )}`
                                  : ''}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center space-x-1.5 shrink-0 self-end sm:self-center">
                            <button
                              type="button"
                              onClick={() => handleAcceptSuggestion(sug)}
                              className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg bg-[var(--color-astral)] text-white text-xs font-semibold hover:bg-[var(--color-astral-soft)] transition-colors cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>{strings.t('Đồng ý', 'Link')}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleIgnoreSuggestion(sug.targetId)}
                              title={strings.t('Bỏ qua đề xuất', 'Dismiss suggestion')}
                              className="p-1.5 rounded-lg text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-paper-sunken)] transition-colors cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 2. Confirmed Linked Items below */}
                <div className="space-y-2">
                  {suggestions.length > 0 && (
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-ink-muted)]">
                      {strings.t(
                        'Điển tịch & Bản thảo đã liên kết',
                        'Linked Records & Scripts'
                      )}
                    </div>
                  )}

                  {confirmed.length === 0 ? (
                    <p className="text-xs italic text-[var(--color-ink-muted)]">
                      {strings.t(
                        'Chưa có Điển tịch hoặc Bản thảo nào được liên kết với nhân vật này.',
                        'No Records or Scripts linked to this character yet.'
                      )}
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {confirmed.map((item) => (
                        <div
                          key={item.targetId}
                          className="p-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-paper-raised)] flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center space-x-2.5 min-w-0">
                            <div className="p-1.5 rounded-lg bg-[var(--color-paper-sunken)] text-[var(--color-astral)] shrink-0">
                              {item.targetType === 'script' ? (
                                <FileText className="w-3.5 h-3.5" />
                              ) : (
                                <BookOpen className="w-3.5 h-3.5" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-reading font-semibold text-sm text-[var(--color-ink)] truncate">
                                  {item.label}
                                </span>
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-[var(--color-paper-sunken)] text-[var(--color-ink-muted)] border border-[var(--color-border)]/50">
                                  {item.targetType === 'script'
                                    ? strings.t('Bản thảo', 'Script')
                                    : strings.t('Điển tịch', 'Record')}
                                </span>
                              </div>
                              {item.subtitle && (
                                <div className="text-[11px] text-[var(--color-ink-muted)] truncate">
                                  {item.subtitle}
                                </div>
                              )}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleRemoveConfirmedLink(item)}
                            title={strings.t('Gỡ liên kết', 'Remove link')}
                            className="p-1.5 rounded-lg text-[var(--color-ink-muted)] hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
