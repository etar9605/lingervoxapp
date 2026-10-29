import React, { useState, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { CodexFrame } from '../layout/CodexFrame';
import { AstralDivider } from '../layout/AstralDivider';
import { getFrameUrl } from '../../data/frames';
import {
  ShieldCheck,
  Award,
  Key,
  CheckCircle2,
  AlertCircle,
  Check,
  UserCheck,
  LogOut,
  Gift,
  X,
  Camera,
  Trash2,
  ChevronDown,
  Frame,
} from 'lucide-react';

export const IdentityView: React.FC = () => {
  const {
    identity,
    createDigitalIdentity,
    updateProfile,
    clearIdentity,
    redeemCode,
    navigate,
    strings,
    allAchievements,
    isCreatorAdmin,
  } = useApp();

  const [bearerInput, setBearerInput] = useState('');
  const [redeemInput, setRedeemInput] = useState('');
  const [redeemError, setRedeemError] = useState('');
  const [redeemSuccess, setRedeemSuccess] = useState('');
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [showConfirmClear, setShowConfirmClear] = useState(false);
  const [frameLoadError, setFrameLoadError] = useState(false);
  const [isAchievementsOpen, setIsAchievementsOpen] = useState(false);
  const [isFramesOpen, setIsFramesOpen] = useState(false);
  const [cardBgLoadError, setCardBgLoadError] = useState(false);
  const [cardBgLoaded, setCardBgLoaded] = useState(false);

  const avatarFileRef = useRef<HTMLInputElement>(null);

  const digitalIdentity = identity.digitalIdentity;
  const hasIdentity = !!digitalIdentity;
  const isDemonGod = Boolean(identity.creatorCredential) || isCreatorAdmin;

  // Panel background only applies to Ma Thần / Sáng Thế Thần identities, loaded from /src/data/frames/bg-deity-card.ts
  const activeCardBgSrc = getFrameUrl('bg-deity-card');
  const hasCardBgImage = isDemonGod && Boolean(activeCardBgSrc) && !cardBgLoadError;

  const currentAchievementTitle =
    (digitalIdentity?.achievementTitle === 'Ký Giả Khởi Bản'
      ? 'Tân Ký Giả'
      : digitalIdentity?.achievementTitle === 'Huyết Nguyệt Thống Ngự' ||
        digitalIdentity?.achievementTitle === 'Phong Quang Huyết Nguyệt'
      ? 'Huyết Nguyệt Phong Quang'
      : digitalIdentity?.achievementTitle) ||
    (isDemonGod ? 'Ma Thần Giáng Lâm' : strings.t('Tân Ký Giả', 'Novice Scribe'));

  const equippedAchievement = allAchievements.find(
    (a) =>
      a.title === currentAchievementTitle ||
      (currentAchievementTitle === strings.t('Tân Ký Giả', 'Novice Scribe') &&
        a.id === 'ky-gia-khoi-ban')
  );

  const unlockedAchievements = isCreatorAdmin
    ? allAchievements
    : allAchievements.filter((ach) => {
        return (
          (digitalIdentity?.unlockedAchievements || []).includes(ach.id) ||
          (isDemonGod &&
            (ach.id === 'ma-than-giang-lam' ||
              ach.id === 'huyet-nguyet-phong-quang' ||
              ach.unlockCondition?.type === 'guardian_lgv')) ||
          ach.id === 'ky-gia-khoi-ban' ||
          ach.unlockCondition?.type === 'default'
        );
      });

  // All collectible frames vs unlocked frames
  const allCollectibleFrames = allAchievements.filter(
    (ach) => Boolean(ach.frameUrl && getFrameUrl(ach.frameUrl)) || ach.id === 'ke-det-anh-sao'
  );
  const unlockedFrames = isCreatorAdmin
    ? allCollectibleFrames
    : unlockedAchievements.filter(
        (ach) => Boolean(ach.frameUrl && getFrameUrl(ach.frameUrl)) || ach.id === 'ke-det-anh-sao'
      );

  // Avatar frame is independent from achievement title
  const savedFramePref = digitalIdentity?.avatarFrame;
  const isHuyetNguyetPref =
    savedFramePref === 'huyet-nguyet-phong-quang' ||
    savedFramePref === 'frame-huyet-nguyet-phong-quang' ||
    savedFramePref === 'frame-huyet-nguyet-ma-than' ||
    savedFramePref === 'huyet-nguyet-ma-than' ||
    savedFramePref === 'ach-h55zbc4' ||
    savedFramePref === 'ach_h55zbc4';
  const matchedFrameAchievement =
    savedFramePref === 'none'
      ? undefined
      : savedFramePref
      ? unlockedFrames.find(
          (ach) =>
            ach.frameUrl === savedFramePref ||
            ach.id === savedFramePref ||
            ach.unlockCondition?.value === savedFramePref ||
            (isHuyetNguyetPref &&
              (ach.id === 'huyet-nguyet-phong-quang' ||
                /huyết nguyệt/i.test(ach.title)))
        ) ||
        allCollectibleFrames.find(
          (ach) =>
            ach.frameUrl === savedFramePref ||
            ach.id === savedFramePref ||
            ach.unlockCondition?.value === savedFramePref ||
            (isHuyetNguyetPref &&
              (ach.id === 'huyet-nguyet-phong-quang' ||
                /huyết nguyệt/i.test(ach.title)))
        )
      : equippedAchievement?.frameUrl
      ? equippedAchievement
      : undefined;

  const rawFrameSrc =
    savedFramePref === 'none'
      ? ''
      : matchedFrameAchievement?.frameUrl ||
        (savedFramePref ? getFrameUrl(savedFramePref) : '');

  const hasActiveFrame = Boolean(rawFrameSrc);
  const resolvedFrameSrc = rawFrameSrc;

  const handleOpenEdit = () => {
    setNameInput(
      digitalIdentity?.bearer === 'Bearer' || digitalIdentity?.bearer === 'Ký giả'
        ? ''
        : (digitalIdentity?.bearer || '')
    );
    setAvatarPreview(digitalIdentity?.avatarUrl || null);
    setIsEditingProfile(true);
  };

  const handleAvatarFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      if (result) {
        setAvatarPreview(result);
      }
    };
    reader.readAsDataURL(file);
    if (avatarFileRef.current) avatarFileRef.current.value = '';
  };

  const handleSaveProfile = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    updateProfile({
      bearer: nameInput.trim() || undefined,
      avatarUrl: avatarPreview !== null ? (avatarPreview || null) : undefined,
    });
    setIsEditingProfile(false);
  };

  const handleRemoveAvatar = () => {
    setAvatarPreview('');
  };

  const handleCreateIdentity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bearerInput.trim()) return;
    createDigitalIdentity(bearerInput.trim());
    setBearerInput('');
  };

  const handleRedeem = (e: React.FormEvent) => {
    e.preventDefault();
    setRedeemError('');
    setRedeemSuccess('');
    if (!redeemInput.trim()) return;

    const ok = redeemCode(redeemInput.trim());
    if (ok) {
      setRedeemSuccess(strings.t('Đã đổi mã ấn thành công! Quyền nhận diện đã được cộng thêm.', 'Code redeemed successfully! Recognition grants added.'));
      setRedeemInput('');
    } else {
      setRedeemError(strings.t('Mã ấn không hợp lệ hoặc đã từng được sử dụng trên tài khoản này.', 'Invalid code or already redeemed on this account.'));
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 animate-fade-in space-y-6">
      {/* Top Section Header */}
      <div>
        <div className="flex items-center gap-2 text-[var(--color-astral)] text-xs font-mono uppercase tracking-wider">
          <Award className="w-4 h-4" />
          <span>{strings.t('Chân Dung Ký Ức', 'Memory Portrait')}</span>
        </div>
        <AstralDivider verticalPadding="pt-3" />
      </div>

      {/* If No Identity Yet */}
      {!hasIdentity ? (
        <CodexFrame className="p-8 md:p-12 text-center bg-[var(--color-paper-raised)] max-w-xl mx-auto space-y-6">
          <div className="w-16 h-16 mx-auto rounded-full bg-[var(--color-paper-sunken)] flex items-center justify-center text-[var(--color-astral)] border border-[var(--color-border)]">
            <ShieldCheck className="w-8 h-8" />
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-reading font-bold text-[var(--color-ink)]">
              {strings.t('Khởi Tạo Danh Tính Ký Danh', 'Initialize Identity')}
            </h2>
            <p className="text-xs text-[var(--color-ink-secondary)] font-reading">
              {strings.t('Nhập danh hiệu hoặc tên của bạn để khắc lên phiến đá định danh Bản Thảo Du Ngữ.', 'Enter your title or name to record on the Lingervox tablet.')}
            </p>
          </div>

          <form onSubmit={handleCreateIdentity} className="space-y-4 max-w-md mx-auto">
            <div>
              <input
                type="text"
                required
                value={bearerInput}
                onChange={(e) => setBearerInput(e.target.value)}
                placeholder={strings.t('VD: Etar, Học Giả Ánh Sáng, Viễn Khách...', 'e.g., Etar, Light Scholar, Wanderer...')}
                className="w-full px-4 py-2.5 text-center text-sm rounded-lg bg-[var(--color-paper-sunken)] border border-[var(--color-border)] focus:outline-none focus:border-[var(--color-hover-border)] text-[var(--color-ink)] font-reading"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 px-4 rounded-lg bg-[var(--color-ink)] text-[var(--color-paper)] font-medium text-xs hover:opacity-90 transition-opacity shadow-xs cursor-pointer"
            >
              {strings.t('Khắc Bản Thể Lên Codex', 'Inscribe Identity')}
            </button>
          </form>
        </CodexFrame>
      ) : (
        /* Identity Card */
        <div className="space-y-8">
          <CodexFrame
            className={`p-6 md:p-8 relative shadow-md overflow-hidden ${
              hasCardBgImage && cardBgLoaded
                ? 'border-[#C8AE88]/50 bg-[#1E2028]'
                : 'bg-gradient-to-br from-[var(--color-paper-raised)] to-[var(--color-paper-sunken)] border-[var(--color-astral)]/40'
            }`}
          >
            {/* Direct Background Image (Base64 Data URL or /bg_deity_card.png) */}
            {hasCardBgImage && activeCardBgSrc && activeCardBgSrc.trim() ? (
              <img
                src={activeCardBgSrc.trim()}
                alt=""
                aria-hidden="true"
                onLoad={() => {
                  setCardBgLoadError(false);
                  setCardBgLoaded(true);
                }}
                onError={() => {
                  setCardBgLoadError(true);
                  setCardBgLoaded(false);
                }}
                className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none select-none z-0"
              />
            ) : null}

            <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              {/* Hidden file input for Avatar upload */}
              <input
                type="file"
                ref={avatarFileRef}
                accept="image/*"
                onChange={handleAvatarFileChange}
                className="hidden"
              />

              <div className="flex items-start gap-5 sm:gap-6 min-w-0 flex-1">
                {/* Avatar with Huyết Nguyệt Phong Quang Frame & Camera upload trigger */}
                <div className="relative group shrink-0 m-2 sm:m-3">
                  <div
                    onClick={() => {
                      if (!isEditingProfile) {
                        handleOpenEdit();
                      } else {
                        avatarFileRef.current?.click();
                      }
                    }}
                    className={`relative w-16 h-16 sm:w-20 sm:h-20 rounded-full cursor-pointer overflow-hidden bg-transparent flex items-center justify-center transition-transform group-hover:scale-103 z-10 ${
                      hasCardBgImage && cardBgLoaded
                        ? 'text-[#C8AE88]'
                        : 'text-[var(--color-astral)]'
                    }`}
                    title={strings.t('Nhấp để đổi ảnh đại diện hồ sơ', 'Click to change profile picture')}
                  >
                    {((isEditingProfile ? avatarPreview : digitalIdentity?.avatarUrl)?.trim()) ? (
                      <img
                        src={(isEditingProfile ? avatarPreview : digitalIdentity?.avatarUrl)!.trim()}
                        alt={digitalIdentity?.bearer || 'Avatar'}
                        className="w-full h-full object-cover rounded-full"
                      />
                    ) : (
                      <UserCheck className="w-8 h-8 opacity-85" />
                    )}

                    {/* Camera icon hover overlay */}
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white rounded-full">
                      <Camera className="w-5 h-5 drop-shadow-sm" />
                    </div>
                  </div>

                  {/* Khung Avatar đang dùng (độc lập với Thành Tựu) */}
                  {hasActiveFrame && resolvedFrameSrc && resolvedFrameSrc.trim() && !frameLoadError ? (
                    <img
                      src={resolvedFrameSrc.trim()}
                      alt={matchedFrameAchievement?.title || 'Avatar Frame'}
                      onError={() => {
                        setFrameLoadError(true);
                      }}
                      onLoad={() => setFrameLoadError(false)}
                      title={
                        matchedFrameAchievement?.title
                          ? `${strings.t('Khung Avatar', 'Avatar Frame')}: ${matchedFrameAchievement.title}`
                          : strings.t('Khung Avatar', 'Avatar Frame')
                      }
                      className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[164%] h-[164%] max-w-none pointer-events-none z-20 object-contain select-none"
                    />
                  ) : null}
                </div>

                {/* Profile details / Edit form */}
                <div className="min-w-0 flex-1">
                  {isEditingProfile ? (
                    <form onSubmit={handleSaveProfile} className="space-y-3 max-w-md">
                      <div>
                        <label className="block text-[10px] font-mono uppercase tracking-wider text-[var(--color-ink-muted)] mb-1">
                          {strings.t('Tên ký giả', 'Scribe Name')}
                        </label>
                        <input
                          type="text"
                          autoFocus
                          value={nameInput}
                          onChange={(e) => setNameInput(e.target.value)}
                          placeholder={strings.t('Nhập tên của bạn...', 'Enter your name...')}
                          className="w-full px-3 py-1.5 text-base font-reading font-bold rounded-lg bg-[var(--color-paper-sunken)] border border-[var(--color-border)] focus:outline-none focus:border-[var(--color-astral)] text-[var(--color-ink)] shadow-inner"
                        />
                      </div>

                      {/* Gỡ ảnh hiện tại if avatar exists */}
                      {(avatarPreview || digitalIdentity.avatarUrl) && (
                        <div className="pt-0.5">
                          <button
                            type="button"
                            onClick={handleRemoveAvatar}
                            className="px-2.5 py-1.5 rounded-lg border border-rose-500/30 hover:border-rose-500/60 bg-rose-500/10 text-xs text-rose-600 dark:text-rose-400 font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                            title={strings.t('Gỡ ảnh đại diện hiện tại', 'Remove current avatar picture')}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{strings.t('Gỡ ảnh hiện tại', 'Remove current image')}</span>
                          </button>
                        </div>
                      )}

                      {/* Save & Cancel buttons */}
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="submit"
                          className="px-4 py-1.5 rounded-lg bg-[var(--color-astral)] hover:bg-[var(--color-astral-soft)] text-white text-xs font-semibold shadow-xs cursor-pointer inline-flex items-center gap-1.5 transition-colors"
                        >
                          <Check className="w-4 h-4" />
                          <span>{strings.t('Lưu hồ sơ', 'Save profile')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsEditingProfile(false)}
                          className="px-3 py-1.5 rounded-lg border border-[var(--color-border)] text-xs text-[var(--color-ink-muted)] hover:bg-[var(--color-paper-sunken)] cursor-pointer"
                        >
                          {strings.t('Hủy', 'Cancel')}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="space-y-0.5">
                      {/* 1. Danh vị (Kẻ Gác Sao / Ký Giả): màu nhạt, cỡ vừa */}
                      <div
                        className={`text-sm font-medium tracking-wide ${
                          hasCardBgImage && cardBgLoaded
                            ? 'text-[#C8AE88]'
                            : 'text-[var(--color-ink-muted)]'
                        }`}
                      >
                        {identity.creatorCredential
                          ? (identity.creatorCredential.title || strings.t('Kẻ Gác Sao', 'Star Keeper'))
                          : strings.t('Ký Giả Tự Do', 'Free Scribe')}
                      </div>

                      {/* 2. Tên của ký giả: font handwriting không in nghiêng */}
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2
                          onClick={handleOpenEdit}
                          className="cursor-pointer hover:text-[var(--color-astral)] transition-colors group flex items-center gap-2 max-w-full"
                          title={strings.t('Nhấp để sửa hồ sơ', 'Click to edit profile')}
                        >
                          <span
                            className={`break-words font-handwriting not-italic text-2xl sm:text-3xl font-bold leading-tight ${
                              hasCardBgImage && cardBgLoaded
                                ? 'text-[#F4EFE6] drop-shadow-xs'
                                : 'text-[var(--color-ink)]'
                            }`}
                          >
                            {digitalIdentity.bearer === 'Bearer' && strings.isVietnamese
                              ? 'Ký giả'
                              : digitalIdentity.bearer}
                          </span>
                        </h2>
                      </div>

                      {/* 3. Thành tựu: in nghiêng bên dưới tên, màu nhạt, chữ nhỏ, font mặc định của app */}
                      <div
                        className={`text-xs sm:text-sm italic font-reading tracking-wide pt-0.5 ${
                          hasCardBgImage && cardBgLoaded
                            ? 'text-[#D4C4AC]/90'
                            : 'text-[var(--color-ink-muted)]/90'
                        }`}
                      >
                        {digitalIdentity.achievementTitle === 'Ký Giả Khởi Bản'
                          ? strings.t('Tân Ký Giả', 'Novice Scribe')
                          : digitalIdentity.achievementTitle === 'Huyết Nguyệt Thống Ngự' ||
                            digitalIdentity.achievementTitle === 'Phong Quang Huyết Nguyệt'
                          ? 'Huyết Nguyệt Phong Quang'
                          : digitalIdentity.achievementTitle ||
                            (identity.creatorCredential
                              ? 'Ma Thần Giáng Lâm'
                              : strings.t('Tân Ký Giả', 'Novice Scribe'))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="relative z-10">
              <AstralDivider verticalPadding="py-2.5" />
            </div>

            {/* Credential Attributes */}
            <div className="relative z-10 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div
                className={`p-3.5 rounded-lg border ${
                  hasCardBgImage && cardBgLoaded
                    ? 'bg-black/35 border-[#C8AE88]/30 backdrop-blur-xs'
                    : 'bg-[var(--color-paper)]/70 border border-[var(--color-border)]'
                }`}
              >
                <span
                  className={`text-[10px] font-mono uppercase tracking-wider ${
                    hasCardBgImage && cardBgLoaded
                      ? 'text-[#C8AE88]/90'
                      : 'text-[var(--color-ink-muted)]'
                  }`}
                >
                  {strings.t('Cấp Độ Thẩm Quyền', 'Authority Level')}
                </span>
                <p
                  className={`text-sm font-bold mt-1 ${
                    hasCardBgImage && cardBgLoaded
                      ? 'text-[#F4EFE6]'
                      : 'text-[var(--color-ink)]'
                  }`}
                >
                  {identity.creatorCredential
                    ? identity.creatorCredential.authorityLevel ||
                      digitalIdentity.authorityLevel ||
                      (/ma thần|ma than|giám hộ|giam ho/i.test(
                        identity.creatorCredential.title || ''
                      )
                        ? strings.t('Giám Hộ', 'Guardian')
                        : strings.t('Sáng Thế Thần', 'Genesis God (Admin)'))
                    : strings.t('Ký Giả Tự Do', 'Bearer Tier')}
                </p>
              </div>

              <div
                className={`p-3.5 rounded-lg border ${
                  hasCardBgImage && cardBgLoaded
                    ? 'bg-black/35 border-[#C8AE88]/30 backdrop-blur-xs'
                    : 'bg-[var(--color-paper)]/70 border border-[var(--color-border)]'
                }`}
              >
                <span
                  className={`text-[10px] font-mono uppercase tracking-wider ${
                    hasCardBgImage && cardBgLoaded
                      ? 'text-[#C8AE88]/90'
                      : 'text-[var(--color-ink-muted)]'
                  }`}
                >
                  {strings.t('Thẻ Vật Lý', 'Physical Card')}
                </span>
                <p
                  className={`text-sm font-bold mt-1 flex items-center gap-1.5 ${
                    hasCardBgImage && cardBgLoaded
                      ? 'text-[#F4EFE6]'
                      : 'text-[var(--color-ink)]'
                  }`}
                >
                  {identity.card ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      <span>{strings.t('Đã liên kết', 'Linked')}</span>
                    </>
                  ) : (
                    <span
                      className={`font-normal text-xs ${
                        hasCardBgImage && cardBgLoaded
                          ? 'text-[#D4C4AC]/80'
                          : 'text-[var(--color-ink-secondary)]'
                      }`}
                    >
                      {strings.t('Chưa liên kết thẻ', 'Card not linked')}
                    </span>
                  )}
                </p>
              </div>

              <div
                className={`p-3.5 rounded-lg border ${
                  hasCardBgImage && cardBgLoaded
                    ? 'bg-black/35 border-[#C8AE88]/30 backdrop-blur-xs'
                    : 'bg-[var(--color-paper)]/70 border border-[var(--color-border)]'
                }`}
              >
                <span
                  className={`text-[10px] font-mono uppercase tracking-wider ${
                    hasCardBgImage && cardBgLoaded
                      ? 'text-[#C8AE88]/90'
                      : 'text-[var(--color-ink-muted)]'
                  }`}
                >
                  {strings.t('Lượt Nhận Diện Lại', 'Replay Grants')}
                </span>
                <p
                  className={`text-sm font-bold mt-1 ${
                    hasCardBgImage && cardBgLoaded
                      ? 'text-[#F4EFE6]'
                      : 'text-[var(--color-ink)]'
                  }`}
                >
                  {identity.replayGrants} {strings.t('Lượt', 'Grants')}
                </p>
              </div>
            </div>
          </CodexFrame>

          {/* Danh Mục 1: Thành Tựu (Thu Phóng) */}
          <CodexFrame className="bg-[var(--color-paper-raised)] overflow-hidden">
            <button
              type="button"
              onClick={() => setIsAchievementsOpen((prev) => !prev)}
              className="w-full p-5 sm:p-6 flex items-center justify-between gap-3 text-left hover:bg-[var(--color-hover-bg)] transition-colors cursor-pointer select-none"
            >
              <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[var(--color-astral)] font-semibold min-w-0">
                <Award className="w-4 h-4 text-[var(--color-astral)] shrink-0" />
                <span>{strings.t('Thành Tựu', 'Achievements')}</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-[var(--color-paper-sunken)] text-[var(--color-ink-secondary)] border border-[var(--color-border)]">
                  {unlockedAchievements.length} / {allAchievements.length}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[11px] font-mono text-[var(--color-ink-muted)] hidden sm:inline">
                  {isAchievementsOpen
                    ? strings.t('Thu gọn', 'Collapse')
                    : strings.t('Mở rộng', 'Expand')}
                </span>
                <div
                  className={`p-1.5 rounded-lg bg-[var(--color-paper-sunken)] border border-[var(--color-border)]/60 text-[var(--color-ink-muted)] transition-transform duration-200 ${
                    isAchievementsOpen ? 'rotate-180 text-[var(--color-astral)]' : ''
                  }`}
                >
                  <ChevronDown className="w-4 h-4" />
                </div>
              </div>
            </button>

            {isAchievementsOpen && (
              <div className="px-5 sm:px-6 pb-5 sm:pb-6 pt-2 space-y-3 border-t border-[var(--color-border)]/60">
                {unlockedAchievements.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
                    {unlockedAchievements.map((ach) => {
                      const isCurrent = currentAchievementTitle === ach.title;

                      return (
                        <div
                          key={ach.id}
                          className={`p-4 rounded-xl border bg-[var(--color-paper)] transition-all flex flex-col justify-between overflow-hidden ${
                            isCurrent
                              ? 'border-emerald-500/40 shadow-xs'
                              : 'border-[var(--color-border)] shadow-2xs'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/30 font-semibold whitespace-nowrap">
                                {ach.badgeLabel || strings.t('Thành Tựu', 'Achievement')}
                              </span>

                              <button
                                type="button"
                                onClick={() => {
                                  // Keep current frame untouched when changing achievement title
                                  updateProfile({
                                    achievementTitle: ach.title,
                                    ...(digitalIdentity?.avatarFrame === undefined && rawFrameSrc
                                      ? { avatarFrame: rawFrameSrc }
                                      : {}),
                                  });
                                }}
                                className={`text-[10px] font-mono px-2.5 py-1 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                                  isCurrent
                                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold border border-emerald-500/30'
                                    : 'bg-[var(--color-astral)]/10 hover:bg-[var(--color-astral)]/20 text-[var(--color-astral)] font-semibold'
                                }`}
                              >
                                {isCurrent
                                  ? strings.t('Đang gắn', 'Equipped')
                                  : strings.t('Gắn danh hiệu', 'Equip Title')}
                              </button>
                            </div>

                            <h4 className="text-sm font-bold text-[var(--color-ink)] mt-2.5 font-reading leading-snug break-words">
                              {ach.title}
                            </h4>
                            {isCreatorAdmin && (
                              <div className="text-[10px] font-mono text-[var(--color-astral)]/85 mt-0.5 break-all select-all">
                                ID: {ach.id}
                              </div>
                            )}
                            <p className="text-xs text-[var(--color-ink-secondary)] mt-1.5 font-reading leading-relaxed">
                              {ach.description}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-[var(--color-ink-muted)] italic font-reading pt-2">
                    {strings.t(
                      'Chưa có thành tựu nào được thu thập.',
                      'No achievements collected yet.'
                    )}
                  </p>
                )}
              </div>
            )}
          </CodexFrame>

          {/* Danh Mục 2: Khung Đại Diện Đã Sưu Tầm (Thu Phóng & Độc lập với Thành Tựu) */}
          <CodexFrame className="bg-[var(--color-paper-raised)] overflow-hidden">
            <button
              type="button"
              onClick={() => setIsFramesOpen((prev) => !prev)}
              className="w-full p-5 sm:p-6 flex items-center justify-between gap-3 text-left hover:bg-[var(--color-hover-bg)] transition-colors cursor-pointer select-none"
            >
              <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[var(--color-astral)] font-semibold min-w-0">
                <Frame className="w-4 h-4 text-[var(--color-astral)] shrink-0" />
                <span>
                  {strings.t('Khung Avatar Đã Sưu Tầm', 'Collected Avatar Frames')}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-[var(--color-paper-sunken)] text-[var(--color-ink-secondary)] border border-[var(--color-border)]">
                  {unlockedFrames.length} / {allCollectibleFrames.length}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[11px] font-mono text-[var(--color-ink-muted)] hidden sm:inline">
                  {isFramesOpen
                    ? strings.t('Thu gọn', 'Collapse')
                    : strings.t('Mở rộng', 'Expand')}
                </span>
                <div
                  className={`p-1.5 rounded-lg bg-[var(--color-paper-sunken)] border border-[var(--color-border)]/60 text-[var(--color-ink-muted)] transition-transform duration-200 ${
                    isFramesOpen ? 'rotate-180 text-[var(--color-astral)]' : ''
                  }`}
                >
                  <ChevronDown className="w-4 h-4" />
                </div>
              </div>
            </button>

            {isFramesOpen && (
              <div className="px-5 sm:px-6 pb-5 sm:pb-6 pt-2 space-y-3.5 border-t border-[var(--color-border)]/60">
                {hasActiveFrame && (
                  <div className="flex items-center justify-start pt-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setFrameLoadError(false);
                        updateProfile({ avatarFrame: 'none' });
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-[11px] font-mono text-rose-600 dark:text-rose-400 font-semibold cursor-pointer transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>{strings.t('Tháo khung hiện tại', 'Unequip current frame')}</span>
                    </button>
                  </div>
                )}

                {unlockedFrames.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                    {unlockedFrames.map((frameAch) => {
                      const isFrameEquipped =
                        hasActiveFrame &&
                        (rawFrameSrc === frameAch.frameUrl ||
                          matchedFrameAchievement?.id === frameAch.id);

                      const previewSrc = frameAch.frameUrl ? getFrameUrl(frameAch.frameUrl).trim() : '';

                      return (
                        <div
                          key={`frame_${frameAch.id}`}
                          className={`p-4 rounded-xl border bg-[var(--color-paper)] transition-all flex flex-col gap-3 overflow-hidden ${
                            isFrameEquipped
                              ? 'border-rose-500/40 shadow-xs'
                              : 'border-[var(--color-border)] shadow-2xs'
                          }`}
                        >
                          {/* Top Row: Badge & Action Button */}
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-md bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/30 font-semibold whitespace-nowrap">
                              {frameAch.badgeLabel || strings.t('Khung', 'Frame')}
                            </span>

                            <button
                              type="button"
                              onClick={() => {
                                setFrameLoadError(false);
                                if (isFrameEquipped) {
                                  updateProfile({ avatarFrame: 'none' });
                                } else {
                                  updateProfile({
                                    avatarFrame: frameAch.frameUrl || frameAch.id,
                                  });
                                }
                              }}
                              className={`text-[10px] font-mono px-2.5 py-1 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                                isFrameEquipped
                                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold border border-emerald-500/30 hover:bg-rose-500/10 hover:text-rose-600 hover:border-rose-500/30'
                                  : 'bg-[var(--color-astral)]/10 hover:bg-[var(--color-astral)]/20 text-[var(--color-astral)] font-semibold'
                              }`}
                            >
                              {isFrameEquipped
                                ? strings.t('Đang dùng · Tháo', 'Active · Unequip')
                                : strings.t('Dùng khung', 'Equip Frame')}
                            </button>
                          </div>

                          {/* Body Row: Frame Thumbnail Preview + Full Title & Description */}
                          <div className="flex items-start gap-3.5 min-w-0">
                            <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-xl flex items-center justify-center shrink-0 overflow-hidden">
                              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-transparent flex items-center justify-center text-[var(--color-ink-muted)]/60">
                                <UserCheck className="w-4 h-4" />
                              </div>
                              {previewSrc ? (
                                <img
                                  src={previewSrc}
                                  alt={frameAch.title}
                                  className="absolute inset-0 w-full h-full object-contain p-0.5 pointer-events-none select-none"
                                />
                              ) : null}
                            </div>

                            <div className="min-w-0 flex-1">
                              <h4 className="text-sm font-bold text-[var(--color-ink)] font-reading leading-snug break-words">
                                {frameAch.title}
                              </h4>
                              {isCreatorAdmin && (
                                <div className="text-[10px] font-mono text-[var(--color-astral)]/85 mt-0.5 break-all select-all">
                                  ID: {frameAch.id}
                                </div>
                              )}
                              <p className="text-xs text-[var(--color-ink-secondary)] font-reading leading-relaxed mt-1">
                                {frameAch.description}
                              </p>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-[var(--color-ink-muted)] italic font-reading pt-1">
                    {strings.t(
                      'Bạn chưa sưu tầm được khung đại diện nào. Mở khóa các thành tựu đặc biệt hoặc xác thực tệp .lgv để nhận khung avatar.',
                      'No avatar frames collected yet. Unlock special achievements or verify a .lgv file to receive avatar frames.'
                    )}
                  </p>
                )}
              </div>
            )}
          </CodexFrame>

          {/* Code Redemption Section */}
          <CodexFrame className="p-6 bg-[var(--color-paper-raised)] space-y-4">
            <div className="flex items-center gap-2 text-xs font-mono uppercase text-[var(--color-astral)] font-semibold">
              <Gift className="w-4 h-4 text-[var(--color-astral)]" />
              <span>{strings.t('Đổi Mã', 'Redeem Code')}</span>
            </div>

            <form onSubmit={handleRedeem} className="space-y-3 max-w-md">
              <input
                type="text"
                value={redeemInput}
                onChange={(e) => setRedeemInput(e.target.value.toUpperCase())}
                placeholder="MÃ-ẤN-KÝ-..."
                className="w-full px-3.5 py-2 text-xs uppercase font-mono tracking-wider rounded-lg bg-[var(--color-paper-sunken)] border border-[var(--color-border)] focus:outline-none focus:border-[var(--color-hover-border)] text-[var(--color-ink)]"
              />

              {redeemError && (
                <div className="text-xs text-rose-500 flex items-center gap-1.5 font-reading">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>{redeemError}</span>
                </div>
              )}
              {redeemSuccess && (
                <div className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 font-reading">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{redeemSuccess}</span>
                </div>
              )}

              <button
                type="submit"
                className="w-full py-2 px-4 rounded-lg bg-[var(--color-ink)] text-[var(--color-paper)] text-xs font-medium hover:opacity-90 transition-opacity shadow-xs"
              >
                Xác Nhận Đổi Mã
              </button>
            </form>
          </CodexFrame>

          <AstralDivider compact />

          {/* Bottom Actions: Xác Thực Ký Danh & Giải trừ danh tính */}
          <div className="pt-1 pb-6 flex flex-col sm:flex-row items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => navigate('home', 'identity/recognition')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--color-paper-raised)] border border-[var(--color-border)] hover:border-[var(--color-hover-border)] hover:bg-[var(--color-hover-bg)] text-xs font-semibold text-[var(--color-ink)] shadow-xs transition-all cursor-pointer"
            >
              <Key className="w-4 h-4 text-[var(--color-astral)]" />
              <span>{strings.t('Xác Thực Ký Danh', 'Verify Signatory Identity')}</span>
            </button>

            {showConfirmClear ? (
              <div className="flex items-center gap-2 p-1.5 rounded-lg bg-rose-500/10 border border-rose-500/30">
                <span className="text-xs text-rose-600 dark:text-rose-400 font-semibold px-1">
                  {strings.t('Xác nhận giải trừ danh tính trên máy này?', 'Confirm clear identity on this device?')}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    clearIdentity();
                    setShowConfirmClear(false);
                  }}
                  className="px-3 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer transition-colors shadow-xs"
                >
                  {strings.t('Đồng ý', 'Confirm')}
                </button>
                <button
                  type="button"
                  onClick={() => setShowConfirmClear(false)}
                  className="px-2.5 py-1 rounded border border-[var(--color-border)] text-xs text-[var(--color-ink-muted)] hover:bg-[var(--color-paper-sunken)] cursor-pointer"
                >
                  {strings.t('Hủy', 'Cancel')}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowConfirmClear(true)}
                className="px-3.5 py-2 rounded-lg border border-[var(--color-border)] hover:border-rose-500/40 text-xs text-[var(--color-ink-muted)] hover:text-rose-600 transition-colors flex items-center gap-2 cursor-pointer bg-[var(--color-paper-raised)]"
                title={strings.t('Giải trừ định danh trên thiết bị này', 'Clear identity on this device')}
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{strings.t('Giải trừ danh tính', 'Clear Identity')}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
