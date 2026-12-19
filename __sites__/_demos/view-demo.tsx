import { useMemo, useState } from 'react';
import { Button, Space, Tag } from 'antd';
import { SchemaForm } from '@jswork/antd-form-schema';
import type { FormSchema } from '@jswork/antd-form-schema';
import { Stage, ValuePanel } from './stage';

const STATUS_TEXT: Record<string, string> = { open: '进行中', done: '已完成', draft: '草稿' };

/** 查看态的字段内容由 viewWidget 决定：这里把枚举值渲染成 Tag。
 *  查看态下库把值放在 `initialValue` 上（编辑态的 `value` 也要兼容）。 */
function StatusTag({ initialValue, value }: { initialValue?: string; value?: string }) {
  const current = initialValue ?? value;
  if (!current) return <>-</>;
  return (
    <Tag color={current === 'done' ? 'green' : current === 'open' ? 'blue' : 'default'}>
      {STATUS_TEXT[current] ?? current}
    </Tag>
  );
}

const baseMeta: FormSchema = {
  view: { column: 2, bordered: true },
  fields: [
    { key: 'title', label: '标题' },
    { key: 'status', label: '状态', widget: 'select', viewWidget: StatusTag, options: [['open', '进行中'], ['done', '已完成']] },
    { key: 'owner', label: '负责人' },
    { key: 'note', label: '备注', widget: 'textarea', viewSpan: 2 },
  ],
};

const initialValues = {
  title: 'Q4 复盘',
  status: 'open',
  owner: 'Ada',
  note: '这份字段定义同时驱动编辑态和查看态，没有第二份「详情 schema」。',
};

export function ViewDemo() {
  const [viewMode, setViewMode] = useState(true);
  const [values, setValues] = useState<Record<string, unknown>>(initialValues);

  // meta 必须稳定：每次渲染新建对象会让 SchemaFields 反复重置解析结果
  const meta = useMemo<FormSchema>(
    () => ({ ...baseMeta, viewMode, initialValues: values }),
    [viewMode, values]
  );

  return (
    <Stage label="同一份 schema · 编辑 / 查看">
      <div className="demo-row">
        <Space>
          <Button size="small" type={viewMode ? 'primary' : 'default'} onClick={() => setViewMode(true)}>
            查看态
          </Button>
          <Button size="small" type={!viewMode ? 'primary' : 'default'} onClick={() => setViewMode(false)}>
            编辑态
          </Button>
        </Space>
      </div>

      <SchemaForm
        meta={meta}
        onValuesChange={(_changed, all) => setValues((prev) => ({ ...prev, ...all }))}
        onFinish={() => undefined}
      />

      <ValuePanel title="当前值" value={values} />

      <div className="demo-hint">
        <code>meta.viewMode</code> 一开，字段就渲染成 antd <code>Descriptions</code>
        ：<code>status</code> 用 <code>viewWidget</code> 换成 Tag，<code>note</code> 用
        <code>viewSpan: 2</code> 占满两列；编辑态改的值切到查看态还在，因为值一直在 Form store 里。
      </div>
    </Stage>
  );
}
