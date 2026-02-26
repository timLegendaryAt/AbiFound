// AutoMagic JSON Display - Shared TypeScript interfaces

export interface TableColumn {
  key: string;
  label: string;
  format?: 'text' | 'number' | 'currency' | 'date' | 'percentage';
}

export interface TableConfig {
  columns: TableColumn[];
  rows: Record<string, unknown>[];
}

export interface MetricItem {
  label: string;
  value: string;
  trend?: 'up' | 'down' | 'neutral';
  icon?: string;
  change?: string;
}

export interface MetricsConfig {
  items: MetricItem[];
}

export interface ChartDataPoint {
  name: string;
  value: number;
  [key: string]: string | number;
}

export interface ChartConfig {
  chartType: 'bar' | 'line' | 'pie' | 'area';
  data: ChartDataPoint[];
  xKey: string;
  yKey: string;
  title?: string;
}

export interface CardItem {
  title: string;
  subtitle?: string;
  content: string;
  icon?: string;
}

export interface CardsConfig {
  items: CardItem[];
}

export interface RenderInstruction {
  type: 'table' | 'markdown' | 'metrics' | 'chart' | 'tree' | 'cards' | 'text' | 'html';
  title?: string;
  description?: string;
  tableConfig?: TableConfig;
  metricsConfig?: MetricsConfig;
  chartConfig?: ChartConfig;
  markdownContent?: string;
  treeData?: unknown;
  cardsConfig?: CardsConfig;
  textContent?: string;
  htmlContent?: string;
}

export interface AutoMagicResult {
  instruction: RenderInstruction | null;
  isLoading: boolean;
  error: string | null;
}
