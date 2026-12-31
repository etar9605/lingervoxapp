import { getFrameUrl } from './frames';

export type AchievementUnlockType =
  | 'default'
  | 'guardian_lgv'
  | 'redeem_code'
  | 'read_record'
  | 'read_count'
  | 'collect_star_records'
  | 'create_life'
  | 'write_script';

export interface AchievementUnlockCondition {
  type: AchievementUnlockType;
  /**
   * Giá trị điều kiện mở khóa:
   * - redeem_code: Mã ấn cần nhập tại mục Đổi Mã (VD: "HUYET-NGUYET-2026")
   * - read_record: Mã recordId cần đọc (VD: "record_ayinviel" hoặc nhiều mã cách nhau dấu phẩy)
   * - read_count: Số lượng hồ sơ Điển tịch cần đọc (VD: "3")
   * - collect_star_records: Số điểm chủ đề Sao/Tinh tú mà MỘT OC (nhân vật Sinh Mệnh) cần liên kết (VD: "10").
   *   Chủ đề chính = 1 điểm, chủ đề phụ = 0,5 điểm, theo nhãn `themes` trong điển tịch.
   *   Có thể chỉ định chủ đề khác: "10:<themeId>" (mặc định "tinh-tu").
   * - create_life: Số lượng nhân vật Sinh Mệnh cần tạo (VD: "1")
   * - write_script: Số lượng liên kết Codex cần gắn trong Bản thảo (VD: "1")
   */
  value?: string;
  /** Gợi ý cách đạt được hiển thị cho người dùng */
  hint?: string;
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  category: 'sovereign' | 'codex' | 'scribe';
  badgeLabel?: string;
  icon?: string;
  isSecret?: boolean;
  operation?: 'add' | 'update' | 'delete';
  deleted?: boolean;
  /**
   * Truy xuất tên file chứa chuỗi Base64 trong `/src/data/frames/` qua `getFrameUrl('<ten-file>')`
   * hoặc đường dẫn file ảnh khung tĩnh trong /public (VD: "/frame-huyet-nguyet.png")
   */
  frameUrl?: string;
  /** Dấu sách trang trí trang đọc: tên file ảnh trong kho `image/`, không có .webp */
  bookmarkUrl?: string;
  /** Cách thức đạt được thành tựu */
  unlockCondition?: AchievementUnlockCondition;
}

export const ACHIEVEMENTS: Achievement[] = [
  {
    id: 'ma-than-giang-lam',
    title: 'Ma Thần Giáng Lâm',
    description: 'Thành tựu tối cao của Đấng Giám Hộ khi kích hoạt bản khế ước tác quyền Ma Thần.',
    category: 'sovereign',
    badgeLabel: 'Tối Cao',
    unlockCondition: {
      type: 'guardian_lgv',
      hint: 'Xác thực tệp tác quyền .lgv tại mục Xác Thực Ký Danh.',
    },
  },
  {
    id: 'tu-thien-giam-tinh',
    title: 'Tư Thiên Giám Tinh',
    description: 'Trời cao có luật không lời, một vì sao lệch, một người biết tên.',
    category: 'sovereign',
    badgeLabel: 'Độc Quyền',
    unlockCondition: {
      type: 'guardian_lgv',
      hint: 'Xác thực tệp tác quyền .lgv của Tư Thiên Giả tại mục Xác Thực Ký Danh.',
    },
  },
  {
    id: 'huyet-nguyet-phong-quang',
    title: 'Huyết Nguyệt Phong Quang',
    description: 'Sở hữu và kích hoạt khung avatar Huyết Nguyệt Phong Quang huyền thoại.',
    category: 'sovereign',
    badgeLabel: 'Độc Quyền',
    frameUrl: getFrameUrl('huyet-nguyet-phong-quang'),
    unlockCondition: {
      type: 'guardian_lgv',
      hint: 'Xác thực tệp tác quyền .lgv hoặc nhận từ gói Cập Nhật Thế Giới.',
    },
  },
  {
    id: 'ky-gia-khoi-ban',
    title: 'Tân Ký Giả',
    description: 'Khắc ghi danh tính đầu tiên lên trang mở đầu của Bản Thảo Du Ngữ.',
    category: 'scribe',
    badgeLabel: 'Khởi Đầu',
    unlockCondition: {
      type: 'default',
      hint: 'Khởi tạo danh tính Ký Giả trên Bản Thảo Du Ngữ.',
    },
  },
  {
    id: 'nguoi-khai-mo-co-thu',
    title: 'Người Khai Mở Cổ Thư',
    description: 'Đã tra cứu và thấu suốt các hồi tích biên niên sử thế giới.',
    category: 'codex',
    badgeLabel: 'Bí Văn',
    unlockCondition: {
      type: 'read_count',
      value: '3',
      hint: 'Đọc ít nhất 3 hồ sơ Điển tịch thế giới.',
    },
  },
  {
    id: 'chu-but-sinh-menh',
    title: 'Chủ Bút Sinh Mệnh',
    description: 'Tự tay kiến tạo một chương truyện đời và liên kết vào mạng lưới Codex.',
    category: 'scribe',
    badgeLabel: 'Sáng Tạo',
    unlockCondition: {
      type: 'create_life',
      value: '1',
      hint: 'Tạo ít nhất 1 nhân vật trong mục Sinh Mệnh.',
    },
  },
  {
    id: 'hoang-kim-an-ky',
    title: 'Hoàng Kim Tinh Ấn',
    description: 'Giải mã thành công một cổ ngữ ấn ký bí truyền trên Codex.',
    category: 'codex',
    badgeLabel: 'Bí Truyền',
    unlockCondition: {
      type: 'redeem_code',
      value: 'HOANG-KIM-TINH-AN',
      hint: 'Nhập mã ấn bí truyền tại mục Đổi Mã.',
    },
  },
  {
    id: 'ke-det-anh-sao',
    title: 'Kẻ Dệt Ánh Sao',
    description: 'Dệt nên một nhân vật gắn bó sâu sắc với những vì tinh tú: một OC liên kết với ít nhất 10 điển tịch mang chủ đề sao, tinh tú trên khắp Bản Thảo Du Ngữ.',
    category: 'codex',
    badgeLabel: 'Tinh Tú',
    frameUrl: getFrameUrl('ke-det-anh-sao'),
    unlockCondition: {
      type: 'collect_star_records',
      value: '10',
      hint: 'Liên kết một nhân vật trong Sinh Mệnh với các điển tịch chủ đề sao, tinh tú (liên kết ở hồ sơ hoặc trong sự kiện). Điển tịch có sao là chủ đề chính tính 1 điểm, chủ đề phụ tính nửa điểm. Cần đủ 10 điểm trên cùng một nhân vật.',
    },
  },
];
