import { useRef, useState } from 'react';
import { Button, Space } from 'antd';
import type { FormInstance } from 'antd';
import { SchemaForm } from '@jswork/antd-form-schema';
import type { FormSchema, Presets } from '@jswork/antd-form-schema';
import { Stage, ValuePanel } from './stage';

// schema 只管字段的数据、校验、控件类型；label 和 widget 由 presets 补齐
const meta: FormSchema = {
  initialValues: {
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    role: 'admin',
    tags: ['math'],
  },
  fields: [
    { key: 'name', required: true, placeholder: '真实姓名' },
    {
      key: 'email',
      required: true,
      rules: [{ type: 'email', message: '邮箱格式不对' }],
    },
    { key: 'role', options: [['admin', '管理员'], ['user', '成员']] },
    { key: 'tags', options: ['math', 'code', 'design'] },
  ],
};

const presets: Presets = {
  fields: {
    name: 'input',
    email: 'input',
    role: 'select',
    tags: 'checkbox-group',
  },
  labels: {
    'zh-CN': { name: '姓名', email: '邮箱', role: '角色', tags: '标签' },
  },
};

export function BasicDemo() {
  const formRef = useRef<FormInstance | null>(null);
  const [submitted, setSubmitted] = useState<Record<string, unknown> | null>(null);
  const [failed, setFailed] = useState(false);

  return (
    <Stage label="SchemaForm + presets">
      <SchemaForm
        meta={meta}
        presets={presets}
        onFormReady={(form) => {
          formRef.current = form;
        }}
        onFinish={(values) => {
          setFailed(false);
          setSubmitted(values);
        }}
        onFinishFailed={() => setFailed(true)}
      >
        <Space>
          <Button type="primary" htmlType="submit">
            提交
          </Button>
          <Button
            onClick={() => {
              formRef.current?.resetFields();
              setSubmitted(null);
              setFailed(false);
            }}
          >
            重置
          </Button>
        </Space>
      </SchemaForm>

      <ValuePanel
        title={
          failed
            ? '校验没通过，onFinish 不会触发'
            : submitted
              ? 'onFinish 收到的值'
              : '填完点「提交」看值'
        }
        value={submitted}
      />

      <div className="demo-hint">
        schema 里没有写 <code>label</code> 和 <code>widget</code>：前者由
        <code>presets.labels</code> 注入，后者由 <code>presets.fields</code> 注入；字段自己的
        <code>widget</code> / <code>label</code> 永远优先。
      </div>
    </Stage>
  );
}
