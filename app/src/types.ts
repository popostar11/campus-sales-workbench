/** 领域类型：全站唯一事实来源。改字段先改这里。 */

export const SYSTEMS = {
  video: '视频监控',
  access: '门禁一卡通',
  network: '网络与安全',
  datacenter: '机房工程',
  classroom: '智慧教室',
  audio: '广播扩声',
  parking: '停车与周界',
  other: '其他',
} as const;

export type SystemKey = keyof typeof SYSTEMS;
export const SYSTEM_KEYS = Object.keys(SYSTEMS) as SystemKey[];

export const STAGES = {
  lead: '线索',
  solution: '方案',
  tender: '招标',
  bidding: '投标',
  won: '中标',
  delivery: '实施',
  payment: '回款',
} as const;

export type Stage = keyof typeof STAGES;
export const STAGE_KEYS = Object.keys(STAGES) as Stage[];

/** 阶段色：深绿底上的浅色调色阶（灰绿 → 藕 → 沙金 → 橙 → 新绿 → 湖青）。 */
export const STAGE_COLOR: Record<Stage, string> = {
  lead: '#b9cfc6',
  solution: '#cbb0e8',
  tender: '#ffce7a',
  bidding: '#ffb56b',
  won: '#6be3a6',
  delivery: '#7fd6e8',
  payment: '#4fd1a5',
};

export const STANCES = {
  champion: '内线',
  support: '支持',
  neutral: '中立',
  blocker: '反对',
} as const;
export type Stance = keyof typeof STANCES;

export const STANCE_COLOR: Record<Stance, string> = {
  champion: '#6be3a6',
  support: '#ffce7a',
  neutral: '#c3d3cb',
  blocker: '#ff9b84',
};

export const PRIORITIES = {
  high: '高',
  mid: '中',
  low: '低',
} as const;
export type Priority = keyof typeof PRIORITIES;

export interface Vendor {
  id: string;
  name: string;
  systems: SystemKey[];
  /** 代理级别：总代 / 金牌 / 认证 / 待授权 */
  level: '总代' | '金牌' | '认证' | '待授权';
  contact: string;
  phone: string;
  note: string;
}

export interface Product {
  id: string;
  vendorId: string;
  name: string;
  model: string;
  system: SystemKey;
  unit: string;
  /** 厂商列表价（元） */
  listPrice: number;
  /** 我方实际采购价（元） */
  costPrice: number;
  /** 交期（天） */
  leadDays: number;
  authorized: boolean;
}

export interface Customer {
  id: string;
  name: string;
  campus: string;
  city: string;
  type: '本科' | '高职' | '开放大学';
  /** 预算体量 A/B/C */
  budgetLevel: 'A' | 'B' | 'C';
}

export interface Contact {
  id: string;
  customerId: string;
  name: string;
  title: string;
  /** 单位/部门 */
  org: string;
  role: '校方领导' | '信息中心' | '基建处' | '保卫处' | '设计院' | '总包' | '招标代理';
  stance: Stance;
  phone: string;
  note: string;
}

export interface LogEntry {
  id: string;
  at: string;
  text: string;
}

export interface Opportunity {
  id: string;
  customerId: string;
  /** 项目名，如「智慧校园一期（安防+一卡通）」 */
  name: string;
  stage: Stage;
  /** 金额（元） */
  amount: number;
  /** 胜率 0-100 */
  winRate: number;
  /** 预计/实际招标日 YYYY-MM-DD */
  tenderDate?: string;
  competitors: string[];
  ourBrands: string[];
  nextAction: string;
  nextDate: string;
  owner: string;
  updatedAt: string;
  logs: LogEntry[];
}

export interface QuoteLine {
  id: string;
  system: SystemKey;
  name: string;
  brand: string;
  model: string;
  unit: string;
  qty: number;
  /** 采购单价（元） */
  costPrice: number;
  /** 报价单价（元，含税前的设备价） */
  price: number;
  note?: string;
}

export interface Quote {
  id: string;
  opportunityId: string;
  version: string;
  /** 版本创建时间（版本管理用；旧数据可能没有） */
  createdAt?: string;
  lines: QuoteLine[];
  /** 施工安装费，按折后设备额百分比 */
  laborPct: number;
  /** 集成服务费，按折后设备额百分比 */
  servicePct: number;
  /** 设备折扣百分比 */
  discountPct: number;
  /** 税率百分比 */
  taxRate: number;
}

export interface Task {
  id: string;
  opportunityId?: string;
  title: string;
  due: string;
  priority: Priority;
  done: boolean;
}

export interface Asset {
  id: string;
  name: string;
  category: '资质' | '业绩' | '授权' | '检测报告';
  issuer: string;
  /** 有效期至，无则长期有效 */
  expiresAt?: string;
  note: string;
}

export interface DataBundle {
  vendors: Vendor[];
  products: Product[];
  customers: Customer[];
  contacts: Contact[];
  opportunities: Opportunity[];
  quotes: Quote[];
  tasks: Task[];
  assets: Asset[];
  /** 负责人字典（E3）：新增值持久化在这里，下拉 = 字典 ∪ 商机去重 */
  owners: string[];
  /** 品牌字典（E3）：同上 */
  brands: string[];
}
