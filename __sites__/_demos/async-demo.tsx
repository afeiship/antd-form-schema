import { useMemo, useState } from 'react';
import { Alert, Button, Skeleton, Space } from 'antd';
import { SchemaForm } from '@jswork/antd-form-schema';
import type { FormSchema } from '@jswork/antd-form-schema';
import { Stage, ValuePanel } from './stage';

const asyncMeta: FormSchema = {
  initialValues: { name: 'Ada', team: 'platform' },
  fields: [
    { key: 'name', label: '姓名', required: true },
    { key: 'team', label: '团队', widget: 'select', options: ['platform', 'growth'] },
  ],
};

/** 模拟接口返回 schema：真实场景换成 fetch 即可。 */
function fetchMeta(fail = false): Promise<FormSchema> {
  return new Promise((resolve, reject) => {
    setTimeout(() => (fail ? reject(new Error('schema 拉取失败：502')) : resolve(asyncMeta)), 900);
  });
}

export function AsyncDemo() {
  const [attempt, setAttempt] = useState({ version: 0, fail: false });
  const [submitted, setSubmitted] = useState<Record<string, unknown> | null>(null);

  const meta = useMemo(
    () => fetchMeta(attempt.fail),
    [attempt.version, attempt.fail]
  );

  return (
    <Stage label="异步 meta">
      <div className="demo-row">
        <Space>
          <Button
            size="small"
            onClick={() => setAttempt((prev) => ({ version: prev.version + 1, fail: false }))}
          >
            重新加载 schema
          </Button>
          <Button size="small" danger onClick={() => setAttempt((prev) => ({ version: prev.version + 1, fail: true }))}>
            模拟拉取失败
          </Button>
        </Space>
      </div>

      <SchemaForm
        meta={meta}
        loading={<Skeleton active paragraph={{ rows: 3 }} title={false} />}
        error={<Alert type="error" showIcon message="schema 没能加载" description="点上面的按钮重试，或传入自己的 error 占位。" />}
        onFinish={setSubmitted}
      >
        <Button type="primary" htmlType="submit">
          提交
        </Button>
      </SchemaForm>

      <ValuePanel title="提交值" value={submitted} />

      <div className="demo-hint">
        <code>meta</code> 也可以直接是 <code>Promise&lt;FormSchema&gt;</code>：
        未 resolve 时渲染 <code>loading</code> 占位（默认 antd <code>Spin</code>），reject 时渲染
        <code>error</code> 占位（默认什么都不渲染）。注意 promise 要 memo，否则每次渲染都在重新请求。
      </div>
    </Stage>
  );
}
