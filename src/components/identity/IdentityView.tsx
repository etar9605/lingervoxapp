import React, { useState, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { NEW_GOD_ACHIEVEMENT } from '../../data/achievements';
import { getFrameUrl } from '../../data/frames';
import { optimizeOriginalImageFile } from '../../utils/imageOptimizer';
import {
  Award,
  Key,
  CheckCircle2,
  AlertCircle,
  Check,
  UserCheck,
  LogOut,
  Camera,
  Trash2,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import { FourPointStarIcon } from '../common/FourPointStarIcon';
import { Collapse,
  SectionLabel,
  ListFrame,
  ConfirmDialog,
  primaryBtn,
  secondaryBtn,
  textInput,
  rowBase,
  rowHover,
} from '../common/PageKit';

/** Ảnh khung avatar thu nhỏ; không có ảnh thì hiện biểu tượng huy hiệu */
const BadgeThumb: React.FC<{ src?: string; active?: boolean }> = ({ src, active }) => {
  const [failed, setFailed] = useState(false);
  const ok = Boolean(src && !failed);
  return (
    <div className="relative w-11 h-11 shrink-0 flex items-center justify-center">
      {ok ? (
        <>
          <UserCheck className="w-3.5 h-3.5 text-[var(--color-ink-muted)]/50" />
          <img
            src={src}
            alt=""
            onError={() => setFailed(true)}
            className="absolute inset-0 w-full h-full object-contain pointer-events-none select-none"
          />
        </>
      ) : (
        <div
          className={`w-9 h-9 rounded-full border flex items-center justify-center ${
            active
              ? 'border-emerald-500/50 text-emerald-500'
              : 'border-[var(--color-border-strong)] text-[var(--color-astral)]'
          }`}
        >
          <Award className="w-4 h-4" />
        </div>
      )}
    </div>
  );
};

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
    showToast,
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
  const [isBookmarksOpen, setIsBookmarksOpen] = useState(false);
  const [cardBgLoadError, setCardBgLoadError] = useState(false);
  const [cardBgLoaded, setCardBgLoaded] = useState(false);

  const avatarFileRef = useRef<HTMLInputElement>(null);

  const digitalIdentity = identity.digitalIdentity;
  const hasIdentity = !!digitalIdentity;
  const isDemonGod = Boolean(identity.creatorCredential) || isCreatorAdmin;

  // Panel background only applies to .lgv-verified identities, loaded from /src/data/frames/bg-deity-card.ts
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
          (identity.creatorCredential?.authorityLevel === 'Giám Hộ' &&
            ach.id !== NEW_GOD_ACHIEVEMENT &&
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

  const allBookmarks = allAchievements.filter((ach) => ach.bookmarkUrl);
  const unlockedBookmarks = unlockedAchievements.filter((ach) => ach.bookmarkUrl);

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
    optimizeOriginalImageFile(file, { maxDimension: 512, preferWebp: true })
      .then((res) => setAvatarPreview(res.dataUrl))
      .catch((err) => showToast(err.message));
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
      setRedeemSuccess(strings.t('Đã đổi mã thành công.', 'Code redeemed.'));
      setRedeemInput('');
    } else {
      setRedeemError(strings.t('Mã không đúng hoặc đã dùng. Nếu là mã mới, vào Cài đặt bấm Kiểm tra ngay để tải gói mới rồi nhập lại.', 'Invalid or already used code. If it is new, tap Check now in Settings to download the latest package, then try again.'));
    }
  };

  const onImg = hasCardBgImage && cardBgLoaded;
  const achievementLabel =
    digitalIdentity?.achievementTitle === 'Ký Giả Khởi Bản'
      ? strings.t('Tân Ký Giả', 'Novice Scribe')
      : digitalIdentity?.achievementTitle === 'Huyết Nguyệt Thống Ngự' ||
        digitalIdentity?.achievementTitle === 'Phong Quang Huyết Nguyệt'
      ? 'Huyết Nguyệt Phong Quang'
      : digitalIdentity?.achievementTitle ||
        (identity.creatorCredential ? 'Ma Thần Giáng Lâm' : strings.t('Tân Ký Giả', 'Novice Scribe'));

  const disclosureHeader = (
    label: string,
    count: string,
    open: boolean,
    onToggle: () => void
  ) => (
    <button
      type="button"
      onClick={onToggle}
      className="w-full flex items-center justify-between gap-3 px-1 py-3.5 cursor-pointer select-none group hover:bg-[var(--color-hover-bg)] transition-colors"
    >
      <span className="text-sm text-[var(--color-ink-muted)] font-semibold group-hover:text-[var(--color-ink)] transition-colors">
        {label}
      </span>
      <span className="flex items-center gap-2 text-[11px] font-mono text-[var(--color-ink-muted)]">
        {count}
        <ChevronDown
          className={`w-4 h-4 transition-transform duration-200 ${open ? 'rotate-180 text-[var(--color-astral)]' : ''}`}
        />
      </span>
    </button>
  );

  return (
    <div className="max-w-3xl mx-auto px-5 pt-6 pb-28 animate-fade-in space-y-8">
      {!hasIdentity ? (
        <div className="max-w-sm mx-auto pt-10 text-center space-y-5">
          <div className="w-14 h-14 mx-auto rounded-full flex items-center justify-center text-[var(--color-astral)] border border-[var(--color-border)]">
            <FourPointStarIcon className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-reading font-semibold text-[var(--color-ink)]">
            {strings.t('Khởi tạo danh tính', 'Create identity')}
          </h2>
          <form onSubmit={handleCreateIdentity} className="space-y-3">
            <input
              type="text"
              required
              value={bearerInput}
              onChange={(e) => setBearerInput(e.target.value)}
              placeholder={strings.t('Tên của bạn', 'Your name')}
              className={`${textInput} text-center text-sm py-2.5 font-reading`}
            />
            <button type="submit" className={`${primaryBtn} w-full py-2.5`}>
              {strings.t('Khắc tên', 'Inscribe')}
            </button>
          </form>
        </div>
      ) : (
        <div className="space-y-8">
          <div
            className={`p-6 md:p-8 relative rounded-2xl border overflow-hidden ${
              onImg
                ? 'border-[#C8AE88]/50 bg-[#1E2028]'
                : 'bg-[var(--color-paper-card)] border-[var(--color-border)]'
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
                        <label className="block text-[11px] font-mono text-[var(--color-ink-muted)] mb-1">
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
                          className={primaryBtn}
                        >
                          <Check className="w-4 h-4" />
                          <span>{strings.t('Lưu hồ sơ', 'Save profile')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsEditingProfile(false)}
                          className={secondaryBtn}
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
                          ? (strings.deityTitle(identity.creatorCredential.title) || strings.t('Kẻ Gác Sao', 'Star Keeper'))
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
                        {achievementLabel}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>


            {/* Thuộc tính */}
            <div
              className={`relative z-10 mt-5 pt-4 border-t grid grid-cols-3 ${
                onImg ? 'border-[#C8AE88]/30 divide-x divide-[#C8AE88]/25' : 'border-[var(--color-border)] divide-x divide-[var(--color-border)]'
              }`}
            >
              {[
                {
                  label: strings.t('Thẩm quyền', 'Authority'),
                  value: identity.creatorCredential
                    ? strings.deityTitle(
                        identity.creatorCredential.authorityLevel || digitalIdentity.authorityLevel || ''
                      ) ||
                      (/tư thiên giả|tu thien gia|giám hộ|giam ho/i.test(identity.creatorCredential.title || '')
                        ? strings.t('Giám Hộ', 'Guardian')
                        : strings.t('Kẻ Khởi Nguyên', 'Orvareth'))
                    : strings.t('Ký Giả Tự Do', 'Free Scribe'),
                },
                {
                  label: strings.t('Thẻ', 'Card'),
                  value: identity.card ? (
                    <span className="inline-flex items-start gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0 text-emerald-500" />
                      {strings.t('Đã liên kết', 'Linked')}
                    </span>
                  ) : (
                    strings.t('Chưa có', 'None')
                  ),
                },
                { label: strings.t('Lượt nhận diện', 'Grants'), value: String(identity.replayGrants) },
              ].map((a, idx) => (
                <div key={idx} className={`min-w-0 ${idx === 0 ? 'pr-3' : 'px-3'}`}>
                  <div
                    className={`text-[11px] leading-tight break-words ${onImg ? 'text-[#C8AE88]/90' : 'text-[var(--color-ink-muted)]'}`}
                  >
                    {a.label}
                  </div>
                  <div
                    className={`mt-1 text-xs sm:text-sm font-semibold leading-snug break-words ${onImg ? 'text-[#F4EFE6]' : 'text-[var(--color-ink)]'}`}
                  >
                    {a.value}
                  </div>
                </div>
              ))}
            </div>
          </div>


          <div className="border-y border-[var(--color-border)] divide-y divide-[var(--color-border)]">
          {/* Thành tựu */}
          <section>
            {disclosureHeader(
              strings.t('Thành tựu', 'Achievements'),
              `${unlockedAchievements.length}/${allAchievements.length}`,
              isAchievementsOpen,
              () => setIsAchievementsOpen((v) => !v)
            )}
            <Collapse open={isAchievementsOpen}>{unlockedAchievements.length > 0 ? (
                <div className="border-t border-[var(--color-border)] divide-y divide-[var(--color-border)] pl-3">
                  {unlockedAchievements.map((ach) => {
                    const isCurrent = currentAchievementTitle === ach.title;
                    const achFrame = ach.frameUrl ? getFrameUrl(ach.frameUrl).trim() : '';
                    return (
                      <div key={ach.id} className="px-3 py-3 flex items-start gap-3">
                        <BadgeThumb src={achFrame} active={isCurrent} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-reading font-semibold text-sm text-[var(--color-ink)]">{ach.title}</span>
                            {ach.badgeLabel && (
                              <span className="text-[11px] text-[var(--color-ink-muted)]">{ach.badgeLabel}</span>
                            )}
                          </div>
                          <p className="text-xs text-[var(--color-ink-secondary)] font-reading mt-0.5 leading-relaxed">
                            {ach.description}
                          </p>
                          {isCreatorAdmin && (
                            <div className="text-[11px] font-mono text-[var(--color-ink-muted)] mt-0.5 select-all">{ach.id}</div>
                          )}
                        </div>
                        <button
                          type="button"
                          disabled={isCurrent}
                          onClick={() =>
                            updateProfile({
                              achievementTitle: ach.title,
                              ...(digitalIdentity?.avatarFrame === undefined && rawFrameSrc ? { avatarFrame: rawFrameSrc } : {}),
                            })
                          }
                          className={`shrink-0 text-[11px] font-semibold px-2.5 py-1 rounded-md transition-colors ${
                            isCurrent
                              ? 'text-emerald-600 dark:text-emerald-400 cursor-default'
                              : 'text-[var(--color-astral)] hover:bg-[var(--color-hover-tint)] cursor-pointer'
                          }`}
                        >
                          {isCurrent ? strings.t('Đang gắn', 'Equipped') : strings.t('Gắn', 'Equip')}
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="border-t border-[var(--color-border)] py-4 text-center text-xs text-[var(--color-ink-muted)]">
                  {strings.t('Chưa có thành tựu.', 'No achievements yet.')}
                </div>
              )}</Collapse>
          </section>

          {/* Khung avatar */}
          <section>
            {disclosureHeader(
              strings.t('Khung avatar', 'Avatar frames'),
              `${unlockedFrames.length}/${allCollectibleFrames.length}`,
              isFramesOpen,
              () => setIsFramesOpen((v) => !v)
            )}
            <Collapse open={isFramesOpen}>{unlockedFrames.length > 0 ? (
                <div className="border-t border-[var(--color-border)] divide-y divide-[var(--color-border)] pl-3">
                  {unlockedFrames.map((frameAch) => {
                    const isFrameEquipped =
                      hasActiveFrame && (rawFrameSrc === frameAch.frameUrl || matchedFrameAchievement?.id === frameAch.id);
                    const previewSrc = frameAch.frameUrl ? getFrameUrl(frameAch.frameUrl).trim() : '';
                    return (
                      <div key={`frame_${frameAch.id}`} className="px-3 py-3 flex items-center gap-3">
                        <BadgeThumb src={previewSrc} active={isFrameEquipped} />
                        <div className="flex-1 min-w-0">
                          <div className="font-reading font-semibold text-sm text-[var(--color-ink)]">{frameAch.title}</div>
                          <p className="text-xs text-[var(--color-ink-secondary)] font-reading mt-0.5 leading-relaxed line-clamp-2">
                            {frameAch.description}
                          </p>
                          {isCreatorAdmin && (
                            <div className="text-[11px] font-mono text-[var(--color-ink-muted)] mt-0.5 select-all">{frameAch.id}</div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setFrameLoadError(false);
                            updateProfile({ avatarFrame: isFrameEquipped ? 'none' : frameAch.frameUrl || frameAch.id });
                          }}
                          className={`shrink-0 text-[11px] font-semibold px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                            isFrameEquipped
                              ? 'text-emerald-600 dark:text-emerald-400 hover:text-rose-500'
                              : 'text-[var(--color-astral)] hover:bg-[var(--color-hover-tint)]'
                          }`}
                        >
                          {isFrameEquipped ? strings.t('Đang dùng', 'In use') : strings.t('Dùng', 'Use')}
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="border-t border-[var(--color-border)] py-4 text-center text-xs text-[var(--color-ink-muted)]">
                  {strings.t('Chưa có khung nào.', 'No frames yet.')}
                </div>
              )}</Collapse>
          </section>

          {/* Dấu sách */}
          {allBookmarks.length > 0 && (
            <section>
              {disclosureHeader(
                strings.t('Dấu sách', 'Bookmarks'),
                `${unlockedBookmarks.length}/${allBookmarks.length}`,
                isBookmarksOpen,
                () => setIsBookmarksOpen((v) => !v)
              )}
              <Collapse open={isBookmarksOpen}>
                <div className="border-t border-[var(--color-border)] divide-y divide-[var(--color-border)] pl-3">
                  {unlockedBookmarks.map((ach) => {
                    const inUse = digitalIdentity?.bookmarkId === ach.id;
                    return (
                      <div key={`bookmark_${ach.id}`} className="px-3 py-3 flex items-center gap-3">
                        <img
                          src={getFrameUrl(ach.bookmarkUrl)}
                          alt=""
                          className="w-11 h-16 shrink-0 object-contain select-none"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="font-reading font-semibold text-sm text-[var(--color-ink)]">{ach.title}</div>
                          <p className="text-xs text-[var(--color-ink-secondary)] font-reading mt-0.5 leading-relaxed line-clamp-2">
                            {ach.description}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => updateProfile({ bookmarkId: inUse ? null : ach.id })}
                          className={`shrink-0 text-[11px] font-semibold px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                            inUse
                              ? 'text-emerald-600 dark:text-emerald-400 hover:text-rose-500'
                              : 'text-[var(--color-astral)] hover:bg-[var(--color-hover-tint)]'
                          }`}
                        >
                          {inUse ? strings.t('Đang dùng', 'In use') : strings.t('Dùng', 'Use')}
                        </button>
                      </div>
                    );
                  })}
                  {unlockedBookmarks.length === 0 && (
                    <div className="py-4 text-center text-xs text-[var(--color-ink-muted)]">
                      {strings.t('Chưa có dấu sách nào.', 'No bookmarks yet.')}
                    </div>
                  )}
                </div>
              </Collapse>
            </section>
          )}
          </div>

          {/* Đổi mã */}
          <section>
            <SectionLabel>{strings.t('Đổi mã', 'Redeem code')}</SectionLabel>
            <form onSubmit={handleRedeem} className="flex items-center gap-2">
              <input
                type="text"
                value={redeemInput}
                onChange={(e) => setRedeemInput(e.target.value.toUpperCase())}
                placeholder="MÃ-ẤN-KÝ-…"
                className={`${textInput} uppercase font-mono tracking-wider`}
              />
              <button type="submit" className={primaryBtn} disabled={!redeemInput.trim()}>
                {strings.t('Đổi', 'Redeem')}
              </button>
            </form>
            {redeemError && (
              <div className="mt-2 text-xs text-rose-500 flex items-center gap-1.5 font-reading">
                <AlertCircle className="w-3.5 h-3.5" />
                <span>{redeemError}</span>
              </div>
            )}
            {redeemSuccess && (
              <div className="mt-2 text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 font-reading">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{redeemSuccess}</span>
              </div>
            )}
          </section>

          {/* Khác */}
          <section>
            <ListFrame>
              <button
                type="button"
                onClick={() => navigate('home', 'identity/recognition')}
                className={`${rowBase} ${rowHover} w-full text-left`}
              >
                <Key className="w-4 h-4 text-[var(--color-astral)] shrink-0" />
                <span className="flex-1 text-sm font-reading text-[var(--color-ink)]">
                  {strings.t('Xác thực ký danh', 'Verify identity')}
                </span>
                <ChevronRight className="w-4 h-4 text-[var(--color-ink-muted)]" />
              </button>
              <button
                type="button"
                onClick={() => setShowConfirmClear(true)}
                className={`${rowBase} ${rowHover} w-full text-left group`}
              >
                <LogOut className="w-4 h-4 text-[var(--color-ink-muted)] group-hover:text-rose-500 shrink-0" />
                <span className="flex-1 text-sm font-reading text-[var(--color-ink-secondary)] group-hover:text-rose-500">
                  {strings.t('Giải trừ danh tính', 'Clear identity')}
                </span>
              </button>
            </ListFrame>
          </section>

          {showConfirmClear && (
            <ConfirmDialog
              title={strings.t('Giải trừ danh tính trên máy này?', 'Clear identity on this device?')}
              confirmLabel={strings.t('Giải trừ', 'Clear')}
              cancelLabel={strings.t('Huỷ', 'Cancel')}
              onCancel={() => setShowConfirmClear(false)}
              onConfirm={() => {
                clearIdentity();
                setShowConfirmClear(false);
              }}
            />
          )}
        </div>
      )}
    </div>
  );
};
