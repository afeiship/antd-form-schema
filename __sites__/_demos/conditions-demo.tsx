import { useState } from 'react';
import { Tag } from 'antd';
import { SchemaForm } from '@jswork/antd-form-schema';
import type { FormSchema } from '@jswork/antd-form-schema';
import { Stage, ValuePanel } from './stage';

const meta: FormSchema = {
  initialValues: { type: 'expense', amount: 0, days: 1, urgent: false, guest: false },
  fields: [
    {
      key: 'type',
      label: '申请类型',
      widget: 'select',
      options: [['expense', '报销'], ['leave', '请假']],
    },
    // 最简形式：类型是报销才出现
    {
      key: 'amount',
      label: '金额',
      widget: 'number',
      widgetProps: { min: 0, precision: 0, style: { width: 200 } },
      condition: { field: 'type', op: 'eq', value: 'expense' },
    },
    // and 组合：报销 且 金额 > 1000 才要说明
    {
      key: 'reason',
      label: '报销说明',
      widget: 'textarea',
      widgetProps: { autoSize: { minRows: 2, maxRows: 4 } },
      condition: {
        and: [
          { field: 'type', op: 'eq', value: 'expense' },
          { field: 'amount', op: 'gt', value: 1000 },
        ],
      },
    },
    {
      key: 'days',
      label: '请假天数',
      widget: 'number',
      widgetProps: { min: 1, max: 30, style: { width: 200 } },
      condition: { field: 'type', op: 'eq', value: 'leave' },
    },
    { key: 'urgent', label: '加急', widget: 'switch' },
    // and + not：加急 且 不是外部访客，才需要审批人
    {
      key: 'approver',
      label: '加急审批人',
      condition: {
        and: [
          { field: 'urgent', op: 'eq', value: true },
          { not: { field: 'guest', op: 'eq', value: true } },
        ],
      },
    },
    { key: 'guest', label: '外部访客', widget: 'switch' },
  ],
};

export function ConditionsDemo() {
  const [values, setValues] = useState<Record<string, unknown>>({});

  return (
    <Stage label="条件与联动">
      <SchemaForm
        meta={meta}
        onValuesChange={(_changed, all) => setValues(all)}
        onFinish={() => undefined}
      >
        <div className="demo-row" style={{ marginTop: 8 }}>
          <Tag color="blue">当前显隐由 schema 决定，不需要你写 JSX 判断</Tag>
        </div>
      </SchemaForm>

      <ValuePanel title="实时值（onValuesChange）" value={values} />

      <div className="demo-hint">
        试试：切到「报销」并把金额调到 1000 以上 → 「报销说明」出现；打开「加急」再打开「外部访客」→
        「加急审批人」消失。条件只影响可见性，隐藏字段的值仍留在 store 里参与提交。
      </div>
    </Stage>
  );
}
