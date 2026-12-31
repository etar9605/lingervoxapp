import type { ChangeEvent } from 'react';
import { useApp } from '../context/AppContext';
import { buildOcFile } from '../services/ocFile';
import { saveTextFile } from '../utils/nativePlatform';
import type { LifeProfile } from '../types';

/** Xuất và nhập tệp OC kèm thông báo, dùng chung cho mọi trang có nút này. */
export function useOcTransfer() {
  const { strings, showToast, importOc } = useApp();

  const exportOcs = async (lives: LifeProfile[]) => {
    try {
      const { filename, content } = buildOcFile(lives);
      const result = await saveTextFile(filename, content);
      if (result === 'cancelled') return;
      showToast(
        result === 'saved'
          ? strings.t('Đã lưu tệp OC vào thư mục Documents', 'OC file saved to Documents')
          : strings.t('Đã tạo tệp OC', 'OC file created')
      );
    } catch (err: any) {
      showToast(`${strings.t('Không tạo được tệp', 'Export failed')}: ${err?.message || ''}`);
    }
  };

  /** Trả về các nhân vật có trong tệp, kể cả nhân vật máy đã có sẵn; rỗng nếu không nhập được. */
  const importOcFile = async (e: ChangeEvent<HTMLInputElement>): Promise<LifeProfile[]> => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return [];
    try {
      const { lives, added } = importOc(await file.text());
      const what = (n: number, vi: string, en: string) =>
        lives.length === 1 ? `“${lives[0].name}”` : strings.t(`${n} ${vi}`, `${n} ${en}`);
      const existing = lives.length - added;
      showToast(
        added === 0
          ? strings.t(
              `${what(existing, 'nhân vật', 'characters')} đã có trong máy`,
              `Already on this device: ${what(existing, 'nhân vật', 'characters')}`
            )
          : strings.t(
              `Đã thêm ${what(added, 'nhân vật', 'characters')}${existing ? `, ${existing} đã có trong máy` : ''}`,
              `Added ${what(added, 'nhân vật', 'characters')}${existing ? `, ${existing} already here` : ''}`
            )
      );
      return lives;
    } catch (err: any) {
      showToast(
        err?.name === 'QuotaExceededError'
          ? strings.t('Bộ nhớ của app không đủ chỗ cho tệp này', 'Not enough app storage for this file')
          : err?.message || strings.t('Không đọc được tệp', 'Could not read the file')
      );
      return [];
    }
  };

  return { exportOcs, importOcFile };
}
