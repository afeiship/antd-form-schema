import { useState } from 'react';
import { Button, Rate, Space } from 'antd';
import { SchemaForm } from '@jswork/antd-form-schema';
import type { FieldConverter, FormSchema, WidgetInput } from '@jswork/antd-form-schema';
import { Stage, ValuePanel } from './stage';

/** 自定义 widget：value / onChange / disabled 由库注入，其余自由。 */
function RatingWidget({ value, onChange, disabled }: any) {
  return <Rate value={value} onChange={onChange} disabled={disabled} />;
}

function ColorWidget({ value, onChange, disabled }: any) {
  const current = value ?? '#1677ff';
  return (
    <Space size={8}>
      <input
        type="color"
        value={current}
        disabled={disabled}
        onChange={(event) => onChange?.(event.target.value)}
        style={{ width: 36, height: 28, padding: 0, border: 'none', background: 'none' }}
      />
      <code>{current}</code>
    </Space>
  );
}

// widget 注册表：schema 里用字符串引用，避免 schema 依赖组件
const widgets: Record<string, WidgetInput> = {
  rating: RatingWidget,
  color: ColorWidget,
};

// converter：存储值 <-> 控件值 双向适配，读成千分位、写回纯数字
const money: FieldConverter = {
  read: (value) =>
    value === undefined || value === null || value === '' ? '' : `¥${Number(value).toLocaleString('zh-CN')}`,
  write: (value) => Number(String(value ?? '').replace(/[^\d.-]/g, '')) || 0,
};

const converters: Record<string, FieldConverter> = { money };

const meta: FormSchema = {
  initialValues: {
    sku: 'SKU-001',
    price: 12800,
    rating: 4,
    color: '#1677ff',
    published_at: '2026-12-16',
  },
  fields: [
    // hidden：不渲染，但值仍在 store 里随提交一起出去
    { key: 'sku', label: '商品编码', hidden: true },
    { key: 'price', label: '价格', converter: 'money' },
    { key: 'rating', label: '评分', widget: 'rating' },
    { key: 'color', label: '主题色', widget: 'color' },
    {
      key: 'published_at',
      label: '上架日期',
      widget: 'date-picker',
      valueType: 'string',
      valueFormat: 'YYYY-MM-DD',
    },
  ],
};

export function WidgetsDemo() {
  const [submitted, setSubmitted] = useState<Record<string, unknown> | null>(null);

  return (
    <Stage label="自定义 widget + converter">
      <SchemaForm meta={meta} widgets={widgets} converters={converters} onFinish={setSubmitted}>
        <Button type="primary" htmlType="submit">
          提交
        </Button>
      </SchemaForm>

      <ValuePanel title="提交值（注意 price 是数字、日期是字符串）" value={submitted} />

      <div className="demo-hint">
        <code>rating</code> / <code>color</code> 是注册在 <code>widgets</code> 里的自定义控件；
        <code>price</code> 用 <code>converter: 'money'</code> 把 12800 显示成 ¥12,800，写回时还原成
        数字；<code>published_at</code> 用 <code>valueType: 'string'</code> 把 dayjs 转成
        <code>YYYY-MM-DD</code>；<code>sku</code> 是 <code>hidden</code> 字段，界面上看不到但照样提交。
      </div>
    </Stage>
  );
}
