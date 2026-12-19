import { useEffect, useState, type ReactNode } from 'react';
import { App as AntdApp, ConfigProvider } from 'antd';
import zhCN from 'antd/locale/zh_CN';
// demo 直接引源码，改库立刻生效
import '../../src/style.css';
import './demo.css';

interface StageProps {
  children: ReactNode;
  /** 首屏占位高度，避免 React 挂载前布局跳动 */
  minHeight?: number;
  label?: string;
}

/**
 * 文档里的在线示例容器。
 *
 * Rspress 用 SSG 渲染页面，antd 组件在 Node 里没有 matchMedia / ResizeObserver，
 * 直接 SSR 会报错。这里等挂载后再渲染真正的组件，服务端只输出一块等高占位。
 */
export function Stage({ children, minHeight = 180, label }: StageProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  return (
    <div className="demo-stage">
      {label ? <div className="demo-stage__label">{label}</div> : null}
      {mounted ? (
        <ConfigProvider locale={zhCN}>
          <AntdApp>{children}</AntdApp>
        </ConfigProvider>
      ) : (
        <div style={{ minHeight }} />
      )}
    </div>
  );
}

/** 提交结果 / 实时值面板。 */
export function ValuePanel({ title, value }: { title: string; value: unknown }) {
  return (
    <div className="demo-value">
      <div className="demo-value__title">{title}</div>
      <pre className="demo-value__json">
        {value === undefined || value === null ? '—' : JSON.stringify(value, null, 2)}
      </pre>
    </div>
  );
}
