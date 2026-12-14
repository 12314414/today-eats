export interface Dish {
  name: string;
  description: string;
  difficulty: '简单' | '中等' | '困难';
  duration: string;
  ingredients?: string[];
  steps?: string[];
  isSoup?: boolean;
  /** 预估热量（kcal） */
  calories?: number;
  /** 预估蛋白质（g） */
  protein?: number;
  /** 预估脂肪（g） */
  fat?: number;
}

export interface RecipePlan {
  id: number;
  name: string;
  tagline: string;
  nutritionTip: string;
  dishes: Dish[];
  /** 整套方案预估热量（kcal） */
  totalCalories?: number;
  /** 整套方案预估蛋白质（g） */
  totalProtein?: number;
  /** 整套方案预估脂肪（g） */
  totalFat?: number;
}

export interface IngredientTag {
  name: string;
  category: string;
  /** 预估重量（g） */
  weight?: number;
  conflict?: boolean;
}

export type ThemeKey = 'beige' | 'ocean' | 'sunset' | 'mint' | 'indigo' | 'dream';

export interface ThemeOption {
  key: ThemeKey;
  label: string;
  /** 三色色值，用于主题选择器内的预览 */
  gradient: string;
  /** 三个色值，用于渲染预览小圆点/色条 */
  colors: [string, string, string];
  hatColor: string;
}
